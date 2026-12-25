import type {
  CreativePreferenceEntry,
  CreativePreferencesState,
  HindiSubtitleFont,
  SlideTransition,
  TextAlignment,
  TextAnimationStyle,
  UserFeedbackItem,
  VideoDuration,
} from '../types/reel';
import {
  HINDI_FONT_OPTIONS,
  TEXT_ANIMATION_OPTIONS,
} from './creativeDirector';

const TRANSITION_OPTIONS: SlideTransition[] = [
  'crossfade',
  'slide-up',
  'zoom-dissolve',
  'soft-flash',
];

const ALLOWED_FONTS = new Set(HINDI_FONT_OPTIONS.map((f) => f.id));
const ALLOWED_ANIMATIONS = new Set(TEXT_ANIMATION_OPTIONS.map((a) => a.id));
const ALLOWED_TRANSITIONS = new Set<SlideTransition>(TRANSITION_OPTIONS);
const ALLOWED_DURATIONS = new Set<VideoDuration>([15, 30, 45, 60]);
const ALLOWED_ALIGNS = new Set<TextAlignment>(['center', 'left', 'right']);
const COLOR_HEX_RE = /^#[0-9a-fA-F]{6}$/;

export function validateImportedPreferencesPayload(
  raw: unknown,
  currentPrefs: CreativePreferencesState
): {
  prefs: CreativePreferencesState;
  feedback: UserFeedbackItem[];
  summary: string;
} {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    throw new Error('Invalid JSON structure: expected an object exported by ReelSuno.');
  }
  const obj = raw as Record<string, unknown>;
  const rawPrefs =
    obj.preferences && typeof obj.preferences === 'object' && !Array.isArray(obj.preferences)
      ? (obj.preferences as Record<string, unknown>)
      : null;

  if (!rawPrefs) {
    throw new Error('Missing "preferences" section. Choose a valid ReelSuno preferences JSON file.');
  }

  const forbiddenKeys = ['apiKey', 'api_key', 'geminiApiKey', 'openaiApiKey', 'token', 'password', 'secret'];
  for (const fk of forbiddenKeys) {
    if (fk in obj || fk in rawPrefs) {
      throw new Error(`Rejected JSON file: unexpected secret field "${fk}".`);
    }
  }

  const nextFont =
    typeof rawPrefs.preferredFont === 'string' && ALLOWED_FONTS.has(rawPrefs.preferredFont as HindiSubtitleFont)
      ? (rawPrefs.preferredFont as HindiSubtitleFont)
      : currentPrefs.preferredFont;
  const nextAnimation =
    typeof rawPrefs.preferredAnimation === 'string' &&
    ALLOWED_ANIMATIONS.has(rawPrefs.preferredAnimation as TextAnimationStyle)
      ? (rawPrefs.preferredAnimation as TextAnimationStyle)
      : currentPrefs.preferredAnimation;
  const nextTransition =
    typeof rawPrefs.preferredTransition === 'string' &&
    ALLOWED_TRANSITIONS.has(rawPrefs.preferredTransition as SlideTransition)
      ? (rawPrefs.preferredTransition as SlideTransition)
      : currentPrefs.preferredTransition;
  const nextDuration =
    typeof rawPrefs.preferredDuration === 'number' &&
    ALLOWED_DURATIONS.has(rawPrefs.preferredDuration as VideoDuration)
      ? (rawPrefs.preferredDuration as VideoDuration)
      : currentPrefs.preferredDuration;
  const nextAlign =
    typeof rawPrefs.preferredTextAlign === 'string' &&
    ALLOWED_ALIGNS.has(rawPrefs.preferredTextAlign as TextAlignment)
      ? (rawPrefs.preferredTextAlign as TextAlignment)
      : currentPrefs.preferredTextAlign;

  const clamp = (val: unknown, min: number, max: number, fallback: number): number =>
    typeof val === 'number' && Number.isFinite(val) ? Math.max(min, Math.min(max, val)) : fallback;

  const nextEntries: CreativePreferenceEntry[] = [];
  if (Array.isArray(rawPrefs.savedEntries)) {
    for (const item of rawPrefs.savedEntries.slice(0, 80)) {
      if (!item || typeof item !== 'object') continue;
      const e = item as Record<string, unknown>;
      if (typeof e.label !== 'string' || typeof e.key !== 'string') continue;
      const val = e.value;
      if (typeof val !== 'string' && typeof val !== 'number' && typeof val !== 'boolean') continue;
      nextEntries.push({
        id: typeof e.id === 'string' && e.id ? e.id.slice(0, 80) : `imp-${Date.now()}-${nextEntries.length}`,
        key: e.key.slice(0, 60),
        label: e.label.slice(0, 140),
        value: typeof val === 'string' ? val.slice(0, 120) : val,
        category:
          e.category === 'font' ||
          e.category === 'color' ||
          e.category === 'audio' ||
          e.category === 'animation' ||
          e.category === 'effect' ||
          e.category === 'duration'
            ? e.category
            : 'general',
        ...(typeof e.sourceCommand === 'string' ? { sourceCommand: e.sourceCommand.slice(0, 200) } : {}),
        approvedAt: typeof e.approvedAt === 'string' ? e.approvedAt.slice(0, 64) : new Date().toISOString(),
      });
    }
  }

  const nextFeedback: UserFeedbackItem[] = [];
  if (Array.isArray(obj.feedback)) {
    for (const item of obj.feedback.slice(0, 100)) {
      if (!item || typeof item !== 'object') continue;
      const f = item as Record<string, unknown>;
      const rating = f.rating === 'love' || f.rating === 'adjust' ? f.rating : f.rating === 'good' ? 'good' : null;
      if (!rating) continue;
      nextFeedback.push({
        id: typeof f.id === 'string' && f.id ? f.id.slice(0, 100) : `fb-imp-${Date.now()}-${nextFeedback.length}`,
        ...(typeof f.projectId === 'string' ? { projectId: f.projectId.slice(0, 120) } : {}),
        ...(typeof f.projectTitle === 'string' ? { projectTitle: f.projectTitle.slice(0, 200) } : {}),
        rating,
        note: typeof f.note === 'string' ? f.note.slice(0, 600) : '',
        tags: Array.isArray(f.tags) ? f.tags.slice(0, 20).map((t) => String(t).slice(0, 40)) : [],
        createdAt: typeof f.createdAt === 'string' ? f.createdAt.slice(0, 64) : new Date().toISOString(),
      });
    }
  }

  const prefs: CreativePreferencesState = {
    id: 'default',
    learningEnabled:
      typeof rawPrefs.learningEnabled === 'boolean'
        ? rawPrefs.learningEnabled
        : currentPrefs.learningEnabled,
    preferredFont: nextFont,
    preferredFontSize: Math.round(clamp(rawPrefs.preferredFontSize, 24, 100, currentPrefs.preferredFontSize)),
    preferredTextAlign: nextAlign,
    preferredTextColor:
      typeof rawPrefs.preferredTextColor === 'string' && COLOR_HEX_RE.test(rawPrefs.preferredTextColor)
        ? rawPrefs.preferredTextColor
        : currentPrefs.preferredTextColor,
    preferredHighlightColor:
      typeof rawPrefs.preferredHighlightColor === 'string' && COLOR_HEX_RE.test(rawPrefs.preferredHighlightColor)
        ? rawPrefs.preferredHighlightColor
        : currentPrefs.preferredHighlightColor,
    preferredGlowColor:
      typeof rawPrefs.preferredGlowColor === 'string' && COLOR_HEX_RE.test(rawPrefs.preferredGlowColor)
        ? rawPrefs.preferredGlowColor
        : currentPrefs.preferredGlowColor,
    preferredAnimation: nextAnimation,
    preferredAnimationSpeed: clamp(rawPrefs.preferredAnimationSpeed, 0.5, 2.5, currentPrefs.preferredAnimationSpeed),
    preferredTransition: nextTransition,
    preferredMusicVolume: Math.round(clamp(rawPrefs.preferredMusicVolume, 0, 100, currentPrefs.preferredMusicVolume)),
    preferredVoiceVolume: Math.round(clamp(rawPrefs.preferredVoiceVolume, 0, 150, currentPrefs.preferredVoiceVolume)),
    preferredDuration: nextDuration,
    preferredUseEmojis:
      typeof rawPrefs.preferredUseEmojis === 'boolean'
        ? rawPrefs.preferredUseEmojis
        : currentPrefs.preferredUseEmojis,
    preferredEffectIntensity: Math.round(
      clamp(rawPrefs.preferredEffectIntensity, 0, 100, currentPrefs.preferredEffectIntensity)
    ),
    emotionEffects:
      rawPrefs.emotionEffects && typeof rawPrefs.emotionEffects === 'object' && !Array.isArray(rawPrefs.emotionEffects)
        ? (rawPrefs.emotionEffects as CreativePreferencesState['emotionEffects'])
        : currentPrefs.emotionEffects,
    savedEntries: nextEntries,
    updatedAt: new Date().toISOString(),
  };

  const summary = `Font: ${prefs.preferredFont} (${prefs.preferredFontSize}px), Animation: ${prefs.preferredAnimation}, Music: ${prefs.preferredMusicVolume}%, Rules: ${nextEntries.length}, Feedback: ${nextFeedback.length}, Learning: ${prefs.learningEnabled ? 'Active' : 'Paused'}.`;
  return { prefs, feedback: nextFeedback, summary };
}

export function buildPreferencesExportPayload(
  preferences: CreativePreferencesState,
  feedbackList: UserFeedbackItem[]
): string {
  return JSON.stringify(
    {
      schemaVersion: 1,
      app: 'ReelSuno',
      exportedAt: new Date().toISOString(),
      preferences,
      feedback: feedbackList,
    },
    null,
    2
  );
}
