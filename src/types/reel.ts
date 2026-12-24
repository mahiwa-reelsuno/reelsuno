export type DashboardSection =
  | 'assistant'
  | 'maker'
  | 'kinetic'
  | 'music'
  | 'voice'
  | 'projects'
  | 'learning'
  | 'library'
  | 'account'
  | 'downloads'
  | 'audio'
  | 'favorites';

export type EditorStep = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8;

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

export type ReelEmotion =
  | 'romantic'
  | 'sad'
  | 'heartbreak'
  | 'memories'
  | 'motivational'
  | 'attitude'
  | 'friendship'
  | 'devotional'
  | 'funny'
  | 'patriotic'
  | 'nature'
  | 'suspense'
  | 'custom';

export type KineticMotionType =
  | 'still'
  | 'soft-reveal'
  | 'flowing-drift'
  | 'float'
  | 'fall'
  | 'break'
  | 'fade'
  | 'zoom-in'
  | 'zoom-out'
  | 'slide-up'
  | 'slide-left'
  | 'slide-right'
  | 'sway'
  | 'type-reveal'
  | 'blur-focus'
  | 'vanish'
  | 'beat-pulse';

export type KineticExitType =
  | 'fade'
  | 'float-up'
  | 'sink'
  | 'drift-out'
  | 'blur-out'
  | 'shatter'
  | 'shrink'
  | 'hold';

export type KineticMotionPath =
  | 'linear'
  | 'arc-up'
  | 'arc-down'
  | 'wave'
  | 'spiral-soft';

export type KineticWordImportance = 'anchor' | 'lead' | 'support' | 'whisper';

export interface WordKineticPlan {
  id: string;
  word: string;
  wordIndex: number;
  emotion: ReelEmotion;
  importance: KineticWordImportance;
  roleReason: string;
  motionType: KineticMotionType;
  exitType: KineticExitType;
  motionPath: KineticMotionPath;
  startTime: number;
  endTime: number;
  animDuration: number;
  delay: number;
  pauseAfter: number;
  offsetX: number; // -120 to +120 px at 1080p scale
  offsetY: number; // -120 to +120 px at 1080p scale
  rotationDeg: number; // -25 to +25
  scaleFrom: number; // 0.4 to 1.8
  scaleTo: number; // 0.8 to 1.6
  blurFromPx: number; // 0 to 16
  depthZ: number; // -1 to +1 parallax depth
  opacityPeak: number; // 0.3 to 1
  stillHold: boolean;
  colorOverride?: string;
  fontScale?: number; // 0.8 to 1.35
  beatSynced?: boolean;
}

export interface LineKineticPlan {
  id: string;
  lineIndex: number;
  text: string;
  emotion: ReelEmotion;
  visualSilenceBefore: number;
  visualSilenceAfter: number;
  cameraZoomFrom: number;
  cameraZoomTo: number;
  cameraPanX: number; // -60 to +60 px
  cameraPanY: number; // -60 to +60 px
  sceneTransition: SlideTransition;
  lightingColor: string;
  particleType: ParticleKind;
  effectIntensity: number;
  musicMoodHint: string;
  reason: string;
  startTime: number;
  endTime: number;
  words: WordKineticPlan[];
}

export type TextAnimationStyle =
  | 'word-by-word'
  | 'line-by-line'
  | 'typewriter'
  | 'fade'
  | 'glow'
  | 'neon'
  | '3d-pop'
  | 'cinematic-zoom'
  | 'floating'
  | 'particle-reveal'
  | 'beat-sync';

export type ParticleKind =
  | 'rose-petals'
  | 'hearts'
  | 'rain'
  | 'mist'
  | 'broken-glass'
  | 'embers'
  | 'rays'
  | 'sparks'
  | 'smoke'
  | 'bokeh'
  | 'diya-gold'
  | 'confetti'
  | 'tricolor'
  | 'fireflies'
  | 'fog'
  | 'none';

export type VideoResolution = '720p' | '1080p';
export type VideoDuration = 15 | 30 | 45 | 60;

export type BuiltInTemplateId =
  | 'romantic-rose-garden'
  | 'rainy-memories'
  | 'broken-heart'
  | 'golden-royal'
  | 'dark-attitude'
  | 'cinematic-motivation'
  | 'dreamy-night'
  | 'nature-mountains'
  | 'neon-city'
  | 'minimal-poetry'
  | 'trending-lyrics';

