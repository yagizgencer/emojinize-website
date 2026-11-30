/**
 * api.js: the inference service, for the Write tab's visitors who do not
 * have the extension. No DOM here, so it runs in a test under Node as well.
 *
 * The same two calls the extension makes (emojinize-web-extension
 * background.js): POST /v1/mark finds the words worth an emoji, then
 * POST /v1/emoji streams one emoji per word as Server-Sent Events,
 * `data: {"i": n, "emoji": "…"}`, ending with `data: {"done": true, …}`.
 * Offsets are code points, never UTF-16 (emojinize-server app/schemas.py).
 *
 * With Turnstile on, every call carries the writer's pass (options.session,
 * X-Emojinize-Session), got from POST /v1/session with the widget's token
 * (session below); without a good one the gateway answers 401 "challenge".
 * A long text's words go to /v1/emoji in requests of EMOJI_BATCH, one after
 * another: the gateway takes at most 256 from the site at a time.
 */
(() => {
  "use strict";

  class ApiError extends Error {
    constructor(code, retryAfter = null) {
      super(code);
      this.code = code;
      this.retryAfter = retryAfter;
    }
  }

  /** Words per /v1/emoji request (the gateway's WEB_MAX_ITEMS is 256). */
  const EMOJI_BATCH = 256;

  /** The gateway's answers, as the codes the page has words for. */
  function codeFor(status, body) {
    const error = body && typeof body.error === "string" ? body.error : "";
    if (error === "challenge") return "challenge";
    if (status === 429) return error === "queue full" ? "busy" : "rate_limited";
    if (status === 503) return error === "unavailable" ? "unavailable" : "warming_up";
    if (status === 401 || status === 403) return "refused";
    if (status === 400 || status === 413 || status === 422) return "too_long";
    return "failed";
  }

  async function post(options, path, body, accept) {
    const { base, token, signal } = options;
    const fetchImpl = options.fetch || globalThis.fetch;
    let response;
    try {
      response = await fetchImpl(base + path, {
        method: "POST",
        headers: {
          "content-type": "application/json",
          accept,
          authorization: `Bearer ${token}`,
          ...(options.session ? { "x-emojinize-session": options.session } : {}),
        },
        body: JSON.stringify(body),
        signal,
      });
    } catch (error) {
      if (signal && signal.aborted) throw new ApiError(signal.reason === "timeout" ? "unreachable" : "cancelled");
      throw new ApiError("unreachable");
    }
    if (!response.ok) {
      let parsed = null;
      try {
        parsed = await response.json();
      } catch {
        /* the status is enough */
      }
      const retry = Number(response.headers.get("retry-after"));
      throw new ApiError(codeFor(response.status, parsed), Number.isFinite(retry) && retry > 0 ? retry : null);
    }
    return response;
  }

  /**
   * Emojinizes one text. Resolves to its spans, [{start, end, emoji}] in
   * order, with emoji null for a word the model declined. `onSpans` hears the
   * spans as soon as they are known (before any emoji), and `onEmoji(index,
   * emoji)` each emoji as it streams in, with null for a word declined.
   */
  async function emojinize(text, options) {
    const marked = await post(options, "/v1/mark", { texts: [text], decoder: "qwen3" }, "application/json");
    let body;
    try {
      body = await marked.json();
    } catch {
      throw new ApiError("failed");
    }
    const result = body && Array.isArray(body.results) ? body.results[0] : null;
    if (!result || !Array.isArray(result.sentences) || !Array.isArray(result.spans)) throw new ApiError("failed");

    // In order, not overlapping, not empty: what one line of text can show.
    const length = Array.from(text).length;
    const spans = [];
    let end = 0;
    for (const s of [...result.spans].sort((a, b) => a.start - b.start)) {
      const ok = Number.isInteger(s.start) && Number.isInteger(s.end) && s.start >= end && s.end > s.start && s.end <= length;
      if (!ok) continue;
      spans.push({ si: s.si, cs: s.cs, ce: s.ce, start: s.start, end: s.end, emoji: null });
      end = s.end;
    }
    if (options.onSpans) options.onSpans(spans);
    if (!spans.length) return spans;

    // In requests of EMOJI_BATCH, one after another, each with every sentence
    // (the gateway checks they add up to one text's length) and its own words.
    for (let from = 0; from < spans.length; from += EMOJI_BATCH) {
      const batch = spans.slice(from, from + EMOJI_BATCH);
      const items = batch.map(({ si, cs, ce }) => ({ si, cs, ce }));
      let streamed;
      try {
        streamed = await post(options, "/v1/emoji", { sentences: result.sentences, items, decoder: "qwen3" }, "text/event-stream");
      } catch (error) {
        // A later request failing keeps what the earlier ones brought.
        if (from > 0) error.spans = spans;
        throw error;
      }
      const finished = await readStream(streamed, batch.length, (i, emoji) => {
        const index = from + i;
        if (emoji) {
          spans[index].emoji = emoji;
          if (options.onEmoji) options.onEmoji(index, emoji);
        } else if (spans[index].emoji === null && options.onEmoji) {
          // Declined: said too, so the words after it need not wait for it.
          options.onEmoji(index, null);
        }
      }, options, spans);
      if (!finished && batch.some((s) => s.emoji === null)) {
        throw Object.assign(new ApiError("stream_aborted"), { spans });
      }
    }
    return spans;
  }

  /**
   * Reads one /v1/emoji stream, handing each answer to `each(i, emoji)` (i in
   * this request's words; emoji null for one declined). True once the stream
   * said it was done.
   */
  async function readStream(streamed, count, each, options, spans) {
    const reader = streamed.body.getReader();
    const decoder = new TextDecoder();
    let buffer = "";
    let finished = false;
    try {
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        // Frames end with a blank line; a chunk can stop in the middle of one.
        const frames = buffer.split("\n\n");
        buffer = frames.pop() || "";
        for (const frame of frames) {
          const line = frame.split("\n").find((l) => l.startsWith("data: "));
          if (!line) continue;
          let event;
          try {
            event = JSON.parse(line.slice(6));
          } catch {
            continue;
          }
          if (!event || typeof event !== "object") continue;
          if (event.done) finished = true;
          const i = event.i;
          if (!Number.isInteger(i) || i < 0 || i >= count) continue;
          each(i, typeof event.emoji === "string" && event.emoji ? event.emoji : null);
        }
      }
    } catch {
      throw Object.assign(new ApiError(options.signal && options.signal.aborted ? "cancelled" : "stream_aborted"), { spans });
    }
    return finished;
  }

  /** A pass for the writer, from the Turnstile widget's token: { session, expiresIn } (seconds). */
  async function session(turnstile, options) {
    const response = await post(options, "/v1/session", { turnstile }, "application/json");
    let body = null;
    try {
      body = await response.json();
    } catch {
      throw new ApiError("failed");
    }
    if (!body || typeof body.session !== "string") throw new ApiError("failed");
    const expiresIn = Number(body.expires_in);
    return { session: body.session, expiresIn: Number.isFinite(expiresIn) && expiresIn > 0 ? expiresIn : 0 };
  }

  /**
   * The two forms the writer copies, as content.js serializeAnnotations makes
   * them: "annotated" keeps the words, [words](emoji); "replaced" puts the
   * emoji in their place.
   */
  function serialize(text, spans, style) {
    const cps = Array.from(text);
    let out = "";
    let pos = 0;
    for (const s of spans) {
      if (!s.emoji) continue;
      out += cps.slice(pos, s.start).join("");
      out += style === "replaced" ? s.emoji : `[${cps.slice(s.start, s.end).join("")}](${s.emoji})`;
      pos = s.end;
    }
    return out + cps.slice(pos).join("");
  }

  globalThis.EmojinizeApi = Object.freeze({ emojinize, session, serialize, ApiError, codeFor, EMOJI_BATCH });
})();
