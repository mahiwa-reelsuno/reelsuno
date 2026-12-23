export type DashboardSection =
  | 'connections'
  | 'director'
  | 'ai-voice'
  | 'shayari'
  | 'voice'
  | 'create'
  | 'projects'
  | 'audio'
  | 'downloads'
  | 'favorites'
  | 'settings';

export type EditorStep = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8;

export type TtsModelId = 'gemini-3.8-flash-lite-tts' | 'gemini-3.8-flash-tts';

export type VerifiedGeminiVoice =
  | 'Orus'
  | 'Charon'
  | 'Fenrir'
  | 'Puck'
  | 'Aoede'
  | 'Zephyr'
  | 'Kore'
  | 'Callirrhoe';

export type ShayariTheme =
  | 'Love'
  | 'Sad'
  | 'Emotional'
  | 'Attitude'
  | 'Motivation'
  | 'Life'
  | 'Friendship'
  | 'Romantic'
  | 'Trending';

export type ShayariLineCount = 2 | 4 | 8;

export type VideoResolution = '720p' | '1080p';
export type VideoDuration = 30 | 45 | 60;

export type ReelTemplateId = 'Romantic' | 'Sad' | 'Royal' | 'Cinematic';

export type SlideEffect = 'zoom-in' | 'zoom-out' | 'fade' | 'slow-motion' | 'pan-up';
export type SlideTransition = 'crossfade' | 'slide-up' | 'zoom-dissolve' | 'soft-flash';

export type VoiceGender = 'Male' | 'Female';
export type VoiceStyle =
  | 'Emotional'
  | 'Romantic'
  | 'Sad'
  | 'Motivational'
  | 'Calm'
  | 'SoftStory'
  | 'Attitude'
  | 'WarmFriendly'
  | 'Natural';

export type VoicePresetId =
  // 7 Male AI Voice Studio presets
  | 'male-deep'
  | 'male-romantic'
  | 'male-emotional'
  | 'male-sad'
  | 'male-powerful'
  | 'male-storytelling'
  | 'male-natural'
  // 7 Female AI Voice Studio presets
  | 'female-sweet'
  | 'female-romantic'
  | 'female-emotional'
  | 'female-sad'
  | 'female-soft'
  | 'female-storytelling'
  | 'female-natural'
  // Legacy preset IDs kept for 100% backward compatibility with saved projects
  | 'male-deep-romantic'
  | 'male-soft-calm'
  | 'female-soft-calm';

export interface VoicePresetDefinition {
  id: VoicePresetId;
  label: string;
  labelHindi: string;
  gender: VoiceGender;
  geminiVoice: VerifiedGeminiVoice;
  defaultStyle: VoiceStyle;
  description: string;
  sampleLine: string;
  isLegacy?: boolean;
}

export interface DesignedVoicePersona {
  id: string;
  name: string;
  gender: VoiceGender;
  baseGeminiVoice: VerifiedGeminiVoice;
  styleDescription: string;
  defaultStyle: VoiceStyle;
  createdAt: string;
}

export interface VideoSceneMarker {
  startSec: number;
  endSec: number;
  label: string;
  description: string;
}

export interface VideoAnalysisResult {
  summary: string;
  contentType:
    | 'romantic'
    | 'sad'
    | 'funny'
    | 'educational'
    | 'product-review'
    | 'storytelling'
    | 'lifestyle'
    | 'other';
  visualMood: string;
  subjectsAndActions: string;
  scenes: VideoSceneMarker[];
  recommendedVoiceGender: VoiceGender;
  recommendedStyle: VoiceStyle;
  safetyNote: string;
  durationSec: number;
  width: number;
  height: number;
  fps: number;
  hasAudio: boolean;
  audioCodec?: string;
  videoCodec?: string;
  fileSizeBytes: number;
}

export interface NarrationProjectItem {
  id: string;
  mode: 'text' | 'video';
  title: string;
  scriptText: string;
  language: 'hindi' | 'hinglish' | 'english';
  voiceId: VoicePresetId | 'custom-design';
  voiceLabel: string;
  customVoicePrompt?: string;
  baseGeminiVoice?: VerifiedGeminiVoice;
  gender: VoiceGender;
  style: VoiceStyle;
  ttsModel: TtsModelId;
  speed: number;
  pitch: number;
  videoFilename?: string;
  videoDurationSec?: number;
  analysisSummary?: string;
  removeOriginalAudio: boolean;
  voiceVolume: number;
  musicEnabled: boolean;
  musicVolume: number;
  musicTrackId?: string;
  voiceStartSec: number;
  fadeInSec: number;
  fadeOutSec: number;
  createdAt: string;
  updatedAt: string;
}

export type MusicCategory = 'Romantic' | 'Sad' | 'Emotional' | 'Motivational' | 'Piano' | 'Lo-fi';

