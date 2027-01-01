const observed = new WeakSet();
const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const Motion = window.Motion;

if (Motion && !reduceMotion) {
  const { animate, inView } = Motion;

  function observeRevealElements(root = document) {
    const elements = Array.from(root.querySelectorAll(".motion-reveal"));
    if (root instanceof Element && root.matches(".motion-reveal")) elements.unshift(root);
    elements.forEach((element) => {
      if (observed.has(element)) return;
      observed.add(element);
      inView(element, () => {
        animate(element, { opacity: [0, 1], y: [18, 0] }, {
          duration: 0.65,
          ease: [0.22, 1, 0.36, 1]
        });
      }, { amount: 0.12 });
    });
  }

  observeRevealElements();
  new MutationObserver((records) => {
    records.forEach((record) => {
      record.addedNodes.forEach((node) => {
        if (node instanceof Element) observeRevealElements(node);
      });
    });
  }).observe(document.body, { childList: true, subtree: true });
}
