export function lockPageScroll (document: Document, isScrollLocked: boolean) {
  const root = document.documentElement;

  if (isScrollLocked) return;

  root.style.scrollbarGutter = 'stable';
  root.style.overflowY = 'hidden';

  return {
    overflowY: root.style.overflowY,
    scrollbarGutter: root.style.scrollbarGutter,
  };
}

export function unlockScroll(
  document: Document,
  isScrollLocked: boolean,
  scrollParams: { overflowY: string, scrollbarGutter: string })
{
  const root = document.documentElement;

  if (!isScrollLocked) return;

  root.style.overflowY = scrollParams.overflowY;
  root.style.scrollbarGutter = scrollParams.scrollbarGutter;
}
