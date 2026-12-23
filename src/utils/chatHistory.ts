import type { AIChatSession, AIMessage, Chapter } from '../types/learning';

export interface ChatUnitMeta {
  chapterId: string;
  chapterCode: string;
  unitId: string;
  unitTitle: string;
}

export interface ChapterChatGroup {
  chapterId: string;
  chapterCode: string;
  chapterTitle: string;
  sessions: AIChatSession[];
  totalMessages: number;
}

export const DEFAULT_CHAT_UNIT_META: ChatUnitMeta = {
  chapterId: 'global',
  chapterCode: '通用',
  unitId: 'general',
  unitTitle: '全局课程问答',
};

export const MAX_STORED_SESSIONS = 80;
export const MAX_MESSAGES_PER_SESSION = 60;

/**
 * Derive a compact, readable Chinese/English session title from a message string.
 */
export function deriveSessionTitle(text: string, fallback = '新对话'): string {
  const cleaned = text
    .replace(/\$\$[\s\S]*?\$\$/g, ' [公式] ')
    .replace(/[`#>*_\n\r]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (!cleaned) return fallback;
  return cleaned.length > 26 ? `${cleaned.slice(0, 26)}…` : cleaned;
}

export function createChatSession(
  meta: ChatUnitMeta,
  options?: { id?: string; title?: string; messages?: AIMessage[]; now?: number },
): AIChatSession {
  const now = options?.now ?? Date.now();
  const messages = options?.messages ?? [];
  const firstUserMsg = messages.find((m) => m.role === 'user');
  const title = options?.title ?? (firstUserMsg ? deriveSessionTitle(firstUserMsg.content) : '新对话');

  return {
    id: options?.id ?? `chat-${now}-${Math.random().toString(36).slice(2, 7)}`,
    chapterId: meta.chapterId || DEFAULT_CHAT_UNIT_META.chapterId,
    chapterCode: meta.chapterCode || DEFAULT_CHAT_UNIT_META.chapterCode,
    unitId: meta.unitId || DEFAULT_CHAT_UNIT_META.unitId,
    unitTitle: meta.unitTitle || DEFAULT_CHAT_UNIT_META.unitTitle,
    title,
    messages,
    createdAt: now,
    updatedAt: now,
  };
}

/**
 * Upsert a chat session by ID, refresh its title from the first user message if needed,
 * and keep sessions ordered by most recently updated first.
 */
export function upsertChatSession(
  sessions: AIChatSession[],
  nextSession: AIChatSession,
): AIChatSession[] {
  const firstUser = nextSession.messages.find((m) => m.role === 'user');
  const resolvedTitle =
    nextSession.title === '新对话' && firstUser
      ? deriveSessionTitle(firstUser.content)
      : nextSession.title;

  const normalized: AIChatSession = {
    ...nextSession,
    title: resolvedTitle,
  };

  const filtered = sessions.filter((s) => s.id !== normalized.id);
  return [normalized, ...filtered].sort((a, b) => b.updatedAt - a.updatedAt);
}

/**
 * Update messages inside a specific session (creating it from fallbackMeta if missing).
 */
export function updateSessionMessages(
  sessions: AIChatSession[],
  sessionId: string,
  fallbackMeta: ChatUnitMeta,
  updater: (prevMessages: AIMessage[]) => AIMessage[],
  now = Date.now(),
): AIChatSession[] {
  const existing = sessions.find((s) => s.id === sessionId);
  const base = existing ?? createChatSession(fallbackMeta, { id: sessionId, now });
  const nextMessages = updater(base.messages);

  const prevFirstUser = base.messages.find((m) => m.role === 'user');
  const firstUser = nextMessages.find((m) => m.role === 'user');
  const firstUserReplaced =
    Boolean(firstUser) &&
    Boolean(prevFirstUser) &&
    (prevFirstUser!.id !== firstUser!.id || prevFirstUser!.content !== firstUser!.content) &&
    base.title === deriveSessionTitle(prevFirstUser!.content);
  const nextTitle =
    (base.title === '新对话' || !base.title || firstUserReplaced) && firstUser
      ? deriveSessionTitle(firstUser.content)
      : base.title;

  const updated: AIChatSession = {
    ...base,
    title: nextTitle,
    messages: nextMessages,
    updatedAt: now,
  };

  return upsertChatSession(sessions, updated);
}

export function deleteChatSession(sessions: AIChatSession[], sessionId: string): AIChatSession[] {
  return sessions.filter((s) => s.id !== sessionId);
}

export function clearChapterSessions(sessions: AIChatSession[], chapterId: string): AIChatSession[] {
  return sessions.filter((s) => s.chapterId !== chapterId);
}

/**
 * Find the most recently updated session matching a unitId (or chapterId if unitId omitted).
 */
export function getLatestSessionForUnit(
  sessions: AIChatSession[],
  chapterId: string,
  unitId?: string,
): AIChatSession | undefined {
  const sorted = [...sessions].sort((a, b) => b.updatedAt - a.updatedAt);
  if (unitId) {
    const exact = sorted.find((s) => s.unitId === unitId);
    if (exact) return exact;
  }
  return sorted.find((s) => s.chapterId === chapterId);
}

/**
 * Group locally saved sessions by course chapter/unit (U01..U08 + custom/global),
 * ordered cleanly by curriculum order while preserving most-recent ordering inside each group.
 */
export function groupSessionsByChapter(
  sessions: AIChatSession[],
  chapters: Pick<Chapter, 'id' | 'code' | 'title' | 'order'>[],
): ChapterChatGroup[] {
  const nonEmpty = sessions.filter((s) => s.messages.length > 0);
  if (nonEmpty.length === 0) return [];

  const chapterMap = new Map(chapters.map((c) => [c.id, c]));
  const bucket = new Map<string, AIChatSession[]>();

  for (const session of nonEmpty) {
    const key = session.chapterId || 'global';
    const list = bucket.get(key) ?? [];
    list.push(session);
    bucket.set(key, list);
  }

  const groups: (ChapterChatGroup & { sortOrder: number })[] = [];
  for (const [chapterId, list] of bucket.entries()) {
    const sortedList = [...list].sort((a, b) => b.updatedAt - a.updatedAt);
    const chapterMeta = chapterMap.get(chapterId);
    const sample = sortedList[0];
    groups.push({
      chapterId,
      chapterCode: chapterMeta?.code ?? sample.chapterCode ?? '通用',
      chapterTitle: chapterMeta?.title ?? (chapterId === 'global' ? '全局课程问答' : sample.unitTitle),
      sessions: sortedList,
      totalMessages: sortedList.reduce((sum, s) => sum + s.messages.length, 0),
      sortOrder: chapterMeta ? chapterMeta.order : 9999,
    });
  }

  return groups
    .sort((a, b) => {
      if (a.sortOrder !== b.sortOrder) return a.sortOrder - b.sortOrder;
      return (b.sessions[0]?.updatedAt ?? 0) - (a.sessions[0]?.updatedAt ?? 0);
    })
    .map(({ sortOrder: _ignore, ...group }) => group);
}

/**
 * Prepare chat sessions for safe localStorage serialization:
 * - Drops empty sessions and clears transient `isStreaming` flags
 * - Bounds total session count and messages per session
 * - Optionally strips base64 image payloads from older sessions (or all) to prevent QuotaExceededError
 */
export function sanitizeSessionsForStorage(
  sessions: AIChatSession[],
  options?: {
    maxSessions?: number;
    maxMessagesPerSession?: number;
    keepImagesInLatestSessions?: number;
  },
): AIChatSession[] {
  const maxSessions = options?.maxSessions ?? MAX_STORED_SESSIONS;
  const maxMessages = options?.maxMessagesPerSession ?? MAX_MESSAGES_PER_SESSION;
  const keepImagesInLatest = options?.keepImagesInLatestSessions ?? 12;

  return [...sessions]
    .filter((s) => Array.isArray(s.messages) && s.messages.length > 0)
    .sort((a, b) => b.updatedAt - a.updatedAt)
    .slice(0, maxSessions)
    .map((session, idx) => {
      const keepImages = idx < keepImagesInLatest;
      return {
        ...session,
        messages: session.messages.slice(-maxMessages).map((msg) => {
          const { isStreaming: _streaming, ...rest } = msg;
          if (!keepImages && rest.images && rest.images.length > 0) {
            const { images: _imgs, ...withoutImgs } = rest;
            return withoutImgs;
          }
          return rest;
        }),
      };
    });
}

export function formatShortTimestamp(ts: number, now = Date.now()): string {
  const d = new Date(ts);
  const curr = new Date(now);
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  const sameDay =
    d.getFullYear() === curr.getFullYear() &&
    d.getMonth() === curr.getMonth() &&
    d.getDate() === curr.getDate();
  if (sameDay) return `今天 ${hh}:${mm}`;
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${month}-${day} ${hh}:${mm}`;
}
