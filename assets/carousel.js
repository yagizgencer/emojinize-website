/**
 * carousel.js: Home's sample in six languages ([data-carousel] in index.html).
 *
 * The card holds one layer per language (.lc-layer), stacked in one grid cell
 * so the card keeps the height of the longest. site.js draws each layer from
 * samples.js and fits its rows; this file decides which layer shows and when
 * its emojis land.
 *
 *   - One layer at a time. The next fades in, and its emojis land one by one,
 *     PER apart, in reading order: line by line from the top, and along each
 *     line in the layer's direction (right to left for Arabic).
 *   - A language stays HOLD after its last emoji lands, then the next one
 *     comes. The active tab fills like a timer meanwhile.
 *   - The tabs pick a language (click, or arrow keys); the rotation goes on
 *     from there. The button beside them pauses it.
 *   - It starts once the card is on screen, and waits while the card is off
 *     screen or the page is hidden. With reduced motion it starts paused and
 *     emojis show at once.
 *   - The dots after the tabs (not a tab) open a note: any language works,
 *     with a link to Write. Closed until pressed; it closes on a
 *     second press, a click anywhere else, Escape, or once its link is
 *     followed. The rotation goes on meanwhile.
 */
(() => {
  "use strict";

  const card = document.querySelector("[data-carousel]");
  if (!card || !window.Emojinize) return;

  const PER = 70; // ms from one emoji to the next
  const HOLD = 4000; // ms a language stays once its last emoji has landed
  const LAND = 500; // ms an emoji takes to land (site.css)
  const ENTER = 200; // ms from a tab change to the first emoji

  const tabs = [...card.querySelectorAll('[role="tab"]')];
  const layers = [...card.querySelectorAll(".lc-layer")];
  const pauseButton = card.querySelector(".lc-pause");
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
  const per = () => (reduced.matches ? 0 : PER);

  let cur = 0;
  let timer = 0;
  let jobs = [];
  let seen = false;
  let started = false;
  let held = reduced.matches;

  const annotated = (layer) => [...layer.querySelectorAll(".an")];

  /** --i on each phrase in reading order (site.js order()), and the count. */
  function order(layer) {
    layer.dataset.spans = String(window.Emojinize.order(layer));
  }

  const orderAll = () => layers.forEach(order);

  /** Takes a layer's emojis off at once, ready to land again. */
  function reset(layer) {
    layer.classList.add("lc-snap");
    layer.classList.remove("lc-landing");
    annotated(layer).forEach((el) => el.classList.remove("on"));
    void layer.offsetWidth;
    layer.classList.remove("lc-snap");
  }

  function later(fn, ms) {
    jobs.push(setTimeout(fn, ms));
  }

  function select(k) {
    tabs.forEach((t, i) => {
      t.setAttribute("aria-selected", String(i === k));
      t.tabIndex = i === k ? 0 : -1;
    });
    layers.forEach((l, i) => {
      l.classList.toggle("lc-cur", i === k);
      l.inert = i !== k;
    });
  }

  function show(k) {
    jobs.forEach(clearTimeout);
    jobs = [];
    clearTimeout(timer);
    started = true;
    const out = layers[cur];
    const inn = layers[k];
    if (out !== inn) {
      reset(inn);
      later(() => reset(out), 450);
    }
    cur = k;
    select(k);
    later(() => land(inn), out === inn ? 60 : ENTER);
    schedule();
  }

  /**
   * Lets a layer's emojis land, one PER apart. While they do, the layer is
   * .lc-landing, which keeps site.js's refit (a font arriving, the width
   * changing) from taking their transitions off: that cancels the ones still
   * waiting, and every emoji not yet landed showed at once.
   */
  function land(layer) {
    const spans = Number(layer.dataset.spans) || 0;
    layer.classList.add("lc-landing");
    annotated(layer).forEach((el) => el.classList.add("on"));
    later(() => layer.classList.remove("lc-landing"), Math.max(0, spans - 1) * per() + LAND + 100);
  }

  function schedule() {
    clearTimeout(timer);
    card.classList.remove("lc-run");
    card.classList.toggle("lc-held", held);
    const spans = Number(layers[cur].dataset.spans) || 0;
    const dur = ENTER + Math.max(0, spans - 1) * per() + LAND + HOLD;
    card.style.setProperty("--lc-dur", `${dur}ms`);
    if (held || !started || !seen || document.hidden) return;
    void card.offsetWidth;
    card.classList.add("lc-run");
    timer = setTimeout(() => show((cur + 1) % layers.length), dur);
  }

  tabs.forEach((tab, i) => {
    tab.addEventListener("click", () => show(i));
    tab.addEventListener("keydown", (e) => {
      const n = tabs.length;
      const k = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: n - 1 }[e.key];
      if (k === undefined) return;
      e.preventDefault();
      const next = (k + n) % n;
      tabs[next].focus();
      show(next);
    });
  });

  pauseButton.addEventListener("click", () => {
    held = !held;
    pauseButton.setAttribute("aria-label", held ? "Play" : "Pause");
    schedule();
  });
  pauseButton.setAttribute("aria-label", held ? "Play" : "Pause");

  const more = card.querySelector(".lc-more");
  const note = card.querySelector(".lc-note");
  if (more && note) {
    const openNote = (yes) => {
      note.hidden = !yes;
      more.setAttribute("aria-expanded", String(yes));
    };
    openNote(false);
    more.addEventListener("click", () => openNote(note.hidden));
    // Following the link closes the note, so Back finds Home without it (a
    // page kept in the browser's back cache comes back as it was left).
    note.querySelector("a")?.addEventListener("click", () => openNote(false));
    document.addEventListener("click", (event) => {
      if (note.hidden || note.contains(event.target) || more.contains(event.target)) return;
      openNote(false);
    });
    document.addEventListener("keydown", (event) => {
      if (event.key !== "Escape" || note.hidden) return;
      openNote(false);
      more.focus();
    });
  }

  const setPer = () => card.style.setProperty("--lc-per", `${per()}ms`);
  setPer();
  reduced.addEventListener?.("change", setPer);

  select(0);
  orderAll();

  new IntersectionObserver(
    (entries) => {
      seen = entries[entries.length - 1].isIntersecting;
      if (seen && !started) show(0);
      else schedule();
    },
    { threshold: 0.3 },
  ).observe(card);

  document.addEventListener("visibilitychange", schedule);

  // Lines break elsewhere at another width, and fonts can arrive late: site.js
  // fits the rows again on the next frame; the order follows after it. A
  // resize of the height alone (a phone's address bar) breaks no line.
  let again = 0;
  let orderedWidth = window.innerWidth;
  const reorder = () => {
    cancelAnimationFrame(again);
    again = requestAnimationFrame(() => requestAnimationFrame(orderAll));
  };
  window.addEventListener("resize", () => {
    if (window.innerWidth === orderedWidth) return;
    orderedWidth = window.innerWidth;
    reorder();
  });
  document.fonts?.ready.then(reorder);
})();