export type HindiSubtitleFont =
  | 'Tiro Devanagari Hindi'
  | 'Noto Sans Devanagari'
  | 'Kalam'
  | 'Hind'
  | 'Rozha One'
  | 'Plus Jakarta Sans';

export interface ReelSlide {
  id: string;
  name: string;
  imageUrl: string;
  duration: number;
  zoom: number;
  panX: number;
  panY: number;
  fitMode: 'cover' | 'contain';
  effect: SlideEffect;
  transition: SlideTransition;
  attribution?: string;
}

export interface SubtitleCue {
  id: string;
  text: string;
  startTime: number;
  endTime: number;
  highlightWords: string;
}

export interface SubtitleStyleConfig {
  fontFamily: HindiSubtitleFont;
  fontSize: number;
  textColor: string;
  highlightColor: string;
  verticalPosition: number;
  shadowIntensity: number;
  backdropOpacity: number;
  showSafeZoneGuide: boolean;
}

export interface VoiceoverTrack {
  source: 'none' | 'ai_tts' | 'uploaded' | 'recorded';
  label: string;
  audioDataUrl: string;
  durationSec: number;
  voiceId?: VoicePresetId;
  voiceUsed?: string;
  gender: VoiceGender;
  style: VoiceStyle;
  speed: number;
  pitch?: number;
  volume: number;
}

export interface BackgroundMusicSelection {
  source: 'library' | 'uploaded' | 'none';
  trackId: string;
  title: string;
  category: MusicCategory;
  uploadedDataUrl?: string;
  volume: number;
  autoDuckWhenVoicePlays: boolean;
}

export interface ReelProject {
  id: string;
  isDemo?: boolean;
  updatedAt: string;
  createdAt: string;
  theme: ShayariTheme;
  title: string;
  shayariText: string;
  caption: string;
  hashtags: string[];
  keywords: string[];
  slides: ReelSlide[];
  resolution: VideoResolution;
  duration: VideoDuration;
  reelTemplate?: ReelTemplateId;
  showBranding?: boolean;
  globalEffect: SlideEffect;
  globalTransition: SlideTransition;
  voiceover: VoiceoverTrack;
  music: BackgroundMusicSelection;
  subtitles: SubtitleCue[];
  subtitleStyle: SubtitleStyleConfig;
}

export interface RenderedDownloadItem {
  id: string;
  projectId: string;
  projectTitle: string;
  createdAt: string;
  resolution: VideoResolution;
  width: number;
  height: number;
  durationSec: number;
  fileSizeBytes: number;
  encoderUsed: 'webcodecs-h264-aac' | 'ffmpeg-wasm-mp4';
  mp4Blob: Blob;
}

export interface SavedAudioItem {
  id: string;
  title: string;
  shayariText: string;
  voiceId: VoicePresetId | 'uploaded' | 'recorded' | 'custom-design';
  voiceLabel: string;
  gender: VoiceGender;
  style: VoiceStyle;
  speed: number;
  pitch: number;
  durationSec: number;
  mimeType: string;
  audioDataUrl: string;
  createdAt: string;
  projectId?: string;
}

export interface FavoriteShayariItem {
  id: string;
  title: string;
  theme: ShayariTheme;
  script: 'hindi' | 'hinglish' | 'both';
  lineCount: number;
  shayariText: string;
  caption: string;
  hashtags: string[];
  createdAt: string;
}

export interface LibraryMusicTrack {
  id: string;
  title: string;
  titleHindi: string;
  category: MusicCategory;
  bpm: number;
  description: string;
  rootHz: number;
  scaleIntervals: number[];
  chordProgression: number[][];
  timbre: 'piano' | 'bansuri-pad' | 'lofi-keys' | 'warm-strings' | 'cinematic-pulse';
}

export interface ProviderHealthState {
  id: AiProviderId;
  label: string;
  configured: boolean;
  available: boolean;
  tierNote: string;
  statusMessage: string;
  lastSuccessAt?: string;
  lastError?: string;
  quotaLimited?: boolean;
  capabilities: {
    commands: boolean;
    scripts: boolean;
    videoAnalysis: boolean;
    hindiTts: boolean;
    voiceCreationApi: boolean;
    voiceRemixApi: boolean;
  };
}

export type AiProviderId = 'gemini' | 'openai' | 'local';

export type ProviderSelectionMode = 'auto' | 'gemini' | 'openai' | 'local';

export type EmotionProfileId =
  | 'deep-sadness'
  | 'heartbreak'
  | 'romantic'
  | 'soft-romantic'
  | 'emotional-storytelling'
  | 'happiness'
  | 'nostalgia'
  | 'attitude'
  | 'confidence'
  | 'motivation'
  | 'suspense'
  | 'horror'
  | 'devotional'
  | 'calm-meditation'
  | 'sweet-female-narration'
  | 'warm-male-narration'
  | 'cinematic-trailer'
  | 'natural-conversational'
  | 'whispering'
  | 'dramatic-dialogue';

