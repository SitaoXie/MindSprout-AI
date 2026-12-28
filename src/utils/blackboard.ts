import type { AgentBlackboard, AgentBlackboardSnapshot } from '../types/agent';

export const MIN_BLACKBOARD_HEIGHT = 96;
export const DEFAULT_BLACKBOARD_HEIGHT = 240;
export const MAX_BLACKBOARD_HEIGHT_FALLBACK = 640;
export const MAX_BLACKBOARD_HISTORY = 20;

export const MIN_TUTOR_FONT_SIZE = 11;
export const MAX_TUTOR_FONT_SIZE = 22;
export const DEFAULT_AGENT_CHAT_FONT_SIZE = 15;
export const DEFAULT_BLACKBOARD_FONT_SIZE = 13;

export const MIN_VISUAL_SCALE_PCT = 50;
export const MAX_VISUAL_SCALE_PCT = 180;
export const DEFAULT_VISUAL_SCALE_PCT = 100;
export const VISUAL_SCALE_STEP_PCT = 10;

export const VISUAL_SCALE_PRESETS = [
  { id: 'sm', label: '小', pct: 70 },
  { id: 'md', label: '中', pct: 100 },
  { id: 'lg', label: '大', pct: 135 },
] as const;

export function clampFontSizePx(requested: number, fallback: number): number {
  if (!Number.isFinite(requested)) return fallback;
  return Math.min(MAX_TUTOR_FONT_SIZE, Math.max(MIN_TUTOR_FONT_SIZE, Math.round(requested)));
}

export function clampVisualScalePct(
  requested: number,
  fallback = DEFAULT_VISUAL_SCALE_PCT,
): number {
  if (!Number.isFinite(requested)) return fallback;
  return Math.min(MAX_VISUAL_SCALE_PCT, Math.max(MIN_VISUAL_SCALE_PCT, Math.round(requested)));
}

export function computePlotDimensions(
  scalePct: number,
  isMultiColumn: boolean,
): { cardMaxWidthPx: number; stageMaxWidthPx: number } {
  const scale = clampVisualScalePct(scalePct) / 100;
  const baseStageW = isMultiColumn ? 920 : 560;
  const minCardW = isMultiColumn ? 520 : 440;
  const stageMaxWidthPx = Math.round(baseStageW * scale);
  const cardMaxWidthPx = Math.max(minCardW, stageMaxWidthPx + 48);
  return { cardMaxWidthPx, stageMaxWidthPx };
}

export function computeDiagramDimensions(scalePct: number): {
  cardMaxWidthPx: number;
  stageMaxWidthPx: number;
  maxHeightPx: number;
} {
  const scale = clampVisualScalePct(scalePct) / 100;
  const stageMaxWidthPx = Math.round(620 * scale);
  const cardMaxWidthPx = Math.max(440, stageMaxWidthPx + 48);
  const maxHeightPx = Math.round(420 * scale);
  return { cardMaxWidthPx, stageMaxWidthPx, maxHeightPx };
}

export function computeAnnotatedImageMaxHeight(scalePct: number): number {
  const scale = clampVisualScalePct(scalePct) / 100;
  return Math.round(360 * scale);
}

/**
 * Clamps a requested AI Tutor blackboard body height (in px) so it can expand
 * generously on tall screens while keeping the conversation timeline and composer usable.
 */
export function clampBlackboardHeight(
  requestedHeight: number,
  workspaceHeight?: number,
): number {
  const safeRequested = Number.isFinite(requestedHeight)
    ? Math.round(requestedHeight)
    : DEFAULT_BLACKBOARD_HEIGHT;
  const maxAllowed =
    typeof workspaceHeight === 'number' && Number.isFinite(workspaceHeight) && workspaceHeight > 380
      ? Math.max(260, Math.round(workspaceHeight * 0.72))
      : MAX_BLACKBOARD_HEIGHT_FALLBACK;
  return Math.min(maxAllowed, Math.max(MIN_BLACKBOARD_HEIGHT, safeRequested));
}

export interface BlackboardUpdateInput {
  mode?: 'replace' | 'append' | 'clear';
  title?: string;
  content?: string;
}

function toSnapshot(board: Pick<AgentBlackboard, 'title' | 'content' | 'updatedAt' | 'version'>): AgentBlackboardSnapshot {
  return {
    title: board.title,
    content: board.content,
    updatedAt: board.updatedAt,
    version: board.version,
  };
}

/**
 * Normalizes any AgentBlackboard (including legacy records without `history`)
 * into a chronological snapshot list plus a valid `activeIndex`.
 */
export function getBlackboardHistory(blackboard: AgentBlackboard): {
  snapshots: AgentBlackboardSnapshot[];
  activeIndex: number;
} {
  const snapshots =
    Array.isArray(blackboard.history) && blackboard.history.length > 0
      ? blackboard.history.filter((s) => Boolean(s && typeof s.content === 'string'))
      : [toSnapshot(blackboard)];

  const safeSnapshots = snapshots.length > 0 ? snapshots : [toSnapshot(blackboard)];
  const rawIdx =
    typeof blackboard.activeIndex === 'number' && Number.isFinite(blackboard.activeIndex)
      ? Math.floor(blackboard.activeIndex)
      : safeSnapshots.length - 1;
  const activeIndex = Math.max(0, Math.min(safeSnapshots.length - 1, rawIdx));
  return { snapshots: safeSnapshots, activeIndex };
}

