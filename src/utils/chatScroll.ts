export interface ScrollMetrics {
  scrollTop: number;
  clientHeight: number;
  scrollHeight: number;
}

export const AUTO_SCROLL_BOTTOM_THRESHOLD_PX = 48;

/**
 * Returns true when the scroll container is already at or within `thresholdPx`
 * of the bottom edge (or when content does not overflow the viewport).
 */
export function isNearBottom(
  metrics: ScrollMetrics,
  thresholdPx: number = AUTO_SCROLL_BOTTOM_THRESHOLD_PX,
): boolean {
  const { scrollTop, clientHeight, scrollHeight } = metrics;
  if (scrollHeight <= clientHeight) return true;
  const distanceFromBottom = scrollHeight - (scrollTop + clientHeight);
  return distanceFromBottom <= thresholdPx;
}

/**
 * Any upward wheel gesture (`deltaY < 0`) signals the user wants to read
 * earlier content and must immediately detach bottom auto-follow.
 */
export function shouldDetachAutoScrollOnWheel(deltaY: number): boolean {
  return deltaY < 0;
}

/**
 * Computes whether bottom auto-follow should remain engaged after a scroll
 * or user-intent event.
 */
export function computeNextAutoScrollLock(params: {
  metrics: ScrollMetrics;
  userScrolledUp?: boolean;
  thresholdPx?: number;
}): boolean {
  if (params.userScrolledUp) return false;
  return isNearBottom(params.metrics, params.thresholdPx);
}