export type PitchDirection = 'lower' | 'steady' | 'slightly-higher' | 'rising-emotional' | 'falling-soft';

export interface EmotionProfile {
  id: string;
  baseId?: EmotionProfileId;
  name: string;
  nameHindi: string;
  description: string;
  intensity: number; // 1-100
  speed: number; // 0.75 - 1.35
  pitchDirection: PitchDirection;
  pauseTiming: number; // 1-100 (higher = longer poetic pauses)
  vocalEnergy: number; // 1-100
  warmth: number; // 1-100
  clarity: number; // 1-100
  deliveryInstructions: string;
  mappedVoiceStyle: VoiceStyle;
  isCustom?: boolean;
  updatedAt?: string;
}

export interface VoiceCharacteristics {
  sweetness: number; // 0-100
  warmth: number; // 0-100
  depth: number; // 0-100
  naturalness: number; // 0-100
  clarity: number; // 0-100
  softness: number; // 0-100
  expressiveness: number; // 0-100
  regionalPronunciation: 'standard-hindi' | 'lucknow-urdu' | 'hinglish-urban' | 'soft-north-indian' | 'english-indian';
  emotionalActing: number; // 0-100
}

export interface ExtendedVoicePersona extends DesignedVoicePersona {
  provider: AiProviderId;
  creationMode: 'reusable_profile' | 'provider_voice_id';
  remoteVoiceId?: string;
  characteristics: VoiceCharacteristics;
  recommendedEmotionId?: EmotionProfileId;
  isFavorite?: boolean;
  sourceCommand?: string;
}

export type VoiceFeedbackTag =
  | 'excellent'
  | 'too-robotic'
  | 'too-fast'
  | 'too-slow'
  | 'not-emotional-enough'
  | 'too-dramatic'
  | 'pronunciation-incorrect'
  | 'voice-not-sweet-enough'
  | 'voice-too-harsh'
  | 'better-than-previous';

export interface VoiceFeedbackEntry {
  id: string;
  tag: VoiceFeedbackTag;
  note?: string;
  providerUsed?: AiProviderId;
  voiceId?: string;
  emotionId?: string;
  contextLabel?: string;
  createdAt: string;
}

export interface PronunciationEntry {
  id: string;
  term: string;
  spokenAs: string;
  note?: string;
  enabled: boolean;
  createdAt: string;
}

export interface VocabularyEntry {
  id: string;
  word: string;
  meaningOrHint: string;
  category: 'shayari' | 'slang' | 'brand' | 'name' | 'hindi' | 'hinglish';
  createdAt: string;
}

export interface ApprovedTranscriptEntry {
  id: string;
  sourceLabel: string;
  text: string;
  approvedAt: string;
}

export interface SceneEmotionRule {
  id: string;
  sceneKeyword: string;
  emotionId: EmotionProfileId;
  preferredGender?: VoiceGender;
  createdAt: string;
}

export interface ProviderPerformanceRecord {
  provider: AiProviderId;
  successCount: number;
  failureCount: number;
  quotaHitCount: number;
  lastUsedAt?: string;
  lastSuccessAt?: string;
  lastError?: string;
}

export interface LearningMemoryState {
  id: 'default';
  learningEnabled: boolean;
  preferredGender?: VoiceGender;
  preferredVoiceId?: VoicePresetId;
  preferredEmotionId?: EmotionProfileId;
  preferredSpeedOffset: number; // e.g., -0.05 or +0.05
  preferredStyleHints: string[];
  favoriteVoiceIds: string[];
  lastUsedVoiceId?: VoicePresetId;
  lastUsedGender?: VoiceGender;
  lastUsedEmotionId?: EmotionProfileId;
  pronunciationDictionary: PronunciationEntry[];
  vocabulary: VocabularyEntry[];
  sceneEmotionRules: SceneEmotionRule[];
  approvedTranscripts: ApprovedTranscriptEntry[];
  feedbackLog: VoiceFeedbackEntry[];
  providerStats: Record<AiProviderId, ProviderPerformanceRecord>;
  updatedAt: string;
}

export interface SceneNarrationItem {
  id: string;
  startSec: number;
  endSec: number;
  sceneLabel: string;
  visualContext: string;
  narrationText: string;
  emotionId: EmotionProfileId;
  intensity: number; // 1-100
  deliveryInstruction: string;
  approved: boolean;
  audioDataUrl?: string;
  audioDurationSec?: number;
  voiceUsed?: string;
}

