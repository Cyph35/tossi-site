// Builds the sample cards in each step's phone (their motion is CSS keyframes in style.css, looping on their own).
// With Reduce Motion the phones are still frames.
(() => {
  // the same five sample cards as the hero (SampleItem.samples in PortalCore)
  const art = [["rings", "#24323F", "#6F8CA8"], ["bands", "#2F3E36", "#93B09A"], ["rings", "#40302F", "#C08E7C"], ["bands", "#2E2A3F", "#A79BC9"], ["rings", "#233A3A", "#7FB3B0"]];
  for (const hand of document.querySelectorAll(".frame-hand")) {
    for (let i = art.length - 1; i >= 0; i--) {
      const c = Object.assign(document.createElement("span"), { className: `art ${art[i][0]}` });
      c.style.setProperty("--base", art[i][1]); c.style.setProperty("--accent", art[i][2]); c.dataset.i = i;
      hand.append(c);
    }
    hand.append(Object.assign(document.createElement("span"), { className: "count", textContent: "12" }));
  }
})();
