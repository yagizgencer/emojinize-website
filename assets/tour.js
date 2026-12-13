/**
 * tour.js: the welcome tour's page, steps listed beside, one at a time.
 *
 * With the extension, the extension runs the tour here (its welcome.js) and
 * teaches it hands-on, on the real popup, right click and shortcuts. It says
 * so with <html data-emojinize-tour="host"> before this script runs, and
 * takes over #step, #rail, #dots, #back and #next.
 *
 * Without it, this is the preview: what Emojinize does, in the same seven
 * steps, tried here on stand-ins drawn by this file (the Emojinize menu, the
 * selection button and card, the display settings) and the recorded sample.
 * The pin step can't be tried before installing: it says how, and that the
 * extension isn't installed yet. The first step suggests
 * adding the extension first, for the hands-on tour, and the last one is Add
 * to Chrome. Its store links open beside the tour: on a fresh install the
 * extension reloads this tab (emojinize-web-extension background.js
 * onFreshInstall), and it comes back as the real tour.
 *
 * Copy: emojinize-web-extension welcome.js COPY, said to someone who does not
 * have the extension yet. The stand-ins copy the look of popup.html and ui.js.
 */
(() => {
  "use strict";

  if (document.documentElement.dataset.emojinizeTour === "host") return;

  const E = window.Emojinize;
  const S = window.EmojinizeSamples?.monday;
  const $ = (id) => document.getElementById(id);
  const stepEl = $("step");
  const rail = $("rail");
  const dots = $("dots");
  const back = $("back");
  const next = $("next");
  if (!stepEl || !E || !S) return;
  // The preview draws its own emojis: an extension from before the site's
  // tour (0.9) must not emojinize them again.
  stepEl.setAttribute("data-emojinize", "ui");

  // ---------------------------------------------------------------------------
  // Pieces
  // ---------------------------------------------------------------------------

  const esc = E.esc;
  const ctl = (s) => `<span class="ctl">${s}</span>`;

  // Each step's title emoji, from the page (#tour-deco), which the extension's
  // tour reads too: one copy for both.
  const DECO = (() => {
    try {
      return JSON.parse(document.getElementById("tour-deco").textContent);
    } catch {
      return {};
    }
  })();
  const deco = (id) =>
    `<div class="deco" aria-hidden="true">${(DECO[id] || []).map((x) => `<span>${esc(x)}</span>`).join("")}</div>`;

  const img = (name, w, h, alt = "") =>
    `<img src="/assets/icons/${name[0]}" srcset="/assets/icons/${name[1]} 2x, /assets/icons/${name[2]} 3x" width="${w}" height="${h}" alt="${alt}">`;

  // The icons the extension draws: its toolbar icon, the selection button's
  // and the popup header's mark (24x20), and the card header's (18x15).
  const ICON = {
    toolbar: img(["icon16.png", "icon32.png", "icon48.png"], 16, 16),
    mark: img(["mark20.png", "mark40.png", "mark60.png"], 24, 20),
    cardMark: img(["mark15.png", "mark30.png", "mark45.png"], 18, 15),
    puzzle: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" aria-hidden="true"><path d="M9 3.5a2 2 0 0 1 4 0V5h4v4h1.5a2 2 0 0 1 0 4H17v6H5v-5h1.5a2 2 0 0 0 0-4H5V5h4z"/></svg>`,
    pin: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" aria-hidden="true"><path d="M9 3h6l-1 6 4 4H6l4-4zM12 13v8"/></svg>`,
    plus: `<svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M8 3v10M3 8h10"/></svg>`,
    share: `<svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 10V2M5 4.8L8 2l3 2.8"/><path d="M5.5 7H4.2A1.2 1.2 0 0 0 3 8.2v4.6A1.2 1.2 0 0 0 4.2 14h7.6a1.2 1.2 0 0 0 1.2-1.2V8.2A1.2 1.2 0 0 0 11.8 7h-1.3"/></svg>`,
    revert: `<svg viewBox="0 0 18 18" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true" focusable="false"><path d="M7 4.5L3 8.5L7 12.5" stroke-linecap="round" stroke-linejoin="round"/><path d="M3.5 8.5h7a4 4 0 0 1 0 8H9" stroke-linecap="round"/></svg>`,
  };
  // An icon named in the copy, drawn in a small box as the extension's tour does.
  const ico = (svgOrImg, label) => `<span class="pv-ico" role="img" aria-label="${label}">${svgOrImg}</span>`;

  /** The tag over a stand-in: it is a simulation, and what of. */
  const sim = (text) => `<p class="sim"><span class="sim-t">Simulation</span><span>${text}</span></p>`;

  /** Add to Chrome. It opens beside the tour, so the tour is still here to become the real one. */
  const storeButton = (size = "") =>
    `<a class="sbtn primary ${size}" href="${esc(E.storeUrl("tour"))}" data-store="tour" target="_blank" rel="noopener">${ICON.plus}Add to Chrome<span class="sr-only">(opens in a new tab)</span></a>`;

  /**
   * A phone or a tablet, where no Chrome extension can be added: Chrome on
   * Android and on an iPhone or iPad has no extensions (an iPad says it is a
   * Mac, but has a touch screen). There the tour asks for a computer instead
   * of offering Add to Chrome.
   */
  const ON_PHONE = (() => {
    const ua = navigator.userAgent || "";
    return navigator.userAgentData?.mobile === true || /Android|iPhone|iPad|iPod|Mobile/i.test(ua) ||
      (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
  })();

  // The menu's shortcut (manifest _execute_action, Alt+Shift+E), written the
  // way Chrome writes it on a Mac or elsewhere.
  const ON_MAC = /mac/i.test(navigator.userAgentData?.platform || navigator.platform || "");
  const MENU_KEYS = ON_MAC
    ? "<kbd>⌥</kbd><kbd>⇧</kbd><kbd>E</kbd>"
    : "<kbd>Alt</kbd>+<kbd>Shift</kbd>+<kbd>E</kbd>";

  // The address to send to a computer: Home, where Add to Chrome is.
  const SHARE_URL = "https://emojinize.com/";
  const SHARE_LABEL = "Share link";

  /** The phone's share sheet, to send the link to their computer; the link copied where there is none. */
  const shareButton = (cls = "") =>
    `<button class="sbtn primary ${cls}" type="button" data-share>${ICON.share}<span>${SHARE_LABEL}</span></button>`;

  function wireShare(c) {
    const button = c.querySelector("[data-share]");
    if (!button) return;
    const label = button.querySelector("span");
    button.addEventListener("click", async () => {
      if (navigator.share) {
        try {
          await navigator.share({ title: "Emojinize", text: "Emojinize: emojis for the words you read, in Chrome", url: SHARE_URL });
        } catch {
          /* closed without sharing */
        }
        return;
      }
      try {
        await navigator.clipboard.writeText(SHARE_URL);
        label.textContent = "Link copied";
      } catch {
        label.textContent = "emojinize.com";
      }
      setTimeout(() => (label.textContent = SHARE_LABEL), 3000);
    });
  }

  // ---------------------------------------------------------------------------
  // The sample story ("A very Monday morning", samples.js)
  // ---------------------------------------------------------------------------

  // [sample key, tag, class, the index its first word lands at]
  const PARTS = [
    ["title", "h3", "story-t", 0],
    ["p1", "p", "", 2],
    ["p2", "p", "", 9],
    ["p3", "p", "", 21],
  ];
  const sentencesOf = (key) => (typeof S[key][0] === "string" ? [S[key]] : S[key]);

  /** The story with its emojis (each part filled and landed by landIn). */
  const storyWithEmojis = (keys = PARTS) =>
    `<div class="story">${keys
      .map(([key, tag, cls, start]) => `<${tag} class="an ${cls}" data-mode="ontop" data-render="${key}" data-start="${start}"></${tag}>`)
      .join("")}</div>`;

  /** The story as plain words, each sentence in a span of its own (the selection step picks them). */
  const plainStory = () =>
    `<div class="story">${PARTS.map(
      ([key, tag, cls]) =>
        `<${tag} class="${cls}" data-part="${key}">` +
        sentencesOf(key).map((s, k) => `<span class="s" data-k="${k}">${esc(s[0])}</span>`).join(" ") +
        `</${tag}>`
    ).join("")}</div>`;

  /**
   * Fills the recorded parts under `scope` and lands their emojis as Home's
   * do: every emoji 70 ms after the one before it, in reading order across
   * the scope (site.css .tcard).
   */
  function landIn(scope) {
    scope.querySelectorAll("[data-render]").forEach((el) => {
      el.innerHTML = E.annotate(sentencesOf(el.dataset.render), Number(el.dataset.start) || 0);
    });
    E.glue(scope);
    E.fit(scope);
    E.order(scope);
    scope.querySelectorAll(".an").forEach((el) => E.land(el));
  }

  // ---------------------------------------------------------------------------
  // What the visitor did, kept while they go back and forth
  // ---------------------------------------------------------------------------

  // Every change is kept for a reload of the tab (keep(), under Navigation).
  const state = new Proxy(
    {
      auto: true, // the menu's Automatic switch: on, as in a fresh install
      page: null, // the page step's story: null before its first visit, then "emojis" or "plain"
      picked: false, // a selection emojinized
      size: 3, // the emoji size stop, 1 to 5
      mode: "ontop",
    },
    {
      set(target, key, value) {
        target[key] = value;
        keep();
        return true;
      },
    }
  );

  // Stops 1 to 5 as --glyph-size: the extension's SCALE_LEVELS (defaults.js),
  // scaled so the middle stop is the site's own 1.15.
  const GLYPH_SIZES = [0.794, 0.945, 1.125, 1.339, 1.593].map((f) => ((f / 1.125) * 1.15).toFixed(3));
  // The slider's track is amber up to the thumb, as popup.js paints it.
  const fillOf = (stop) => `${((stop - 1) / 4) * 100}%`;

  // ---------------------------------------------------------------------------
  // Steps: each builds into the step's column and may hand back a cleanup
  // ---------------------------------------------------------------------------

  const STEPS = [
    {
      id: "welcome",
      title: "Meet Emojinize",
      body:
        "Words and phrases you read come to life with emojis, on any website. " +
        "It decides which ones get emojis, and makes sure they fit their meaning in context.",
      build(c) {
        c.insertAdjacentHTML(
          "beforeend",
          ON_PHONE
            ? `<div class="getit">` +
                `<p class="getit-t">Made for Chrome on a computer</p>` +
                `<p>Emojinize is a Chrome extension, and phones and tablets can't add extensions. ` +
                `Open emojinize.com on your computer to add it and get the interactive tour, which teaches you how to use it.</p>` +
                `<p>You can still continue here and try a simulation of what Emojinize does.</p>` +
                `<div class="cta">${shareButton()}</div>` +
                `</div>`
            : `<div class="getit">` +
                `<p class="getit-t">Get the interactive tour</p>` +
                `<p>Add Emojinize to Chrome first, and this tour becomes interactive: it teaches you how to use the extension, step by step.</p>` +
                `<p>You can still continue without it and try a simulation of what Emojinize does.</p>` +
                `<div class="cta">${storeButton()}</div>` +
                `</div>`
        );
        wireShare(c);
      },
    },
    {
      id: "pin",
      title: "Keep it within reach",
      body: "Once you have installed Emojinize, pin it to your toolbar so it is always one click away.",
      // The extension's own step, without what needs it: no Show me, and the
      // status says why nothing can be pinned yet.
      build(c) {
        const extension = ON_PHONE
          ? "extension"
          : `<a href="${esc(E.storeUrl("tour"))}" data-store="tour" target="_blank" rel="noopener">extension<span class="sr-only">(opens in a new tab)</span></a>`;
        c.insertAdjacentHTML(
          "beforeend",
          `<ol class="howlist"><li>Click the extensions button ${ico(ICON.puzzle, "extensions button")} at the top right of Chrome.</li>` +
            `<li>Click the pin ${ico(ICON.pin, "pin")} next to ${ico(ICON.toolbar, "Emojinize icon")} Emojinize.</li></ol>` +
            `<div class="chip" role="status"><i></i><span>You have not installed the ${extension} yet.</span></div>` +
            `<p class="note">Rather not pin it? You can always open Emojinize from the extensions button ${ico(ICON.puzzle, "extensions button")}, or with ${MENU_KEYS}.</p>`
        );
      },
    },
    {
      id: "page",
      title: "Every page, as it opens",
      body:
        "Once you have installed Emojinize, every page you open gets its emojis by itself, the way this story does. " +
        "Try the Emojinize menu on it.",
      build(c) {
        c.insertAdjacentHTML(
          "beforeend",
          sim("The Emojinize menu and a page, as they will work once it is installed.") +
            `<div class="pv-demo">` +
            `<div class="pm" role="group" aria-label="The Emojinize menu, simulated">` +
            `<div class="pm-brand">${ICON.mark}<b>Emojinize</b></div>` +
            `<button type="button" class="pm-act" data-act><span class="em" aria-hidden="true"></span>` +
            `<span class="lab"><span class="ti"></span><span class="sub"></span></span></button>` +
            `<div class="pm-row"><span class="nm" id="pm-auto">Automatic<span class="sub">Every page, as it opens</span></span>` +
            `<button type="button" class="pm-sw" role="switch" aria-labelledby="pm-auto" data-auto></button></div>` +
            `</div>` +
            `<div class="pv-story" data-story></div>` +
            `</div>` +
            `<p class="note" data-hint></p>`
        );
        const host = c.querySelector("[data-story]");
        const act = c.querySelector("[data-act]");
        const sw = c.querySelector("[data-auto]");
        const hint = c.querySelector("[data-hint]");
        let timer = 0;

        const paint = () => {
          const emojis = state.page === "emojis";
          act.className = emojis ? "pm-act" : "pm-act primary";
          act.querySelector(".em").innerHTML = emojis ? ICON.revert : "🥳";
          act.querySelector(".ti").textContent = emojis ? "Revert page" : "Emojinize page";
          act.querySelector(".sub").textContent = emojis ? "Put the words back as they were" : "This tab, right now";
          sw.setAttribute("aria-checked", String(state.auto));
          hint.innerHTML = emojis
            ? `That is the whole story. Try ${ctl("Revert page")} in the menu, or go on.`
            : state.page === "plain"
              ? `Back to plain text. ${ctl("Emojinize page")} brings the emojis back, or go on.`
              : state.auto
                ? `Rather start pages yourself? Turn off ${ctl("Automatic")} in the same menu.`
                : `Press ${ctl("Emojinize page")} to add emojis to everything on it.`;
        };
        const emojinize = () => {
          clearTimeout(timer);
          state.page = "emojis";
          host.innerHTML = storyWithEmojis();
          landIn(host);
          paint();
        };
        const revert = () => {
          clearTimeout(timer);
          state.page = "plain";
          host.innerHTML = plainStory();
          paint();
        };
        act.addEventListener("click", () => (state.page === "emojis" ? revert() : emojinize()));
        sw.addEventListener("click", () => {
          state.auto = !state.auto;
          paint();
          // Switched on over plain words: they get their emojis now, as a
          // page does. Switched off: nothing changes until the next page.
          if (state.auto && state.page !== "emojis") timer = setTimeout(emojinize, 300);
        });

        if (state.page === "emojis") emojinize();
        else {
          host.innerHTML = plainStory();
          // The first time, with Automatic on, the story gets its emojis a
          // moment after the step opens, as a page does a moment after it loads.
          if (state.page === null && state.auto) timer = setTimeout(emojinize, 900);
          paint();
        }
        return () => clearTimeout(timer);
      },
    },
    {
      id: "select",
      title: "Or just the part you want",
      body:
        `Select a few words in the story, then click the ${ico(ICON.mark, "Emojinize button")} that pops up next to them. ` +
        `Once you have installed Emojinize, you can also right click your selection and choose ${ctl("Emojinize")}.`,
      build(c) {
        c.insertAdjacentHTML(
          "beforeend",
          sim("Select words in this story. Once Emojinize is installed, the same works on any website.") +
            `<div class="pv-pick" data-area>${plainStory()}` +
            `<button type="button" class="pv-bubble" data-bubble hidden aria-label="Emojinize the selection" title="Emojinize">${ICON.mark}</button>` +
            `<div class="pv-card" data-card hidden role="dialog" aria-label="Emojinized">` +
            `<div class="pv-card-h"><span class="pv-card-t">${ICON.cardMark}Emojinized</span>` +
            `<button type="button" class="pv-x" data-close aria-label="Close">✕</button></div>` +
            `<div class="pv-card-r" data-render-box></div>` +
            `</div></div>` +
            `<div class="cta"><button class="sbtn" type="button" data-pick>Pick a sentence for me</button></div>` +
            `<p class="note" data-hint hidden>Nice. Try another one, or press Next when you are ready.</p>`
        );
        return selectStep(c);
      },
    },
    {
      id: "write",
      title: "Write your own",
      body: "Have a message or a post of your own? Emojinize it in the writer, then copy it with its emojis.",
      // The writer is real here, extension or not. It opens beside the tour,
      // so the tour stays where it was.
      build(c) {
        c.insertAdjacentHTML(
          "beforeend",
          `<div class="cta"><a class="sbtn primary" href="/write/" target="_blank" rel="noopener">Try it now` +
            `<svg width="13" height="13" viewBox="0 0 14 14" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 3H3.5A1.5 1.5 0 0 0 2 4.5v6A1.5 1.5 0 0 0 3.5 12h6a1.5 1.5 0 0 0 1.5-1.5V9"/><path d="M8.5 2H12v3.5M12 2L6.5 7.5"/></svg>` +
            `<span class="sr-only">(opens in a new tab)</span></a></div>` +
            `<p class="note">The writer works without the extension, from the ${ctl("Write")} tab of this website. ` +
            `You can also access it through the extension menu once you install it.</p>`
        );
      },
    },
    {
      id: "display",
      title: "Make it yours",
      body:
        `Pick the emoji size, or switch to ${ctl("Toggle")}: words keep their highlight, and an emoji shows when you click or point at its word. ` +
        `Once you have installed Emojinize, these are under ${ctl("Display settings")} in its menu, and every change applies to every page at once.`,
      build(c) {
        const radio = (value, label) =>
          `<button type="button" role="radio" aria-checked="${state.mode === value}" data-mode-set="${value}">${label}</button>`;
        c.insertAdjacentHTML(
          "beforeend",
          sim("The settings here apply to only the sample given below. Once the extension is installed, its settings apply to every page.") +
            `<div class="pv-demo" data-sample>` +
            `<div class="pm" role="group" aria-label="Display settings, simulated">` +
            `<div class="pm-brand">${ICON.mark}<b>Emojinize</b></div>` +
            `<p class="pm-open"><svg width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><path d="M3 4.5L6 7.5L9 4.5" stroke-linecap="round" stroke-linejoin="round"/></svg>Display settings</p>` +
            `<div class="pm-panel">` +
            `<div><label class="pm-label" for="pv-size">Emoji size</label>` +
            `<div class="pv-sl"><span class="face small" aria-hidden="true">🦊</span>` +
            `<div class="tr"><input id="pv-size" type="range" min="1" max="5" step="1" value="${state.size}" aria-valuetext="${state.size} of 5" style="--fill:${fillOf(state.size)}" data-size>` +
            `<div class="ticks" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></div></div>` +
            `<span class="face large" aria-hidden="true">🦊</span></div></div>` +
            `<div><span class="pm-label" id="pv-disp">Emoji display</span>` +
            `<div class="segmented" role="radiogroup" aria-labelledby="pv-disp" data-modes>${radio("ontop", "On top")}${radio("toggle", "Toggle")}</div></div>` +
            `</div>` +
            `</div>` +
            `<div class="story pv-story">` +
            `<p class="an" data-mode="${state.mode}" data-render="p3" data-start="0" style="--glyph-size:${GLYPH_SIZES[state.size - 1]}"></p>` +
            `</div>` +
            `</div>` +
            `<p class="note" data-toggle-hint>Toggle is on. Click a highlighted word to see its emoji, or point at it for a peek.</p>`
        );
        const sample = c.querySelector(".an");
        const toggleHint = c.querySelector("[data-toggle-hint]");
        const size = c.querySelector("[data-size]");
        toggleHint.hidden = state.mode !== "toggle";
        size.addEventListener("input", () => {
          state.size = Number(size.value);
          size.setAttribute("aria-valuetext", `${state.size} of 5`);
          size.style.setProperty("--fill", fillOf(state.size));
          sample.style.setProperty("--glyph-size", GLYPH_SIZES[state.size - 1]);
          E.fit(sample);
        });
        // site.js switches the mode and lands the emojis again; this keeps the choice.
        c.querySelector("[data-modes]").addEventListener("click", (event) => {
          const set = event.target.closest("[data-mode-set]");
          if (!set) return;
          state.mode = set.dataset.modeSet;
          toggleHint.hidden = state.mode !== "toggle";
        });
        landIn(c.querySelector(".pv-story"));
      },
    },
    {
      id: "finish",
      title: ON_PHONE ? "Get it on your computer" : "Add it to Chrome",
      body: ON_PHONE
        ? "That is what Emojinize does. Open emojinize.com in Chrome on your computer to add it, and every page you read comes to life. " +
          "Send yourself the link so you have it there."
        : "That is what Emojinize does. Add it to Chrome, and every page you read comes to life. " +
          "This tour then becomes interactive and teaches you how to use it.",
      build(c) {
        c.insertAdjacentHTML(
          "beforeend",
          // The writer had its own step; the button and what it needs, side by side.
          `<div class="cta">${ON_PHONE ? shareButton("lg") : storeButton("lg")}` +
            `<p class="cap">For Chrome 131 or newer. No account needed.</p></div>`
        );
        wireShare(c);
      },
    },
  ];

  // ---------------------------------------------------------------------------
  // The selection step: select, click the button, read the card
  // ---------------------------------------------------------------------------

  // The extension's card, when a selection has no word to emojinize (ui.js COPY.nothing).
  const NOTHING = "No emojinizable words here. Names, numbers, and function words are skipped by design.";

  function selectStep(c) {
    const area = c.querySelector("[data-area]");
    const story = area.querySelector(".story");
    const bubble = area.querySelector("[data-bubble]");
    const card = area.querySelector("[data-card]");
    const box = card.querySelector("[data-render-box]");
    const hint = c.querySelector("[data-hint]");
    hint.hidden = !state.picked;

    /** The selection, if it is inside the story and not empty. */
    function selected() {
      const sel = window.getSelection();
      if (!sel || sel.rangeCount === 0 || sel.isCollapsed) return null;
      const range = sel.getRangeAt(0);
      if (!story.contains(range.commonAncestorContainer) || !range.toString().trim()) return null;
      return range;
    }

    // Placed as ui.js places it: just past the end of the selection's last line.
    function placeBubble(range) {
      const rects = range.getClientRects();
      const end = rects.length ? rects[rects.length - 1] : range.getBoundingClientRect();
      const a = area.getBoundingClientRect();
      bubble.hidden = false;
      const left = Math.max(0, Math.min(end.right + 6 - a.left, a.width - bubble.offsetWidth));
      bubble.style.left = `${Math.round(left)}px`;
      bubble.style.top = `${Math.round(end.bottom + 6 - a.top)}px`;
    }

    const hideBubble = () => {
      bubble.hidden = true;
    };

    let pointerDown = false;
    let pending = 0;
    function check() {
      const range = selected();
      if (range) placeBubble(range);
      else hideBubble();
    }
    const onDown = (event) => {
      if (event.target.closest?.("[data-bubble], [data-card]")) return;
      pointerDown = true;
      hideBubble();
    };
    const onUp = () => {
      if (!pointerDown) return;
      pointerDown = false;
      setTimeout(check, 0);
    };
    // A selection made without a pointer (the keyboard, a phone's handles).
    const onChange = () => {
      clearTimeout(pending);
      pending = setTimeout(() => {
        if (!pointerDown) check();
      }, 150);
    };
    const onKey = (event) => {
      if (event.key === "Escape") closeCard();
    };

    /**
     * What the card shows for `range`: each part of the story it touches,
     * from the word it starts in to the word it ends in, with the emojis the
     * model gave the words wholly inside it.
     */
    function piecesOf(range) {
      const pieces = [];
      for (const part of story.querySelectorAll("[data-part]")) {
        if (!range.intersectsNode(part)) continue;
        const sentences = sentencesOf(part.dataset.part);
        const out = [];
        for (const span of part.querySelectorAll(".s")) {
          if (!range.intersectsNode(span)) continue;
          const [text, spans] = sentences[Number(span.dataset.k)];
          const node = span.firstChild;
          let a = range.startContainer === node ? range.startOffset : 0;
          let b = range.endContainer === node ? range.endOffset : text.length;
          // Only touching it: starting at its very end, or ending at its start.
          if (a >= text.length || b <= 0) continue;
          while (a > 0 && /\S/.test(text[a - 1])) a--;
          while (b < text.length && /\S/.test(text[b])) b++;
          const cps = Array.from(text);
          const ca = Array.from(text.slice(0, a)).length;
          const cb = Array.from(text.slice(0, b)).length;
          const sub = cps.slice(ca, cb).join("");
          const lead = sub.length - sub.trimStart().length;
          const kept = spans
            .filter(([cs, ce]) => cs >= ca + lead && ce <= cb)
            .map(([cs, ce, emoji]) => [cs - ca - lead, ce - ca - lead, emoji]);
          if (sub.trim()) out.push([sub.trim(), kept]);
        }
        if (out.length) pieces.push({ sentences: out });
      }
      return pieces;
    }

    function openCard(range) {
      const pieces = piecesOf(range);
      const any = pieces.some((p) => p.sentences.some(([, spans]) => spans.length));
      box.innerHTML = any
        ? pieces.map((p) => `<p class="an" data-mode="ontop">${E.annotate(p.sentences)}</p>`).join("")
        : `<p class="none">${esc(NOTHING)}</p>`;
      card.hidden = false;
      // Laid out at its full size (each word's box padded to its row) before it is placed.
      if (any) {
        E.glue(box);
        E.fit(box);
      }
      // Under the selection, centred on it and kept inside the story; above
      // it where the story has no room below, as ui.js flips it.
      const r = range.getBoundingClientRect();
      const a = area.getBoundingClientRect();
      const left = r.left + r.width / 2 - card.offsetWidth / 2 - a.left;
      card.style.left = `${Math.round(Math.max(0, Math.min(left, a.width - card.offsetWidth)))}px`;
      let top = r.bottom + 10 - a.top;
      if (top + card.offsetHeight > a.height && r.top - a.top - 10 - card.offsetHeight >= 0) {
        top = r.top - a.top - 10 - card.offsetHeight;
      }
      card.style.top = `${Math.round(top)}px`;
      window.getSelection()?.removeAllRanges();
      hideBubble();
      if (any) {
        E.order(box);
        box.querySelectorAll(".an").forEach((el) => E.land(el));
        state.picked = true;
        hint.hidden = false;
      }
      card.focus?.({ preventScroll: true });
    }

    function closeCard() {
      if (card.hidden) return;
      card.hidden = true;
      box.textContent = "";
    }

    // "Pick a sentence for me": every sentence once, in a shuffled order,
    // before any comes round again, as in the extension's tour.
    let deck = [];
    let last = null;
    function pick() {
      const all = [...story.querySelectorAll("[data-part]:not([data-part=title]) .s")];
      if (!deck.length) {
        deck = all.slice();
        for (let i = deck.length - 1; i > 0; i--) {
          const j = Math.floor(Math.random() * (i + 1));
          [deck[i], deck[j]] = [deck[j], deck[i]];
        }
        if (deck.length > 1 && deck[0] === last) deck.push(deck.shift());
      }
      last = deck.shift();
      closeCard();
      const range = document.createRange();
      range.selectNodeContents(last);
      const sel = window.getSelection();
      sel.removeAllRanges();
      sel.addRange(range);
      placeBubble(range);
    }

    card.setAttribute("tabindex", "-1");
    bubble.addEventListener("click", () => {
      const range = selected();
      if (range) openCard(range);
      else hideBubble();
    });
    card.querySelector("[data-close]").addEventListener("click", closeCard);
    c.querySelector("[data-pick]").addEventListener("click", pick);
    story.addEventListener("pointerdown", closeCard);
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("pointerup", onUp);
    document.addEventListener("selectionchange", onChange);
    document.addEventListener("keydown", onKey);
    return () => {
      clearTimeout(pending);
      window.getSelection()?.removeAllRanges();
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("pointerup", onUp);
      document.removeEventListener("selectionchange", onChange);
      document.removeEventListener("keydown", onKey);
    };
  }

  // ---------------------------------------------------------------------------
  // Navigation
  // ---------------------------------------------------------------------------

  let current = 0;
  let cleanup = null;

  /**
   * The tour as the visitor left it survives a reload of the tab: the step,
   * what they did on the stand-ins (state), and the steps already counted
   * (a reload counts none again). Kept in the tab's sessionStorage, so a new
   * tab starts at the beginning. The extension's tour keeps its own
   * (emojinize-tour), so this preview becoming the real tour on install
   * starts that at the beginning.
   */
  const KEEP_KEY = "emojinize:tour";
  const seen = new Set();
  let restoring = false;

  function keep() {
    if (restoring) return;
    try {
      sessionStorage.setItem(KEEP_KEY, JSON.stringify({ step: current, state: { ...state }, seen: [...seen] }));
    } catch {
      /* storage refused: a reload starts over */
    }
  }

  /** Takes back what keep() saved; answers the step to open. */
  function restore() {
    let kept = null;
    try {
      kept = JSON.parse(sessionStorage.getItem(KEEP_KEY) || "null");
    } catch {
      kept = null;
    }
    if (!kept || typeof kept !== "object") return 0;
    const ids = new Set(STEPS.map((s) => s.id));
    if (Array.isArray(kept.seen)) for (const id of kept.seen) if (ids.has(id)) seen.add(id);
    const s = kept.state || {};
    restoring = true;
    if (typeof s.auto === "boolean") state.auto = s.auto;
    if (s.page === null || s.page === "emojis" || s.page === "plain") state.page = s.page;
    if (typeof s.picked === "boolean") state.picked = s.picked;
    if (Number.isInteger(s.size) && s.size >= 1 && s.size <= 5) state.size = s.size;
    if (s.mode === "ontop" || s.mode === "toggle") state.mode = s.mode;
    restoring = false;
    const n = kept.step;
    return Number.isInteger(n) && n >= 0 && n < STEPS.length ? n : 0;
  }

  function show(index, focus) {
    try {
      cleanup?.();
    } catch {
      /* a step's cleanup failing must not strand the tour */
    }
    cleanup = null;
    current = Math.max(0, Math.min(STEPS.length - 1, index));
    const step = STEPS[current];
    if (!seen.has(step.id)) {
      seen.add(step.id);
      window.EmojinizeStats?.tourStep(step.id);
    }
    keep();
    stepEl.innerHTML =
      `<div class="step-c">${deco(step.id)}<h1 class="disp sm" tabindex="-1">${step.title}</h1>` +
      `<p class="lede">${step.body}</p></div>`;
    cleanup = step.build(stepEl.querySelector(".step-c")) || null;

    rail.querySelectorAll("button").forEach((b, i) => {
      b.classList.toggle("done", i < current);
      b.querySelector(".n").textContent = i < current ? "✓" : String(i + 1);
      if (i === current) b.setAttribute("aria-current", "step");
      else b.removeAttribute("aria-current");
    });
    dots.setAttribute("aria-label", `Step ${current + 1} of ${STEPS.length}`);
    dots.querySelectorAll("i").forEach((d, i) => d.classList.toggle("cur", i === current));
    // No Back on the first step, as in the extension's tour (its place kept,
    // so the dots and Next stay put). The last step's own button is Add to
    // Chrome: there is no Next after it.
    back.dataset.gone = String(current === 0);
    back.tabIndex = current === 0 ? -1 : 0;
    next.dataset.gone = String(current === STEPS.length - 1);
    next.tabIndex = current === STEPS.length - 1 ? -1 : 0;
    if (focus) stepEl.querySelector("h1").focus({ preventScroll: true });
  }

  rail.innerHTML = STEPS.map(
    (s, i) => `<li><button type="button" data-step="${i}"><span class="n">${i + 1}</span><span class="t">${s.title}</span></button></li>`
  ).join("");
  dots.innerHTML = STEPS.map(() => "<i></i>").join("");

  rail.addEventListener("click", (event) => {
    const b = event.target.closest("[data-step]");
    if (b) show(Number(b.dataset.step), true);
  });
  back.addEventListener("click", () => show(current - 1, true));
  next.addEventListener("click", () => {
    if (current < STEPS.length - 1) show(current + 1, true);
  });
  // Arrow keys move, as in the tour, unless someone is typing, selecting or
  // working a control.
  document.addEventListener("keydown", (event) => {
    if (event.target.closest?.("input, textarea, select, [contenteditable], [role=radiogroup], [role=switch]")) return;
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    if (event.key === "ArrowRight" && current < STEPS.length - 1) show(current + 1, true);
    else if (event.key === "ArrowLeft" && current > 0) show(current - 1, true);
  });

  show(restore(), false);
})();