export type ReelTemplateId =
  | 'ai-auto'
  | BuiltInTemplateId
  | 'Romantic'
  | 'Sad'
  | 'Royal'
  | 'Cinematic';

export type SlideEffect = 'zoom-in' | 'zoom-out' | 'fade' | 'slow-motion' | 'pan-up';
export type SlideTransition = 'crossfade' | 'slide-up' | 'zoom-dissolve' | 'soft-flash';

export type MusicCategory = 'Romantic' | 'Sad' | 'Emotional' | 'Motivational' | 'Piano' | 'Lo-fi';

export type HindiSubtitleFont =
  | 'Noto Sans Devanagari'
  | 'Mukta'
  | 'Hind'
  | 'Tiro Devanagari Hindi'
  | 'Kalam'
  | 'Rozha One'
  | 'Plus Jakarta Sans';

export type TextAlignment = 'center' | 'left' | 'right';

export interface ReelSlide {
  id: string;
  name: string;
  imageUrl: string;
  mediaType?: 'image' | 'video' | 'gradient';
  gradientColors?: [string, string, string];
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
  emotion?: ReelEmotion;
  animation?: TextAnimationStyle;
  effectIntensity?: number;
  particleType?: ParticleKind;
  lightingColor?: string;
  textColor?: string;
  fontFamily?: HindiSubtitleFont;
  reason?: string;
  emoji?: string;
}

export interface SubtitleStyleConfig {
  fontFamily: HindiSubtitleFont;
  fontSize: number;
  textColor: string;
  highlightColor: string;
  glowColor?: string;
  textAlign?: TextAlignment;
  animation?: TextAnimationStyle;
  animationSpeed?: number; // 0.5 - 2.0
  verticalPosition: number;
  shadowIntensity: number;
  backdropOpacity: number;
  showSafeZoneGuide: boolean;
  useEmojis?: boolean;
}

export interface VoiceoverTrack {
  source: 'none' | 'uploaded' | 'recorded' | 'ai_tts';
  label: string;
  audioDataUrl: string;
  durationSec: number;
  startOffsetSec?: number;
  gender?: 'Male' | 'Female';
  style?: string;
  speed: number;
  pitch?: number;
  volume: number;
  originalVolume?: number;
  detectedSegments?: SpeechSegment[];
  transcript?: string;
  speakingWpm?: number;
}

export interface BackgroundMusicSelection {
  source: 'library' | 'uploaded' | 'none';
  trackId: string;
  title: string;
  category: MusicCategory;
  uploadedDataUrl?: string;
  volume: number;
  autoDuckWhenVoicePlays: boolean;
  trimStartSec?: number;
  trimEndSec?: number;
  fadeInSec?: number;
  fadeOutSec?: number;
  loop?: boolean;
  detectedBpm?: number;
  beatTimes?: number[];
  moodEstimate?: string;
}

export interface ScenePlanItem {
  id: string;
  lineIndex: number;
  text: string;
  emotion: ReelEmotion;
  confidence: number;
  reason: string;
  backgroundLabel: string;
  gradientColors: [string, string, string];
  fontFamily: HindiSubtitleFont;
  textColor: string;
  highlightColor: string;
  glowColor: string;
  animation: TextAnimationStyle;
  particleType: ParticleKind;
  lighting: string;
  lightingColor: string;
  effectIntensity: number; // 0 - 100
  transition: SlideTransition;
  durationSec: number;
  suggestedMusicVolume: number;
  emoji: string;
}

export interface ReelProject {
  id: string;
  isDemo?: boolean;
  updatedAt: string;
  createdAt: string;
  theme: ShayariTheme;
  emotion?: ReelEmotion;
  effectIntensity?: number; // 0 - 100
  particleType?: ParticleKind;
  editMode?: 'auto' | 'manual';
  title: string;
  shayariText: string;
  caption: string;
  hashtags: string[];
  keywords: string[];
  slides: ReelSlide[];
  scenePlan?: ScenePlanItem[];
  kineticPlan?: LineKineticPlan[];
  audioAnalysis?: AudioAnalysisResult;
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
  format?: 'mp4' | 'webm';
  encoderUsed: 'webcodecs-h264-aac' | 'ffmpeg-wasm-mp4' | 'mediarecorder-webm';
  mp4Blob: Blob;
}

