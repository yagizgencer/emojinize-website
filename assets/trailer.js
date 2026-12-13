/**
 * trailer.js: Home's trailer (assets/trailer.mp4, 52 s, with music).
 *
 *   - Watch the trailer (#watch) plays it in the sample's place (#slot): the
 *     sample card and the trailer's frame share one grid cell, and the switch
 *     is at once (site.css lets the frame settle in from 94% over 0.45 s, no
 *     fade). Where the trailer isn't fully in view (phones, tablets), the page
 *     scrolls to it. Its x goes back to the sample.
 *   - Until then it shows a still (trailer-poster.jpg) and a round play button,
 *     and downloads nothing (preload="none").
 *   - Playing, it has a control bar laid out like the browser's: a progress
 *     line across the top of it, then play/pause and the time on the left,
 *     sound and full screen on the right. The bar hides after a moment of no
 *     pointer movement and comes back on any; on a touch screen a tap brings
 *     it back. A click on the picture pauses or plays, a double click goes
 *     full screen.
 *   - Full screen grows the picture from where it is to fill the window over
 *     a dimmed page (#big) and shrinks it back: the same button, the x in the
 *     window's corner, Escape, or a click beside it. The frame, with the
 *     <video> in it, moves into the overlay within one task, so it keeps
 *     playing; the move is animated from the old box to the new one.
 *
 * State is on the frame (data-state: idle, playing, ended; data-paused,
 * data-muted; ui-off; is-big), since the frame moves into the overlay.
 */
