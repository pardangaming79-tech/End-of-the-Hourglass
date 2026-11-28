/**
 * Monitors viewport orientation and displays a rotate-to-landscape overlay
 * when a mobile/touch device (or narrow viewport) is held in portrait mode.
 */
export function setupOrientationGuard(): () => void {
  const overlay = document.getElementById('orientation-overlay');
  if (!overlay) {
    return () => {};
  }

  const updateOverlay = (): void => {
    const isPortrait = window.innerHeight > window.innerWidth;
    const isCoarsePointer = window.matchMedia('(pointer: coarse)').matches;
    const isTouch = 'ontouchstart' in window || navigator.maxTouchPoints > 0;
    const isNarrowPortrait = window.innerWidth <= 900;

    const shouldShow = isPortrait && (isCoarsePointer || isTouch || isNarrowPortrait);
    overlay.classList.toggle('hidden', !shouldShow);
  };

  updateOverlay();
  window.addEventListener('resize', updateOverlay);
  window.addEventListener('orientationchange', updateOverlay);

  return () => {
    window.removeEventListener('resize', updateOverlay);
    window.removeEventListener('orientationchange', updateOverlay);
  };
}