/**
 * Non-destructively switches the displayed blackboard version to `targetIndex`,
 * syncing top-level title/content/version/updatedAt to that snapshot.
 */
export function switchBlackboardVersion(
  blackboard: AgentBlackboard,
  targetIndex: number,
): AgentBlackboard {
  const { snapshots } = getBlackboardHistory(blackboard);
  const clampedIdx = Math.max(0, Math.min(snapshots.length - 1, Math.floor(targetIndex)));
  const snap = snapshots[clampedIdx];
  return {
    ...blackboard,
    title: snap.title,
    content: snap.content,
    updatedAt: snap.updatedAt,
    version: snap.version,
    history: snapshots,
    activeIndex: clampedIdx,
    collapsed: false,
  };
}

/**
 * Steps to the previous (-1) or next (+1) blackboard version.
 */
export function stepBlackboardVersion(
  blackboard: AgentBlackboard,
  delta: -1 | 1,
): AgentBlackboard {
  const { activeIndex } = getBlackboardHistory(blackboard);
  return switchBlackboardVersion(blackboard, activeIndex + delta);
}

/**
 * Pure reducer for updating the AI Tutor's persistent collapsible blackboard.
 * Supports `replace` (rewrite board), `append` (add new conclusions without duplicate blocks),
 * and `clear` (wipe board to null). Every new revision is appended to `history` so the
 * student can freely switch back to previous versions.
 */
export function applyBlackboardUpdate(
  existing: AgentBlackboard | null | undefined,
  input: BlackboardUpdateInput,
  now = Date.now(),
): AgentBlackboard | null {
  const mode = input.mode ?? 'replace';

  if (mode === 'clear') {
    return null;
  }

  const incomingContent = (input.content ?? '').trim();
  const existingHistory = existing?.content?.trim()
    ? getBlackboardHistory(existing).snapshots
    : [];
  const latestExisting =
    existingHistory.length > 0 ? existingHistory[existingHistory.length - 1] : null;
  const nextVersion =
    (existingHistory.reduce((max, s) => Math.max(max, s.version), existing?.version ?? 0) || 0) + 1;

  const resolvedTitle =
    input.title?.trim() ||
    latestExisting?.title?.trim() ||
    existing?.title?.trim() ||
    '关键结论与公式黑板';

  let nextContent = '';

  if (mode === 'append' && latestExisting?.content?.trim()) {
    const normalizedExisting = latestExisting.content.trim();
    if (!incomingContent) {
      nextContent = normalizedExisting;
    } else {
      // Avoid appending an exact duplicate block already present on the latest board
      nextContent = normalizedExisting.includes(incomingContent)
        ? normalizedExisting
        : `${normalizedExisting}\n\n${incomingContent}`;
    }
  } else {
    if (!incomingContent && !latestExisting?.content?.trim()) {
      return null;
    }
    nextContent = incomingContent || latestExisting?.content || '';
  }

  const nextSnapshot: AgentBlackboardSnapshot = {
    title: resolvedTitle,
    content: nextContent,
    updatedAt: now,
    version: nextVersion,
  };

  // If the new snapshot is content-and-title identical to the latest snapshot, keep history tidy
  const isNoopDuplicate =
    latestExisting !== null &&
    latestExisting.title === nextSnapshot.title &&
    latestExisting.content.trim() === nextSnapshot.content.trim();

  const mergedHistory = isNoopDuplicate
    ? [...existingHistory.slice(0, -1), { ...nextSnapshot, version: latestExisting.version }]
    : [...existingHistory, nextSnapshot].slice(-MAX_BLACKBOARD_HISTORY);

  const activeSnap = mergedHistory[mergedHistory.length - 1];

  return {
    title: activeSnap.title,
    content: activeSnap.content,
    updatedAt: activeSnap.updatedAt,
    version: activeSnap.version,
    collapsed: false,
    history: mergedHistory,
    activeIndex: mergedHistory.length - 1,
  };
}

/**
 * Serializes the current blackboard contents into a system-prompt reference block
 * so the AI Tutor reuses existing conclusions without repeating them every turn.
 */
export function serializeBlackboardForPrompt(blackboard: AgentBlackboard): string {
  const { snapshots, activeIndex } = getBlackboardHistory(blackboard);
  const versionNote =
    snapshots.length > 1 && activeIndex < snapshots.length - 1
      ? `（注：学生当前正切回查看历史板书 v${blackboard.version}，共 ${snapshots.length} 版）`
      : '';
  return [
    `【当前 AI 导师黑板 · v${blackboard.version}：${blackboard.title}】${versionNote}`,
    blackboard.content.trim(),
    '（以上内容已固定展示在学生对话上方的「AI 导师黑板」中，学生随时可见。后续逐题或分步讲解时请直接引用黑板结论，不要每次重复输出一遍；仅当需要补充新结论、修正数值或换题时再调用 update_blackboard 更新。）',
  ].join('\n');
}