export interface SavedAudioItem {
  id: string;
  title: string;
  shayariText: string;
  voiceId?: string;
  voiceLabel: string;
  gender?: 'Male' | 'Female';
  style?: string;
  speed: number;
  pitch?: number;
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

export interface AudioSection {
  startSec: number;
  endSec: number;
  label: 'intro' | 'soft' | 'build' | 'peak' | 'pause' | 'outro';
  energy: number; // 0 - 1
}

export interface MusicSuggestion {
  timeSec: number;
  type: 'text-in' | 'text-out' | 'transition' | 'effect-strong' | 'effect-soft' | 'music-louder' | 'music-softer' | 'pause';
  label: string;
}

export interface AudioAnalysisResult {
  durationSec: number;
  sampleRate: number;
  channels: number;
  waveformPeaks: number[];
  energyEnvelope: number[];
  estimatedBpm: number;
  beatTimes: number[];
  pauses: Array<{ startSec: number; endSec: number }>;
  sections: AudioSection[];
  moodEstimate: string;
  moodNote: string;
  suggestions: MusicSuggestion[];
}

export interface SpeechSegment {
  startSec: number;
  endSec: number;
  durationSec: number;
  avgEnergy: number;
}

export interface VoiceAnalysisResult {
  durationSec: number;
  waveformPeaks: number[];
  speechSegments: SpeechSegment[];
  pauses: Array<{ startSec: number; endSec: number }>;
  speechDurationSec: number;
  silenceRatio: number;
  estimatedWpm: number;
}

export interface CreativePreferenceEntry {
  id: string;
  key: string;
  label: string;
  value: string | number | boolean;
  category: 'font' | 'color' | 'audio' | 'animation' | 'effect' | 'duration' | 'general';
  sourceCommand?: string;
  approvedAt: string;
}

export interface CreativePreferencesState {
  id: 'default';
  learningEnabled: boolean;
  preferredFont: HindiSubtitleFont;
  preferredFontSize: number;
  preferredTextAlign: TextAlignment;
  preferredTextColor: string;
  preferredHighlightColor: string;
  preferredGlowColor: string;
  preferredAnimation: TextAnimationStyle;
  preferredAnimationSpeed: number;
  preferredTransition: SlideTransition;
  preferredMusicVolume: number;
  preferredVoiceVolume: number;
  preferredDuration: VideoDuration;
  preferredUseEmojis: boolean;
  preferredEffectIntensity: number;
  emotionEffects: Partial<Record<ReelEmotion, { particleType: ParticleKind; intensity: number; color?: string }>>;
  savedEntries: CreativePreferenceEntry[];
  updatedAt: string;
}

export interface PendingPreferenceProposal {
  id: string;
  label: string;
  summary: string;
  reason: string;
  updates: Partial<CreativePreferencesState>;
  entry: Omit<CreativePreferenceEntry, 'id' | 'approvedAt'>;
  temporaryOnly?: boolean;
  createdAt: string;
}

export interface UserFeedbackItem {
  id: string;
  projectId?: string;
  projectTitle?: string;
  rating: 'love' | 'good' | 'adjust';
  note: string;
  tags: string[];
  createdAt: string;
}

export interface AssistantActionApplied {
  id: string;
  label: string;
  beforeValue?: string;
  afterValue?: string;
}

export interface AssistantChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  reason?: string;
  actionsApplied?: AssistantActionApplied[];
  pendingProposals?: PendingPreferenceProposal[];
  createdAt: string;
}

export interface ServerCapabilityStatus {
  mp3EncoderAvailable: boolean;
  ffmpegVideoAvailable?: boolean;
  ffprobeAvailable?: boolean;
  maxVideoUploadMb?: number;
  imageSearchConfigured: boolean;
}

export interface StudioPreferences {
  defaultResolution: VideoResolution;
  defaultDuration: VideoDuration;
  lowEndOptimization: boolean;
  showHindiTips: boolean;
}

export interface UserProfileRecord {
  uid: string;
  email: string;
  displayName: string;
  authProvider: 'google' | 'password';
  setupCompleted: boolean;
  setupCompletedAt?: string;
  createdAt: string;
  lastLoginAt: string;
  updatedAt: string;
}
