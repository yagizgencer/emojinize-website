/**
 * write.js: the Write tab, one box. Type or paste, press Emojinize, and the
 * same box shows the text with its emojis, with Copy annotated, Copy
 * replaced and Edit text.
 *
 * Who does the work:
 *   - With the extension, the extension does, with the reader's own settings
 *     and its 10,000 characters. It says so by setting
 *     <html data-emojinize-writer="host"> before this script runs, and this
 *     script then leaves the box alone. The element ids below are the seam.
 *   - Without it, this script calls the service itself (api.js), up to
 *     WEB_MAX_CHARS (10,000, as the extension) at a time, once config.js
 *     has a WEB_TOKEN. With TURNSTILE_SITE_KEY set, Cloudflare Turnstile
 *     checks that a person is here (shown only if it needs a click), and the
 *     gateway answers its token with a pass for half an hour, kept in this
 *     page's memory only (getPass): without a pass, scripts get nothing.
 */
(() => {
  "use strict";

  if (document.documentElement.dataset.emojinizeWriter === "host") return;

  const config = window.EmojinizeConfig;
  const Api = window.EmojinizeApi;
  const $ = (id) => document.getElementById(id);
  const card = $("writer");
  const field = $("text");
  const result = $("result");
  const label = $("writer-label");
  const count = $("count");
  const go = $("go");
  const edit = $("edit");
  const copies = $("copies");
  const copyAnnotated = $("copy-annotated");
  const copyReplaced = $("copy-replaced");
  const status = $("status");
  if (!card || !field || !Api) return;

  const MAX = config.WEB_MAX_CHARS;
  // The token switches it on. An empty API_BASE means this site's own origin.
  const live = Boolean(config.WEB_TOKEN);
  const DRAFT = "emojinize:write:draft";
  const fmt = (n) => n.toLocaleString("en-US");

  // The extension's own sentences (errors.js), so the two never describe one
  // problem differently.
  const SAY = {
    working: "Emojinizing…",
    nothing: "No emojinizable words here. Names, numbers, and function words are skipped by design.",
    tooLong: `Up to ${fmt(MAX)} characters at a time.`,
    soon: "Trying your own text here opens soon. Emojinize in Chrome does it on any page today.",
    copied: "Copied!",
    unreachable: "Can't reach Emojinize. Check your connection or try again in a minute.",
    rate_limited: "Too many requests. Wait a minute.",
    warming_up: "Emojinize is starting up. This can take a few minutes.",
    unavailable: "Emojinize is unavailable right now. Try again in a few minutes.",
    too_long: `That text is too long. Up to ${fmt(MAX)} characters at a time.`,
    challenge: "Confirm you're a person in the check below, then press Emojinize again.",
    failed: "Something went wrong. Try again.",
  };

  let busy = false;
  let shown = null; // { text, spans } of the result on screen
  let controller = null;
  // Lands the result's emojis in the text's order as they stream (site.js).
  let lander = null;

  const store = {
    get() {
      try {
        return sessionStorage.getItem(DRAFT) || "";
      } catch {
        return "";
      }
    },
    set(value) {
      try {
        sessionStorage.setItem(DRAFT, value);
      } catch {
        /* a draft is a convenience */
      }
    },
  };

  const length = () => Array.from(field.value).length;

  // --- the pass: Cloudflare Turnstile once, then the gateway's (api.js session) --

  const CHECK = config.TURNSTILE_SITE_KEY;
  let widget = null;
  let pass = null; // { session, until }: until in ms

  // Loaded with the page, so the check has usually run by the first press.
  if (live && CHECK) {
    window.onEmojinizeWriterCheck = () => {
      const box = document.getElementById("check");
      widget = window.turnstile.render(box, {
        sitekey: CHECK,
        appearance: "interaction-only",
        theme: "auto",
      });
      // Out of the card's layout while it shows nothing (site.css .idle).
      new ResizeObserver(() => box.classList.toggle("idle", box.offsetHeight === 0)).observe(box);
    };
    const script = document.createElement("script");
    script.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?onload=onEmojinizeWriterCheck&render=explicit";
    script.async = true;
    script.defer = true;
    document.head.append(script);
  }

  /** Turnstile's token, waiting a few seconds for the check to finish. "" without one. */
  async function checkToken() {
    for (let waited = 0; waited < 8000; waited += 250) {
      const token = widget !== null && window.turnstile ? window.turnstile.getResponse(widget) : "";
      if (token) return token;
      await new Promise((resolve) => setTimeout(resolve, 250));
    }
    return "";
  }

  /** A pass good for at least another minute, asked for again when `fresh`. "" when none is needed. */
  async function getPass(signal, fresh = false) {
    if (!CHECK) return "";
    if (!fresh && pass && pass.until > Date.now() + 60_000) return pass.session;
    pass = null;
    const token = await checkToken();
    if (!token) throw new Api.ApiError("challenge");
    try {
      const got = await Api.session(token, { base: config.API_BASE, token: config.WEB_TOKEN, signal });
      pass = { session: got.session, until: Date.now() + got.expiresIn * 1000 };
      return pass.session;
    } finally {
      // A token is good once: the next pass needs a new one.
      if (widget !== null) window.turnstile?.reset(widget);
    }
  }

  function say(text, bad = false) {
    status.textContent = text || "";
    status.classList.toggle("bad", Boolean(bad));
  }

  function paint() {
    const n = length();
    count.textContent = `${fmt(n)} / ${fmt(MAX)}`;
    count.classList.toggle("over", n > MAX);
    const editing = card.dataset.state !== "result";
    go.textContent = busy ? SAY.working : "Emojinize";
    go.setAttribute("aria-disabled", String(busy || !field.value.trim() || n > MAX));
    go.hidden = !editing;
    edit.hidden = editing;
    copies.hidden = editing || !shown || !shown.spans.some((s) => s.emoji);
    field.hidden = !editing;
    result.hidden = editing;
    label.textContent = editing ? "Your text" : "Emojinized";
    field.readOnly = busy;
  }

  function showEdit() {
    if (controller) controller.abort("cancelled");
    lander?.stop();
    card.dataset.state = "edit";
    say("");
    paint();
    field.focus();
  }

  /** Lays the text out with its words in place, before any emoji arrives. */
  function layout(text, spans) {
    const cps = Array.from(text);
    const frag = document.createDocumentFragment();
    let pos = 0;
    spans.forEach((span, i) => {
      frag.append(cps.slice(pos, span.start).join(""));
      const w = document.createElement("span");
      w.className = "w";
      w.style.setProperty("--i", "0");
      const t = document.createElement("span");
      t.className = "t";
      t.textContent = cps.slice(span.start, span.end).join("");
      const g = document.createElement("span");
      g.className = "g";
      g.setAttribute("aria-hidden", "true");
      w.append(t, g);
      w.dataset.index = String(i);
      frag.append(w);
      pos = span.end;
    });
    frag.append(cps.slice(pos).join(""));
    result.replaceChildren(frag);
    window.Emojinize?.glue(result);
    lander?.stop();
    lander = window.Emojinize?.lander(result) ?? null;
  }

  // Rows are sized once per frame (site.js fit).
  let fitting = 0;
  function refit() {
    cancelAnimationFrame(fitting);
    fitting = requestAnimationFrame(() => window.Emojinize?.fit(result));
  }

  /** One answer, null for a word declined: it lands at its turn (site.js lander). */
  function fill(i, emoji) {
    const w = result.querySelector(`.w[data-index="${i}"]`);
    if (!w) return;
    if (lander) return lander.arrive(w, emoji);
    if (!emoji) return;
    w.querySelector(".g").textContent = emoji;
    refit();
    requestAnimationFrame(() => w.classList.add("got"));
  }

  /** Words the model declined go back to plain text. */
  function settle(spans) {
    result.querySelectorAll(".w").forEach((w) => {
      const span = spans[Number(w.dataset.index)];
      if (!span || !span.emoji) w.replaceWith(w.querySelector(".t").textContent);
    });
    result.normalize();
    refit();
  }

  async function run() {
    if (busy) return;
    const text = field.value;
    if (!text.trim()) {
      field.focus();
      return;
    }
    if (length() > MAX) {
      say(SAY.tooLong, true);
      window.EmojinizeStats?.writer({ outcome: "too_long", chars: length(), spans: 0, filled: 0, ttfeMs: null });
      return;
    }
    if (!live) {
      say(SAY.soon);
      return;
    }
    busy = true;
    say("");
    paint();
    lander?.stop();
    lander = null;
    controller = new AbortController();
    const timer = setTimeout(() => controller.abort("timeout"), 90_000);
    let spans = [];
    // For the anonymous counts (stats.js): how it went, how long the text
    // was, how many words got an emoji, and how soon the first one came.
    const startedAt = performance.now();
    let firstEmojiAt = null;
    let outcome = "ok";
    let counted = { spans: 0, filled: 0 };
    try {
      const ask = async (session) => Api.emojinize(text, {
        base: config.API_BASE,
        token: config.WEB_TOKEN,
        session,
        signal: controller.signal,
        onSpans(found) {
          if (!found.length) return;
          shown = { text, spans: found };
          layout(text, found);
          card.dataset.state = "result";
          paint();
        },
        onEmoji(i, emoji) {
          if (emoji && firstEmojiAt === null) firstEmojiAt = performance.now();
          fill(i, emoji);
        },
      });
      const session = await getPass(controller.signal);
      try {
        spans = await ask(session);
      } catch (error) {
        // The pass ran out, or the address changed (a phone between networks):
        // a new one, once.
        if (!(error && error.code === "challenge" && CHECK && !error.spans)) throw error;
        spans = await ask(await getPass(controller.signal, true));
      }
      counted = { spans: spans.length, filled: spans.filter((s) => s.emoji).length };
      // The last emojis may still be landing: words are put back once they have.
      await lander?.finish();
      // Edit text pressed while they landed.
      if (controller.signal.aborted) return;
      settle(spans);
      if (!spans.some((s) => s.emoji)) {
        outcome = "nothing";
        card.dataset.state = "edit";
        say(SAY.nothing);
      }
    } catch (error) {
      const code = error && error.code;
      outcome = code || "failed";
      if (error && error.spans) {
        counted = { spans: error.spans.length, filled: error.spans.filter((s) => s.emoji).length };
      }
      if (code === "cancelled") return;
      if (error && error.spans && error.spans.some((s) => s.emoji)) {
        await lander?.finish();
        settle(error.spans);
        say(SAY.failed, true);
      } else {
        card.dataset.state = "edit";
        say(SAY[code] || SAY.failed, true);
      }
    } finally {
      clearTimeout(timer);
      window.EmojinizeStats?.writer({
        // The counts know no "challenge": a writer the check stopped was refused.
        outcome: outcome === "challenge" ? "refused" : outcome,
        chars: text.length,
        spans: counted.spans,
        filled: counted.filled,
        ttfeMs: firstEmojiAt === null ? null : firstEmojiAt - startedAt,
      });
      controller = null;
      busy = false;
      paint();
    }
  }

  // --- copies, as on the selection card -------------------------------------

  async function copyText(text) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      const area = document.createElement("textarea");
      area.value = text;
      area.setAttribute("readonly", "");
      area.style.cssText = "position:fixed;top:0;left:-9999px;opacity:0";
      document.body.append(area);
      area.select();
      let ok = false;
      try {
        ok = document.execCommand("copy");
      } catch {
        ok = false;
      }
      area.remove();
      return ok;
    }
  }

  function copyButton(button, style) {
    const words = button.querySelector("span");
    const label = words.textContent;
    let timer = null;
    button.addEventListener("click", async () => {
      if (!shown) return;
      if (!(await copyText(Api.serialize(shown.text, shown.spans, style)))) return;
      window.EmojinizeStats?.copy(style);
      words.textContent = SAY.copied;
      clearTimeout(timer);
      timer = setTimeout(() => (words.textContent = label), 1600);
    });
  }

  copyButton(copyAnnotated, "annotated");
  copyButton(copyReplaced, "replaced");

  // --- wiring -----------------------------------------------------------------

  // No maxlength on the box: it would cut a longer paste off without a word
  // (and it counts UTF-16 units, where the gateway counts characters). A text
  // over MAX stays as pasted, the count turns red, and the message says why
  // Emojinize won't take it.
  field.value = store.get();
  card.dataset.state = "edit";
  paint();
  if (length() > MAX) say(SAY.tooLong, true);

  field.addEventListener("input", () => {
    store.set(field.value);
    if (length() > MAX) say(SAY.tooLong, true);
    else if (status.classList.contains("bad") || status.textContent === SAY.soon) say("");
    paint();
  });
  go.addEventListener("click", () => {
    if (go.getAttribute("aria-disabled") === "true" && !field.value.trim()) field.focus();
    else run();
  });
  edit.addEventListener("click", showEdit);
  // Cmd/Ctrl+Enter anywhere on the page, as in the extension's writer.
  document.addEventListener("keydown", (event) => {
    if (event.key !== "Enter" || !(event.metaKey || event.ctrlKey)) return;
    if (card.dataset.state === "result") return;
    event.preventDefault();
    run();
  });
})();