(() => {
  "use strict";

  const $ = (id) => document.getElementById(id);
  const slot = $("slot");
  const fig = $("trailer");
  const watch = $("watch");
  const big = $("big");
  if (!slot || !fig || !watch || !big) return;

  const sample = slot.querySelector(".lc");
  const frame = fig.querySelector(".film-frame");
  const v = frame.querySelector("video");
  const q = (s) => frame.querySelector(s);
  const pp = q(".tbar-pp");
  const mute = q(".tbar-mute");
  const full = q(".tbar-full");
  const track = q(".tbar-track");
  const fill = q(".tbar-fill");
  const time = q(".tbar-time");
  const bigX = big.querySelector(".big-x");

  const LENGTH = 52;
  const EASE = "cubic-bezier(0.2, 0.8, 0.2, 1)";
  const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
  const fmt = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
  const length = () => (Number.isFinite(v.duration) && v.duration > 0 ? v.duration : LENGTH);
  const grown = () => fig.classList.contains("grown");

  const set = (state) => {
    frame.dataset.state = state;
  };

  /* ---------- playing ---------- */

  function play() {
    v.muted = false;
    if (v.readyState >= 1) v.currentTime = 0;
    set("playing");
    v.play().catch(() => set("idle"));
  }

  function stop() {
    if (grown()) shrink({ instant: true });
    v.pause();
    set("idle");
  }

  /* ---------- the sample or the trailer ---------- */

  function show(trailer) {
    slot.classList.toggle("playing", trailer);
    slot.classList.add("switched");
    sample.inert = trailer;
    fig.inert = !trailer;
  }

  watch.addEventListener("click", () => {
    show(true);
    play();
    // On a phone or tablet the trailer may be below the button.
    requestAnimationFrame(() => {
      const r = slot.getBoundingClientRect();
      if (r.top < 0 || r.bottom > innerHeight) slot.scrollIntoView({ behavior: calm() ? "auto" : "smooth", block: "center" });
    });
  });

  fig.querySelector(".film-x").addEventListener("click", () => {
    stop();
    show(false);
    watch.focus({ preventScroll: true });
  });

  /* ---------- full screen: grown over the page ---------- */

  // Animate el from box a to where it is now (box b).
  function fromBox(el, a, b) {
    if (calm()) return;
    el.animate(
      [
        {
          transformOrigin: "0 0",
          transform: `translate(${a.left - b.left}px, ${a.top - b.top}px) scale(${a.width / b.width}, ${a.height / b.height})`,
        },
        { transformOrigin: "0 0", transform: "none" },
      ],
      { duration: 460, easing: EASE },
    );
  }

  function grow() {
    if (grown()) return;
    const a = frame.getBoundingClientRect();
    big.hidden = false;
    big.querySelector(".big-box").append(frame);
    fig.classList.add("grown");
    frame.classList.add("is-big");
    fromBox(frame, a, frame.getBoundingClientRect());
    requestAnimationFrame(() => big.classList.add("open"));
    bigX.focus({ preventScroll: true });
    flags();
  }

  function shrink({ instant = false } = {}) {
    if (!grown()) return;
    const a = frame.getBoundingClientRect();
    fig.prepend(frame);
    fig.classList.remove("grown");
    frame.classList.remove("is-big");
    if (!instant) fromBox(frame, a, frame.getBoundingClientRect());
    big.classList.remove("open");
    setTimeout(() => {
      if (!big.classList.contains("open")) big.hidden = true;
    }, instant || calm() ? 0 : 360);
    if (!instant) full.focus({ preventScroll: true });
    flags();
  }

  bigX.addEventListener("click", () => shrink());
  big.querySelector(".big-backdrop").addEventListener("click", () => shrink());
  addEventListener("keydown", (event) => {
    if (event.key === "Escape" && grown()) shrink();
  });

  /* ---------- the control bar ---------- */

  function paint() {
    const t = v.currentTime;
    fill.style.width = `${Math.min(100, (t / length()) * 100)}%`;
    time.textContent = `${fmt(t)} / ${fmt(length())}`;
    track.setAttribute("aria-valuemax", String(Math.round(length())));
    track.setAttribute("aria-valuenow", String(Math.round(t)));
    track.setAttribute("aria-valuetext", fmt(t));
  }

  function loop() {
    paint();
    if (!v.paused && !v.ended) requestAnimationFrame(loop);
  }

  function flags() {
    frame.dataset.paused = v.paused ? "yes" : "no";
    frame.dataset.muted = v.muted ? "yes" : "no";
    pp.setAttribute("aria-label", v.paused ? "Play" : "Pause");
    mute.setAttribute("aria-label", v.muted ? "Unmute" : "Mute");
    full.setAttribute("aria-label", grown() ? "Exit full screen" : "Full screen");
  }

  // Shown while the pointer moves; hidden a moment after it stops, unless
  // paused or a control has the keyboard's focus.
  let timer = 0;
  function wake() {
    frame.classList.remove("ui-off");
    clearTimeout(timer);
    if (!v.paused) timer = setTimeout(() => !frame.matches(":focus-within") && frame.classList.add("ui-off"), 2400);
  }

  v.addEventListener("play", () => {
    flags();
    loop();
    wake();
  });
  v.addEventListener("pause", () => {
    flags();
    wake();
  });
  v.addEventListener("volumechange", flags);
  v.addEventListener("loadedmetadata", paint);
  v.addEventListener("seeked", paint);
  v.addEventListener("ended", () => set("ended"));

  frame.querySelector(".film-play").addEventListener("click", play);
  pp.addEventListener("click", () => (v.paused ? v.play() : v.pause()));
  mute.addEventListener("click", () => (v.muted = !v.muted));
  full.addEventListener("click", () => {
    grown() ? shrink() : grow();
    wake();
  });

  // Seeking: press or drag on the line, or arrow keys on it.
  const seekAt = (event) => {
    const r = track.getBoundingClientRect();
    const f = Math.min(1, Math.max(0, (event.clientX - r.left) / r.width));
    v.currentTime = f * length();
    paint();
  };
  track.addEventListener("pointerdown", (event) => {
    track.setPointerCapture(event.pointerId);
    seekAt(event);
    track.addEventListener("pointermove", seekAt);
    track.addEventListener("pointerup", () => track.removeEventListener("pointermove", seekAt), { once: true });
  });
  track.addEventListener("keydown", (event) => {
    const step = { ArrowLeft: -5, ArrowRight: 5, ArrowDown: -5, ArrowUp: 5 }[event.key];
    if (step) v.currentTime = Math.min(length(), Math.max(0, v.currentTime + step));
    else if (event.key === "Home") v.currentTime = 0;
    else if (event.key === "End") v.currentTime = length() - 0.1;
    else return;
    event.preventDefault();
    paint();
  });

  // The picture: a click pauses or plays, a double click goes full screen.
  // On a touch screen a tap while the bar is hidden only brings the bar back.
  let pending = 0;
  let revealing = false;
  v.addEventListener("pointerdown", (event) => {
    revealing = event.pointerType !== "mouse" && frame.classList.contains("ui-off");
  });
  v.addEventListener("click", () => {
    if (frame.dataset.state !== "playing") return;
    if (revealing) {
      revealing = false;
      wake();
      return;
    }
    clearTimeout(pending);
    pending = setTimeout(() => pp.click(), 220);
  });
  v.addEventListener("dblclick", () => {
    clearTimeout(pending);
    full.click();
  });

  frame.addEventListener("pointermove", wake);
  frame.addEventListener("focusin", wake);
  frame.addEventListener("pointerleave", (event) => {
    // A lifted finger leaves too; touch keeps the bar for the usual while.
    if (v.paused || event.pointerType !== "mouse") return;
    clearTimeout(timer);
    timer = setTimeout(() => frame.classList.add("ui-off"), 700);
  });

  set("idle");
  flags();
  paint();
})();
