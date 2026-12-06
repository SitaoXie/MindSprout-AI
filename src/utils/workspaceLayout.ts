export interface WorkspaceLayoutPrefs {
  aiSidebarWidth: number;
  tocUserCollapsed: boolean;
}

export interface WorkspaceLayoutMetrics {
  /** True when viewport is wide enough for side-by-side split with the AI sidebar */
  isDesktopSplit: boolean;
  /** Applied right AI sidebar width (0 when closed) */
  effectiveAiWidth: number;
  /** Remaining width available to the left workspace (header + TOC + reading pane) */
  availableWorkspaceWidth: number;
  /** True when remaining space is too compact to keep the left TOC docked open */
  shouldAutoCollapseToc: boolean;
  /** True when left TOC is rendered docked side-by-side in the workspace */
  isTocDockedOpen: boolean;
  /** True when top header should switch to compact labels to avoid crowding */
  isCompactHeader: boolean;
  /** True when top nav should collapse into the secondary mobile/compact strip */
  useCompactNavRow: boolean;
}

export const DEFAULT_AI_SIDEBAR_WIDTH = 400;
export const MIN_AI_SIDEBAR_WIDTH = 340;
export const MAX_AI_SIDEBAR_WIDTH = 720;
export const MIN_WORKSPACE_WIDTH = 420;
export const DESKTOP_SPLIT_BREAKPOINT = 768;
/** Minimum left-workspace width to keep both left TOC (264px) and reading pane comfortable */
export const AUTO_COLLAPSE_TOC_WIDTH = 1020;

export const DEFAULT_LAYOUT_PREFS: WorkspaceLayoutPrefs = {
  aiSidebarWidth: DEFAULT_AI_SIDEBAR_WIDTH,
  tocUserCollapsed: false,
};

/**
 * Compute maximum allowed AI sidebar width for a given desktop viewport so
 * the left learning workspace always retains readable width.
 */
export function getMaxAISidebarWidth(viewportWidth: number): number {
  if (viewportWidth < DESKTOP_SPLIT_BREAKPOINT) return viewportWidth;
  return Math.max(
    MIN_AI_SIDEBAR_WIDTH,
    Math.min(MAX_AI_SIDEBAR_WIDTH, Math.floor(viewportWidth - MIN_WORKSPACE_WIDTH)),
  );
}

/**
 * Clamp requested AI sidebar width within ergonomic bounds.
 */
export function clampAISidebarWidth(requestedWidth: number, viewportWidth: number): number {
  if (!Number.isFinite(requestedWidth)) return DEFAULT_AI_SIDEBAR_WIDTH;
  if (viewportWidth < DESKTOP_SPLIT_BREAKPOINT) return viewportWidth;
  const maxAllowed = getMaxAISidebarWidth(viewportWidth);
  return Math.round(Math.min(maxAllowed, Math.max(MIN_AI_SIDEBAR_WIDTH, requestedWidth)));
}

/**
 * Pure Paper-Workbench split-pane coordinator:
 * - On desktop (>= 768px), opening/resizing the AI sidebar synchronously shrinks
 *   availableWorkspaceWidth instead of covering the left content.
 * - When availableWorkspaceWidth drops below AUTO_COLLAPSE_TOC_WIDTH (1020px),
 *   the left curriculum directory automatically folds into a slide-over drawer
 *   so the main reading pane expands cleanly.
 * - Expanding space back automatically restores the docked TOC unless the user
 *   explicitly collapsed it manually.
 */
export function computeWorkspaceLayoutMetrics(params: {
  viewportWidth: number;
  aiSidebarOpen: boolean;
  aiSidebarWidth: number;
  tocUserCollapsed: boolean;
}): WorkspaceLayoutMetrics {
  const safeViewport = Math.max(320, Math.round(params.viewportWidth || 1440));
  const isDesktopSplit = safeViewport >= DESKTOP_SPLIT_BREAKPOINT;
  const effectiveAiWidth = params.aiSidebarOpen
    ? clampAISidebarWidth(params.aiSidebarWidth, safeViewport)
    : 0;
  const availableWorkspaceWidth = isDesktopSplit
    ? Math.max(0, safeViewport - effectiveAiWidth)
    : safeViewport;
  const shouldAutoCollapseToc = availableWorkspaceWidth < AUTO_COLLAPSE_TOC_WIDTH;
  const isTocDockedOpen = !shouldAutoCollapseToc && !params.tocUserCollapsed;
  const isCompactHeader = availableWorkspaceWidth < 940;
  const useCompactNavRow = availableWorkspaceWidth < 760;

  return {
    isDesktopSplit,
    effectiveAiWidth,
    availableWorkspaceWidth,
    shouldAutoCollapseToc,
    isTocDockedOpen,
    isCompactHeader,
    useCompactNavRow,
  };
}
