// Scrolling plays the throw on a pinned phone: Pick fans the set up, Hold gathers the light at the edge, Flick sends it off.
// Also the speed bar. Both only with motion allowed; otherwise the steps read as a list and the bar shows full.
(() => {
  const reduce = matchMedia("(prefers-reduced-motion: reduce)");
  // the story needs a tall enough screen to show the phone and its step together; short or zoomed views get the list
  if (reduce.matches || !matchMedia("(min-height: 640px)").matches) return;   // shortcut: settings changed mid-visit apply on reload
  document.documentElement.classList.add("motion");

  // The speed bar fills in the real measured time when asked.
  const speed = document.querySelector(".speed"), play = speed?.querySelector(".play");
  play?.addEventListener("click", () => { speed.classList.remove("go"); void speed.offsetWidth; speed.classList.add("go"); });   // restart on each press

  const story = document.querySelector(".story");
  if (!story) return;
  const hand = story.querySelector(".story-hand");
  // the same five sample cards as the hero (SampleItem.samples in PortalCore); their motion is CSS keyframes in style.css
  const art = [["rings", "#24323F", "#6F8CA8"], ["bands", "#2F3E36", "#93B09A"], ["rings", "#40302F", "#C08E7C"], ["bands", "#2E2A3F", "#A79BC9"], ["rings", "#233A3A", "#7FB3B0"]];
  for (let i = art.length - 1; i >= 0; i--) {
    const c = Object.assign(document.createElement("span"), { className: `art ${art[i][0]}` });
    c.style.setProperty("--base", art[i][1]); c.style.setProperty("--accent", art[i][2]); c.dataset.i = i;
    hand.append(c);
  }
  hand.append(Object.assign(document.createElement("span"), { className: "count", textContent: "12" }));
  if (CSS.supports("animation-timeline: view()")) return;   // the browser scrubs the story with the scroll itself

  // Fallback: scrub the same paused CSS animations from the scroll position, once per frame, with no layout writes.
  const anims = story.getAnimations({ subtree: true });
  let frame = 0;
  function scrub() {
    frame = 0;
    const r = story.getBoundingClientRect(), p = Math.min(Math.max(-r.top / Math.max(r.height - innerHeight, 1), 0), 1);
    for (const a of anims) a.currentTime = p * 999;   // just short of the 1 s end, so fill keeps the last frame
  }
  addEventListener("scroll", () => { if (!frame) frame = requestAnimationFrame(scrub); }, { passive: true });
  addEventListener("resize", scrub);
  scrub();
})();
