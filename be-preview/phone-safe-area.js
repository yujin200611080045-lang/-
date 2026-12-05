(() => {
  const root = document.documentElement;
  const standalone = matchMedia('(display-mode: standalone)');
  const edges = ['top', 'right', 'bottom', 'left'];

  function update() {
    const frame = window.frameElement;
    if (frame?.hasAttribute('data-be-safe-frame')) {
      const parentRoot = frame.ownerDocument.documentElement;
      const style = frame.ownerDocument.defaultView.getComputedStyle(parentRoot);
      const inheritedEdges = frame.getAttribute('data-be-safe-frame') === 'bottom' ? ['bottom'] : edges;
      for (const edge of inheritedEdges) {
        const value = style.getPropertyValue('--be-safe-' + edge).trim();
        if (value) root.style.setProperty('--be-frame-safe-' + edge, value);
      }
    }

    // The root client height is the layout viewport even when the document canvas is taller.
    const gap = window === window.top && (navigator.standalone === true || standalone.matches)
      && screen.width === root.clientWidth
      ? Math.max(0, screen.height - root.clientHeight)
      : 0;
    root.style.setProperty('--be-screen-gap', gap + 'px');
  }

  update();
  addEventListener('resize', update);
  addEventListener('pageshow', update);
})();
