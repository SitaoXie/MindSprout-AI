export interface EditableChatMessageLike {
  id: string;
  role: 'user' | 'assistant' | string;
}

/**
 * Find the index of the most recent user message that is still editable
 * (at or after `minIndex`, e.g. `summarizedThroughIndex` for compacted sessions).
 */
export function findLastEditableUserMessageIndex<T extends EditableChatMessageLike>(
  messages: readonly T[],
  minIndex = 0,
): number {
  const safeMin = Math.max(0, Math.min(minIndex, messages.length));
  for (let i = messages.length - 1; i >= safeMin; i -= 1) {
    if (messages[i]?.role === 'user') {
      return i;
    }
  }
  return -1;
}

export interface RewindResult<T extends EditableChatMessageLike> {
  found: boolean;
  targetMessage: T | null;
  targetIndex: number;
  truncatedMessages: T[];
  removedCount: number;
}

/**
 * Rewind a conversation to right before a specific user message so editing and resending
 * cleanly replaces that user turn and any aborted/stale assistant reply that followed it.
 */
export function rewindMessagesBeforeUserTurn<T extends EditableChatMessageLike>(
  messages: readonly T[],
  userMessageId: string,
  minIndex = 0,
): RewindResult<T> {
  const safeMin = Math.max(0, Math.min(minIndex, messages.length));
  const idx = messages.findIndex(
    (m, i) => i >= safeMin && m.id === userMessageId && m.role === 'user',
  );
  if (idx === -1) {
    return {
      found: false,
      targetMessage: null,
      targetIndex: -1,
      truncatedMessages: [...messages],
      removedCount: 0,
    };
  }
  return {
    found: true,
    targetMessage: messages[idx],
    targetIndex: idx,
    truncatedMessages: messages.slice(0, idx),
    removedCount: messages.length - idx,
  };
}
