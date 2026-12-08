// The hero scene: throw from the iPhone to the Mac and back, like Tossi does.
// Drag in any direction and soft light gathers at that edge while the other screen shows a preview.
// Flick or drag far, in any direction (or tap, or press Enter) and it leaves in light and lands on the other screen; a deck fans as it arrives.
// Reduce Motion: a crossfade and a brief glow, no flight.
(() => {
  const scene = document.querySelector(".scene");
  if (!scene) return;
  const hand = scene.querySelector(".hand"), live = document.getElementById("throw-live");
  const reduce = matchMedia("(prefers-reduced-motion: reduce)"), stacked = matchMedia("(max-width: 880px)");
  const out = "cubic-bezier(0.16, 1, 0.3, 1)";
  const vec = { left: [-1, 0], right: [1, 0], top: [0, -1], bottom: [0, 1] };
  // SampleItem.samples 0, 2, 4, 5, 7 in PortalCore: the app's own placeholder art.
  const art = [["rings", "#24323F", "#6F8CA8"], ["bands", "#2F3E36", "#93B09A"], ["rings", "#40302F", "#C08E7C"], ["bands", "#2E2A3F", "#A79BC9"], ["rings", "#233A3A", "#7FB3B0"]];
  const dev = {};
  for (const el of scene.querySelectorAll(".device")) {
    const screen = el.querySelector(".screen"), name = el.dataset.device;
    const glow = Object.assign(document.createElement("div"), { className: "glow" });
    const peek = Object.assign(document.createElement("div"), { className: "peek" });
    screen.append(glow, peek);
    dev[name] = { screen, glow, peek, flares: {}, hint: screen.querySelector(".hint"), toast: screen.querySelector(".toast"),
      label: name === "phone" ? "iPhone" : "Mac", place: name === "phone" ? "Photos" : "Downloads" };
  }
  let holder = "phone", count = 1, busy = false, drag = null, dragged = false;
  const toastTimer = {};

  const other = d => (d === "phone" ? "mac" : "phone");
  const edgeOf = (x, y) => (Math.abs(x) > Math.abs(y) ? (x < 0 ? "left" : "right") : (y < 0 ? "top" : "bottom"));
  const toward = d => (d === "phone" ? (stacked.matches ? "top" : "right") : (stacked.matches ? "bottom" : "left"));
  const sleep = ms => new Promise(t => setTimeout(t, ms));
  const clamp = (v, a, b) => Math.min(Math.max(v, a), b);

  // DeckLayout.card in PortalEffects, scaled from points to this card's width.
  function fan(i, n, spread) {
    const k = hand.offsetWidth / 240, t = n === 1 ? 0 : (i / (n - 1)) * 2 - 1;
    return `translate(${t * (6 + 58 * spread) * k}px, ${Math.abs(t) * (2 + 10 * spread) * k}px) rotate(${t * (4 + 14 * spread)}deg)`;
  }
  const rest = () => (count > 1 ? 0.55 : 0);
  const shown = () => Math.min(count, 5);   // like DeckLayout.maxVisible: a bigger set shows five cards and its count
  const cards = () => [...hand.querySelectorAll(".art")];

  function render() {
    hand.replaceChildren();
    for (let i = shown() - 1; i >= 0; i--) {   // card 0 is on top, so it goes in last
      const [kind, base, accent] = art[i];
      const c = Object.assign(document.createElement("span"), { className: `art ${kind}` });
      c.style.setProperty("--base", base); c.style.setProperty("--accent", accent); c.dataset.i = i;
      hand.append(c);
    }
    if (count > 1) hand.append(Object.assign(document.createElement("span"), { className: "count", textContent: count }));
    cards().forEach(c => (c.style.transform = fan(+c.dataset.i, shown(), rest())));
    const top = cards().at(-1).cloneNode();
    top.style.transform = "";
    for (const d of Object.values(dev)) d.peek.replaceChildren(top.cloneNode());
    label();
  }

  function label() {
    const what = count > 1 ? `${count} photos` : "A photo";
    hand.setAttribute("aria-label", `${what} on the ${dev[holder].label}. Press Enter to throw ${count > 1 ? "them" : "it"} to the ${dev[other(holder)].label}, or drag.`);
    for (const [name, d] of Object.entries(dev)) {
      d.hint.textContent = name !== holder ? `Ready for your ${dev[holder].label}.`
        : name === "phone" ? (stacked.matches ? "Flick up to the Mac." : "Flick toward the Mac.")
        : `Drag ${count > 1 ? "them" : "it"} back to the iPhone.`;
      d.hint.style.opacity = 1;
    }
  }

  // One flare per device and edge, made once and reused: a new gradient node mid-flight would paint during the throw.
  function flare(d, edge, along, peak, ms) {
    const fl = dev[d].flares;
    let f = fl[edge];
    if (!f) { f = fl[edge] = Object.assign(document.createElement("div"), { className: "flare" }); f.dataset.edge = edge; dev[d].screen.append(f); }
    f.style.setProperty("--y", `${along * 100}%`);
    f.animate(reduce.matches ? [{ opacity: 0 }, { opacity: peak }, { opacity: 0 }] : [{ opacity: 0 }, { opacity: peak, offset: 0.18 }, { opacity: 0 }], { duration: ms, easing: "ease-out" });
  }

  // The hold: only opacity changes while you drag, so the browser composites instead of repainting.
  function aim() {
    dev[holder].glow.dataset.edge = toward(holder);
    dev[other(holder)].peek.dataset.edge = toward(other(holder));
  }
  function hold(p) {
    dev[holder].glow.style.opacity = (p * 0.9).toFixed(3);
    dev[other(holder)].peek.style.opacity = (clamp((p - 0.25) / 0.75, 0, 1) * 0.55).toFixed(3);
  }

  // A finger floats in, presses (a frosted contact dot and a ripple under the tip), swipes the card toward the edge leaning
  // into it with the dot travelling along, then lifts off. Resolves when the swipe starts, so the card goes with it.
  async function swipe(d, ux, uy, far, leave) {
    const screen = dev[d].screen;
    const dot = Object.assign(document.createElement("span"), { className: "contact" });
    const ring = Object.assign(document.createElement("span"), { className: "contact ring" });
    const f = Object.assign(document.createElement("span"), { className: "finger", innerHTML: FINGER });
    screen.append(dot, ring, f);
    const at = "translate(-30%, -8%)", c = "translate(-50%, -50%)";   // fingertip, and the dot, on the card's centre
    const air = "drop-shadow(0 18px 16px rgb(0 0 0 / 0.28))", glass = "drop-shadow(0 4px 5px rgb(0 0 0 / 0.5))";
    const lean = (ux || 0) * 10 - (uy || 0) * 4;
    // floating in, then down onto the glass with a small squish
    await f.animate([
      { transform: `${at} translate(10px, 34px) rotate(8deg) scale(1.18)`, opacity: 0, filter: air },
      { transform: `${at} rotate(1deg) scale(1.03)`, opacity: 1, filter: air, offset: 0.7 },
      { transform: `${at} scale(0.95)`, opacity: 1, filter: glass }],
      { duration: 420, easing: "cubic-bezier(0.2, 0.9, 0.3, 1)", fill: "forwards" }).finished;
    dot.animate([{ transform: `${c} scale(0.4)`, opacity: 0 }, { transform: `${c} scale(1)`, opacity: 1 }], { duration: 140, easing: out, fill: "forwards" });
    ring.animate([{ transform: `${c} scale(0.6)`, opacity: 0.8 }, { transform: `${c} scale(2.2)`, opacity: 0 }],
      { duration: 600, easing: "cubic-bezier(0.2, 0.8, 0.2, 1)", fill: "forwards" }).finished.then(() => ring.remove());
    await sleep(110);
    // the swipe with the dot under the tip, then the lift
    const dx = ux * far * 0.5, dy = uy * far * 0.5, ms = leave + 260, ease = "cubic-bezier(0.45, 0, 0.4, 1)";
    dot.animate([
      { transform: `${c} scale(1)`, opacity: 1 },
      { transform: `${c} translate(${dx}px, ${dy}px) scale(0.9)`, opacity: 0.9, offset: 0.62 },
      { transform: `${c} translate(${dx * 1.06}px, ${dy * 1.06}px) scale(0.5)`, opacity: 0, offset: 0.75 },
      { transform: `${c} translate(${dx * 1.06}px, ${dy * 1.06}px) scale(0.5)`, opacity: 0 }],
      { duration: ms, easing: ease, fill: "forwards" }).finished.then(() => dot.remove());
    f.animate([
      { transform: `${at} scale(0.95)`, opacity: 1, filter: glass },
      { transform: `${at} translate(${dx}px, ${dy}px) rotate(${lean}deg) scale(0.95)`, opacity: 1, filter: glass, offset: 0.62 },
      { transform: `${at} translate(${dx * 1.2}px, ${dy * 1.2 - 22}px) rotate(${lean * 1.4}deg) scale(1.14)`, opacity: 0, filter: air }],
      { duration: ms, easing: ease, fill: "forwards" }).finished.then(() => f.remove());
  }
  const FINGER = '<svg viewBox="0 0 40 52" aria-hidden="true"><path d="M15 5.5a3.5 3.5 0 0 1 7 0V22l2-.4a3.4 3.4 0 0 1 4 2.3 3.4 3.4 0 0 1 4.2 2.4 3.4 3.4 0 0 1 4.3 3V38a12 12 0 0 1-12 12h-3.2a12 12 0 0 1-9.6-4.8L5.3 37.3a3.4 3.4 0 0 1 5-4.6L15 37z"/></svg>';

  function toast(d, text) {
    const t = dev[d].toast;
    t.textContent = text; t.classList.add("on");
    clearTimeout(toastTimer[d]); toastTimer[d] = setTimeout(() => t.classList.remove("on"), 3000);   // the app's 3 s linger
  }
  function clearToasts() { for (const [name, d] of Object.entries(dev)) { clearTimeout(toastTimer[name]); d.toast.classList.remove("on"); } }

  // dir: the flick direction [x, y]; any direction throws, and the card leaves that way. Without it, it leaves toward the other device.
  async function throwAcross(from = { x: 0, y: 0 }, speed = 1, announce = true, dir) {
    if (busy) return;
    busy = true; clearToasts();
    const src = holder, dst = other(holder), exit = dir ? edgeOf(...dir) : toward(src), entry = toward(dst), [vx, vy] = vec[exit];
    const r = dev[src].screen.getBoundingClientRect(), s = dev[dst].screen.getBoundingClientRect();
    const along = clamp(vx ? 0.5 + from.y / r.height : 0.5 + from.x / r.width, 0.15, 0.85);
    const tilt = from.x / 40, n = shown(), badge = hand.querySelector(".count");
    dev[src].hint.style.opacity = 0;
    hold(0);

    if (reduce.matches) {
      await hand.animate([{ transform: `translate(${from.x}px, ${from.y}px) rotate(${tilt}deg)`, opacity: 1 },
        { transform: `translate(${from.x}px, ${from.y}px) rotate(${tilt}deg) scale(0.96)`, opacity: 0 }], { duration: 250, fill: "forwards" }).finished;
      flare(src, exit, along, 0.5, 500);
      await sleep(200);
      move(dst);
      flare(dst, entry, 0.5, 0.5, 500);
      await hand.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 300 }).finished;
    } else {
      const leave = Math.max(240, 440 - 120 * speed), far = Math.max(r.width, r.height);
      const len = dir ? Math.hypot(...dir) : 1, [ux, uy] = dir ? [dir[0] / len, dir[1] / len] : [vx, vy];
      const spin = (vx ? vx : 1) * 14 * Math.min(speed, 1.6);
      if (!from.x && !from.y) await swipe(src, ux, uy, far, leave);   // a tap: a finger shows the flick it stands for
      hand.animate([{ transform: `translate(${from.x}px, ${from.y}px) rotate(${tilt}deg)` },
        { transform: `translate(${from.x + ux * far}px, ${from.y + uy * far}px) rotate(${tilt + spin}deg) scale(0.92)` }],
        { duration: leave, easing: "cubic-bezier(0.4, 0, 1, 1)", fill: "forwards" });
      setTimeout(() => flare(src, exit, along, 0.95, 900), leave * 0.5);
      await sleep(leave + 130);   // a breath in the air between the devices
      move(dst);
      const [ex, ey] = vec[entry], dist = (ex ? s.width : s.height) / 2 + hand.offsetWidth;
      // the landing keeps the throw's position along the edge and its speed: a harder flick lands quicker
      const same = !vx === !ex, lateral = same ? (along - 0.5) * (ex ? s.height : s.width) : 0;   // a flick on the other axis lands centred
      const land = clamp(820 - 120 * speed, 520, 820) + (n > 1 ? 280 : 0);
      flare(dst, entry, same ? along : 0.5, 0.9, 1100);
      if (badge) badge.style.opacity = 0;
      await Promise.all(cards().map(c => {
        const i = +c.dataset.i;
        const start = `translate(${ex * dist + (vx ? 0 : lateral)}px, ${ey * dist + (vx ? lateral : 0)}px) rotate(${-spin * 0.6}deg) `;
        const frames = n > 1   // a set spreads apart as it lands, then gathers
          ? [{ transform: start + fan(i, n, 0.2), easing: out }, { transform: fan(i, n, 1), offset: 0.55, easing: "ease-in-out" }, { transform: fan(i, n, rest()) }]
          : [{ transform: start + fan(i, n, 0), easing: out }, { transform: fan(i, n, 0) }];
        return c.animate(frames, { duration: land, delay: i * 45, easing: "linear", fill: "backwards" }).finished;
      }));
      if (badge) { badge.style.opacity = ""; badge.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 200 }); }
    }
    hand.getAnimations().forEach(a => a.cancel());
    const text = count > 1 ? `${count} saved to ${dev[dst].place}` : `Saved to ${dev[dst].place}`;
    toast(dst, text);
    if (announce) live.textContent = `Landed on the ${dev[dst].label}. ${text}.`;
    busy = false;
  }

  function move(d) {
    hand.getAnimations().forEach(a => a.cancel());
    hand.style.transform = "";
    holder = d;
    const screen = dev[d].screen, focused = document.activeElement === hand;
    // moveBefore keeps focus where supported; elsewhere focus comes back here, unless the user has moved on
    if (screen.moveBefore) screen.moveBefore(hand, screen.firstChild); else screen.prepend(hand);
    if (focused && document.activeElement !== hand) hand.focus({ preventScroll: true });
    label();
  }

  // Arrow key away from the other device: it stays, and the hint points the way.
  function nudge() {
    const h = dev[holder].hint, [vx, vy] = vec[toward(holder)];
    if (reduce.matches) return void h.animate([{ opacity: 1 }, { opacity: 0.4 }, { opacity: 1 }], { duration: 500, iterations: 2 });
    h.animate([{ translate: "0 0" }, { translate: `${vx * 8}px ${vy * 8}px` }, { translate: "0 0" }], { duration: 420, iterations: 2, easing: "ease-in-out" });
  }

  hand.addEventListener("pointerdown", e => {
    if (busy || e.button > 0) return;
    hand.setPointerCapture(e.pointerId);
    drag = { x0: e.clientX, y0: e.clientY, x: 0, y: 0, t: performance.now(), vx: 0, vy: 0, frame: 0 };
    aim(); clearToasts(); scene.classList.add("dragging");
  });
  // Visual updates once per frame; velocity from every event.
  function paint() {
    if (!drag) return;
    drag.frame = 0;
    const { x, y } = drag, r = dev[holder].screen.getBoundingClientRect();
    hand.style.transform = `translate(${x}px, ${y}px) rotate(${x / 40}deg)`;
    const edge = edgeOf(x, y), glow = dev[holder].glow;
    if (glow.dataset.edge !== edge) glow.dataset.edge = edge;   // the light gathers at whichever edge you aim at
    hold(clamp(Math.hypot(x, y) / (Math.min(r.width, r.height) * 0.42), 0, 1));
  }
  hand.addEventListener("pointermove", e => {
    if (!drag) return;
    const now = performance.now(), x = e.clientX - drag.x0, y = e.clientY - drag.y0, dt = Math.max(now - drag.t, 1);
    drag.vx = 0.7 * drag.vx + 0.3 * (x - drag.x) / dt; drag.vy = 0.7 * drag.vy + 0.3 * (y - drag.y) / dt;   // px per ms, smoothed
    drag.x = x; drag.y = y; drag.t = now;
    if (!drag.frame) drag.frame = requestAnimationFrame(paint);
  });
  const release = () => {
    if (!drag) return;
    const d = drag; drag = null;
    cancelAnimationFrame(d.frame);
    scene.classList.remove("dragging");
    if (performance.now() - d.t > 150) { d.vx = 0; d.vy = 0; }   // held still before letting go: not a flick
    if (Math.hypot(d.x, d.y) < 6) { hand.style.transform = ""; hold(0); return; }   // a tap: the click that follows throws
    dragged = true;
    const r = dev[holder].screen.getBoundingClientRect(), speed = Math.hypot(d.vx, d.vy);
    const reach = Math.hypot(d.x, d.y) / (Math.min(r.width, r.height) * 0.42);
    hand.style.transform = "";
    // a flick (fast) or a long drag throws, in any direction; a short slow drag settles back
    if (speed > 0.3 || reach > 0.7) return throwAcross({ x: d.x, y: d.y }, Math.max(speed, 0.6), true, speed > 0.3 ? [d.vx, d.vy] : [d.x, d.y]);
    hold(0);
    hand.animate([{ transform: `translate(${d.x}px, ${d.y}px) rotate(${d.x / 40}deg)` }, { transform: "translate(0, 0)" }], { duration: 380, easing: out });
  };
  hand.addEventListener("pointerup", release);
  hand.addEventListener("pointercancel", release);
  hand.addEventListener("click", () => { if (dragged) { dragged = false; return; } throwAcross(); });   // tap, Enter and Space
  hand.addEventListener("keydown", e => {
    const edge = { ArrowLeft: "left", ArrowRight: "right", ArrowUp: "top", ArrowDown: "bottom" }[e.key];
    if (!edge) return;
    e.preventDefault();
    edge === toward(holder) ? throwAcross() : nudge();
  });

  for (const b of document.querySelectorAll(".pick button")) b.addEventListener("click", () => {
    if (busy) return;
    count = +b.dataset.count;
    for (const o of document.querySelectorAll(".pick button")) o.setAttribute("aria-pressed", o === b);
    clearToasts();
    if (holder !== "phone") move("phone");
    render();
    if (!reduce.matches) cards().forEach(c => c.animate([{ transform: fan(+c.dataset.i, shown(), 0) + " scale(0.9)", opacity: 0 }, { transform: c.style.transform, opacity: 1 }], { duration: 420, easing: out }));
  });
  stacked.addEventListener("change", label);
  render();

  // The hero shows the moment once by itself: over to the Mac and back. Any touch, key or pick stops it for good.
  let demo = !reduce.matches;
  const stop = () => { demo = false; };
  for (const ev of ["pointerdown", "keydown", "wheel", "touchstart"]) addEventListener(ev, stop, { once: true, capture: true, passive: true });
  new IntersectionObserver(async (entries, io) => {
    if (!entries[0].isIntersecting) return;
    io.disconnect();
    await sleep(1400);
    if (demo && !busy && !document.hidden) await throwAcross({ x: 0, y: 0 }, 1.1, false);
    await sleep(2200);
    if (demo && !busy && !document.hidden) await throwAcross({ x: 0, y: 0 }, 1.1, false);
  }, { threshold: 0.6 }).observe(scene);
})();
