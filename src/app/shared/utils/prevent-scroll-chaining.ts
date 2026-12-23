/** Prevents scrolling past an element's boundaries from scrolling its ancestors. */
export function preventScrollChaining(element: HTMLElement, signal: AbortSignal): void {
  let lastY = 0;
  element.addEventListener(
    'touchstart',
    (event) => {
      lastY = event.touches[0].clientY;
    },
    { passive: true, signal },
  );

  element.addEventListener(
    'touchmove',
    (event) => {
      if (!event.cancelable || event.touches.length !== 1) return;

      const y = event.touches[0].clientY;
      const delta = lastY - y;
      lastY = y;
      const limit = element.scrollHeight - element.clientHeight;
      if (
        limit <= 0 ||
        (delta < 0 && element.scrollTop <= 0) ||
        (delta > 0 && element.scrollTop >= limit - 1)
      ) event.preventDefault();
    },
    { passive: false, signal },
  );
}