export interface DirectorAction {
  type:
    | 'set_voice_gender'
    | 'select_voice'
    | 'set_emotion'
    | 'adjust_voice_trait'
    | 'set_speed'
    | 'set_pitch'
    | 'toggle_remove_original_audio'
    | 'set_music_below_voice'
    | 'save_favorite_voice'
    | 'reuse_last_voice'
    | 'apply_reel_template'
    | 'set_reel_duration'
    | 'set_music_category'
    | 'update_shayari_text'
    | 'trigger_video_analysis'
    | 'trigger_scene_narration'
    | 'read_local_tts'
    | 'navigate_section';
  label: string;
  params: Record<string, string | number | boolean>;
}

export interface DirectorActionLog {
  id: string;
  actionType: DirectorAction['type'];
  description: string;
  applied: boolean;
  beforeValue?: string;
  afterValue?: string;
  timestamp: string;
}

export interface DirectorChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  providerUsed?: AiProviderId;
  modelUsed?: string;
  fallbackReason?: string;
  quotaWarning?: string;
  actionsApplied?: DirectorActionLog[];
  createdAt: string;
}

export interface VoiceComparisonSlot {
  label: string;
  voiceId: VoicePresetId | 'custom-design';
  voiceLabel: string;
  emotionId: string;
  styleNote: string;
  providerUsed?: AiProviderId | string;
  audioDataUrl: string;
  durationSec: number;
  createdAt: string;
}

export interface FavoriteVoiceEntry {
  id: string;
  name: string;
  voiceId: VoicePresetId | 'custom-design';
  baseGeminiVoice: VerifiedGeminiVoice;
  gender: VoiceGender;
  style: VoiceStyle;
  emotionId?: string;
  speed: number;
  pitch: number;
  customPrompt?: string;
  characteristics?: VoiceCharacteristics;
  createdAt: string;
}

export interface ServerCapabilityStatus {
  geminiConfigured: boolean;
  ttsConfigured: boolean;
  openaiConfigured?: boolean;
  openaiModel?: string;
  geminiVoicesApiAvailable?: boolean;
  voiceRemixAvailable?: boolean;
  mp3EncoderAvailable?: boolean;
  ffmpegVideoAvailable?: boolean;
  ffprobeAvailable?: boolean;
  maxVideoUploadMb?: number;
  ttsModels?: TtsModelId[];
  providers?: ProviderHealthState[];
  imageSearchConfigured: boolean;
  chatgptEndpointReady: boolean;
  chatgptSecretConfigured: boolean;
  pendingChatGptCount: number;
}

export interface StudioPreferences {
  defaultResolution: VideoResolution;
  defaultDuration: VideoDuration;
  lowEndOptimization: boolean;
  showHindiTips: boolean;
}

export type ReadinessStatusLabel =
  | 'Connected'
  | 'Not Connected'
  | 'Permission Required'
  | 'Quota Limit'
  | 'Service Unavailable';

export interface UserProfileRecord {
  uid: string;
  email: string;
  displayName: string;
  authProvider: 'google' | 'password';
  setupCompleted: boolean;
  setupCompletedAt?: string;
  dailyVoiceCharTarget: number;
  createdAt: string;
  lastLoginAt: string;
  updatedAt: string;
}

export interface ProviderConnectionStatus {
  provider: 'gemini' | 'openai';
  connected: boolean;
  source: 'user_vault' | 'server_env' | 'none';
  status: ReadinessStatusLabel;
  maskedKeyHint?: string;
  verifiedAt?: string;
  lastCheckedAt?: string;
  models: string[];
  quotaNote: string;
  errorMessage?: string;
  errorMessageHindi?: string;
}

export interface ConnectionCenterStatusResponse {
  uid: string;
  email?: string;
  persistenceWarning?: string;
  gemini: ProviderConnectionStatus;
  openai: ProviderConnectionStatus;
  serverFeatures: {
    voiceGenerationAvailable: boolean;
    videoProcessingAvailable: boolean;
    ffmpegVideoAvailable: boolean;
    ffprobeAvailable: boolean;
    mp3EncoderAvailable: boolean;
  };
  readinessSummary: {
    canFinishSetup: boolean;
    headline: string;
    checks: Array<{
      id: string;
      label: string;
      status: ReadinessStatusLabel;
      detail: string;
    }>;
  };
}

export interface UsageCounters {
  geminiTextRequests: number;
  geminiTtsCharacters: number;
  geminiTtsRequests: number;
  gptInputTokens: number;
  gptOutputTokens: number;
  videoAnalysisRequests: number;
  voicePreviews: number;
  finalAudioGenerations: number;
  videoRenders: number;
}

export interface UserUsageDashboardResponse {
  uid: string;
  dailyDate: string;
  monthlyPeriod: string;
  dailyVoiceCharTarget: number;
  targetNote: string;
  daily: UsageCounters;
  monthly: UsageCounters;
  warningLevel: 'none' | 'approaching' | 'reached';
}
