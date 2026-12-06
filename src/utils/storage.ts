import type {
  AIChatSession,
  AIConfig,
  AppThemeId,
  Chapter,
  LearningState,
  ReviewReminderSettings,
} from '../types/learning';
import { DEFAULT_AI_CONFIG } from './aiClient';
import { sanitizeSessionsForStorage } from './chatHistory';
import {
  DEFAULT_LAYOUT_PREFS,
  type WorkspaceLayoutPrefs,
} from './workspaceLayout';

const STORAGE_KEYS = {
  learningState: 'infosci_learning_state_v1',
  aiConfig: 'infosci_ai_config_v1',
  aiChatHistory: 'infosci_ai_chat_history_v1',
  layoutPrefs: 'infosci_layout_prefs_v1',
  customChapters: 'infosci_custom_chapters_v1',
  theme: 'infosci_theme_v1',
  reminderSettings: 'infosci_reminder_v1',
} as const;

export const DEFAULT_REMINDER_SETTINGS: ReviewReminderSettings = {
  enabled: true,
  browserNotification: false,
  checkIntervalMinutes: 15,
};

export function getTodayKey(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function createInitialLearningState(): LearningState {
  return {
    completedUnitIds: [],
    attempts: {},
    feynmanNotes: {},
    reviewCards: {},
    mistakes: {},
    studyStreakDays: 1,
    lastStudyDate: getTodayKey(),
  };
}

export function loadLearningState(): LearningState {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEYS.learningState);
    if (!raw) return createInitialLearningState();
    const parsed = JSON.parse(raw) as Partial<LearningState>;
    const base = createInitialLearningState();
    return {
      ...base,
      ...parsed,
      completedUnitIds: Array.isArray(parsed.completedUnitIds) ? parsed.completedUnitIds : [],
      attempts: parsed.attempts ?? {},
      feynmanNotes: parsed.feynmanNotes ?? {},
      reviewCards: parsed.reviewCards ?? {},
      mistakes: parsed.mistakes ?? {},
    };
  } catch {
    return createInitialLearningState();
  }
}

export function saveLearningState(state: LearningState): void {
  try {
    const today = getTodayKey();
    let streak = state.studyStreakDays || 1;
    if (state.lastStudyDate && state.lastStudyDate !== today) {
      const prev = new Date(state.lastStudyDate).getTime();
      const curr = new Date(today).getTime();
      const diffDays = Math.round((curr - prev) / (24 * 60 * 60 * 1000));
      streak = diffDays === 1 ? streak + 1 : diffDays > 1 ? 1 : streak;
    }
    const payload: LearningState = {
      ...state,
      studyStreakDays: streak,
      lastStudyDate: today,
    };
    window.localStorage.setItem(STORAGE_KEYS.learningState, JSON.stringify(payload));
  } catch {
    // Ignore storage quota errors
  }
}

export function loadAIConfig(): AIConfig {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEYS.aiConfig);
    if (!raw) return { ...DEFAULT_AI_CONFIG };
    const parsed = JSON.parse(raw) as Partial<AIConfig>;
    return {
      ...DEFAULT_AI_CONFIG,
      ...parsed,
      thinkingEffort: parsed.thinkingEffort ?? DEFAULT_AI_CONFIG.thinkingEffort,
      connectionMode: parsed.connectionMode ?? DEFAULT_AI_CONFIG.connectionMode,
    };
  } catch {
    return { ...DEFAULT_AI_CONFIG };
  }
}

export function saveAIConfig(config: AIConfig): void {
  try {
    window.localStorage.setItem(STORAGE_KEYS.aiConfig, JSON.stringify(config));
  } catch {
    // Ignore
  }
}

export function loadCustomChapters(): Chapter[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEYS.customChapters);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as Chapter[]) : [];
  } catch {
    return [];
  }
}

export function saveCustomChapters(chapters: Chapter[]): void {
  try {
    window.localStorage.setItem(STORAGE_KEYS.customChapters, JSON.stringify(chapters));
  } catch {
    // Ignore
  }
}

export function loadTheme(): AppThemeId {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEYS.theme);
    if (raw === 'academic' || raw === 'dark' || raw === 'paper' || raw === 'stealth') {
      return raw;
    }
    return 'academic';
  } catch {
    return 'academic';
  }
}

export function saveTheme(theme: AppThemeId): void {
  try {
    window.localStorage.setItem(STORAGE_KEYS.theme, theme);
  } catch {
    // Ignore
  }
}

export function loadReminderSettings(): ReviewReminderSettings {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEYS.reminderSettings);
    if (!raw) return { ...DEFAULT_REMINDER_SETTINGS };
    const parsed = JSON.parse(raw) as Partial<ReviewReminderSettings>;
    return {
      ...DEFAULT_REMINDER_SETTINGS,
      ...parsed,
    };
  } catch {
    return { ...DEFAULT_REMINDER_SETTINGS };
  }
}

export function saveReminderSettings(settings: ReviewReminderSettings): void {
  try {
    window.localStorage.setItem(STORAGE_KEYS.reminderSettings, JSON.stringify(settings));
  } catch {
    // Ignore
  }
}

export function loadAIChatSessions(): AIChatSession[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEYS.aiChatHistory);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return (parsed as AIChatSession[])
      .filter((item) => item && typeof item.id === 'string' && Array.isArray(item.messages))
      .map((item) => ({
        ...item,
        chapterId: item.chapterId || 'global',
        chapterCode: item.chapterCode || '通用',
        unitId: item.unitId || 'general',
        unitTitle: item.unitTitle || '全局课程问答',
        title: item.title || '新对话',
        messages: item.messages.map((m) => ({ ...m, isStreaming: false })),
      }))
      .sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
  } catch {
    return [];
  }
}

export function saveAIChatSessions(sessions: AIChatSession[]): void {
  const attempts = [
    sanitizeSessionsForStorage(sessions, { keepImagesInLatestSessions: 12 }),
    sanitizeSessionsForStorage(sessions, { keepImagesInLatestSessions: 3 }),
    sanitizeSessionsForStorage(sessions, { keepImagesInLatestSessions: 0 }),
    sanitizeSessionsForStorage(sessions, {
      maxSessions: 30,
      maxMessagesPerSession: 30,
      keepImagesInLatestSessions: 0,
    }),
  ];

  for (const candidate of attempts) {
    try {
      window.localStorage.setItem(STORAGE_KEYS.aiChatHistory, JSON.stringify(candidate));
      return;
    } catch {
      // Retry with leaner payload if localStorage quota is exceeded (e.g., many pasted images)
    }
  }
}

export function loadLayoutPrefs(): WorkspaceLayoutPrefs {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEYS.layoutPrefs);
    if (!raw) return { ...DEFAULT_LAYOUT_PREFS };
    const parsed = JSON.parse(raw) as Partial<WorkspaceLayoutPrefs>;
    return {
      aiSidebarWidth:
        typeof parsed.aiSidebarWidth === 'number' && Number.isFinite(parsed.aiSidebarWidth)
          ? parsed.aiSidebarWidth
          : DEFAULT_LAYOUT_PREFS.aiSidebarWidth,
      tocUserCollapsed: Boolean(parsed.tocUserCollapsed),
    };
  } catch {
    return { ...DEFAULT_LAYOUT_PREFS };
  }
}

export function saveLayoutPrefs(prefs: WorkspaceLayoutPrefs): void {
  try {
    window.localStorage.setItem(STORAGE_KEYS.layoutPrefs, JSON.stringify(prefs));
  } catch {
    // Ignore storage quota errors
  }
}


