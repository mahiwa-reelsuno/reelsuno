export type DashboardSection =
  | 'home'
  | 'assistant'
  | 'maker'
  | 'kinetic'
  | 'music'
  | 'voice'
  | 'projects'
  | 'learning'
  | 'library'
  | 'account'
  | 'owner-dashboard'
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
  | 'anger'
  | 'attitude'
  | 'hope'
  | 'motivation'
  | 'motivational'
  | 'peace'
  | 'nostalgia'
  | 'memories'
  | 'spiritual'
  | 'devotional'
  | 'mixed'
  | 'friendship'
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
  | 'letter-reveal'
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
  | 'letter-by-letter'
  | 'line-by-line'
  | 'typewriter'
  | 'fade'
  | 'glow'
  | 'glow-breathing'
  | 'neon'
  | 'light-sweep'
  | 'text-shine'
  | 'blur-reveal'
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
  | 'lens-flare'
  | 'sparks'
  | 'smoke'
  | 'dust'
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
  | 'romantic-rose'
  | 'deep-love'
  | 'rainy-memories'
  | 'broken-heart'
  | 'alone-night'
  | 'royal-golden'
  | 'dark-attitude'
  | 'neon-attitude'
  | 'cinematic-motivation'
  | 'success-mindset'
  | 'dreamy-sky'
  | 'moonlight'
  | 'mountains'
  | 'ocean-waves'
  | 'forest-nature'
  | 'royal-rajasthan'
  | 'desert-sunset'
  | 'spiritual-peace'
  | 'devotional'
  | 'friendship'
  | 'memories'
  | 'emotional-poetry'
  | 'minimal-typography'
  | 'luxury-gold'
  | 'purple-galaxy'
  | 'neon-city'
  | 'vintage-film'
  | 'black-and-white'
  | 'slow-motion-cinematic'
  | 'trending-beat';

export type ReelTemplateId =
  | 'ai-auto'
  | BuiltInTemplateId
  | 'romantic-rose-garden'
  | 'golden-royal'
  | 'dreamy-night'
  | 'nature-mountains'
  | 'minimal-poetry'
  | 'trending-lyrics'
  | 'Romantic'
  | 'Sad'
  | 'Royal'
  | 'Cinematic';

export type SlideEffect = 'zoom-in' | 'zoom-out' | 'fade' | 'slow-motion' | 'pan-up';
export type SlideTransition = 'crossfade' | 'slide-up' | 'zoom-dissolve' | 'soft-flash';

export type MusicCategory =
  | 'Romantic'
  | 'Sad'
  | 'Emotional'
  | 'Motivational'
  | 'Royal'
  | 'Cinematic'
  | 'Ambient'
  | 'Devotional'
  | 'Attitude'
  | 'Piano'
  | 'Lo-fi';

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

export interface VisualEffectsConfig {
  lightSweep?: boolean;
  textReflection?: boolean;
  lensFlare?: boolean;
  lightRays?: boolean;
  glowBreathing?: boolean;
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
  overallToneLabel?: string;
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
  sourceLabel?: string;
  licenseInfo?: string;
  attribution?: string;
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
  ownerScope?: string;
  isDemo?: boolean;
  updatedAt: string;
  createdAt: string;
  theme: ShayariTheme;
  emotion?: ReelEmotion;
  effectIntensity?: number; // 0 - 100
  particleType?: ParticleKind;
  visualEffects?: VisualEffectsConfig;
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
  ownerScope?: string;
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
  ownerScope?: string;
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

export interface SavedMusicTrackItem {
  id: string;
  ownerScope?: string;
  title: string;
  mood: MusicCategory;
  durationSec: number;
  sourceLabel: string;
  licenseInfo: string;
  attribution: string;
  verifiedSafe: boolean;
  mimeType: string;
  audioDataUrl: string;
  isFavorite?: boolean;
  lastUsedAt?: string;
  createdAt: string;
  detectedBpm?: number;
  beatTimes?: number[];
  moodEstimate?: string;
  audioAnalysis?: AudioAnalysisResult;
}

export interface FavoriteShayariItem {
  id: string;
  ownerScope?: string;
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
  durationSec: number;
  description: string;
  sourceLabel: string;
  licenseInfo: string;
  attribution: string;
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
  peakEnergy?: number;
  pitchEstimateHz?: number;
  toneLabel?: 'soft-calm' | 'emotional-warm' | 'intense-passionate' | 'reflective';
}

export interface VoiceAnalysisResult {
  durationSec: number;
  waveformPeaks: number[];
  speechSegments: SpeechSegment[];
  pauses: Array<{ startSec: number; endSec: number }>;
  speechDurationSec: number;
  silenceRatio: number;
  estimatedWpm: number;
  overallToneLabel?: string;
  pitchMeanHz?: number;
  dynamicRange?: number;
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

export interface AssistantMusicLink {
  title: string;
  url: string;
  subtitle?: string;
  kind: 'youtube-search' | 'youtube-video' | 'youtube-audio-library' | 'studio-track';
  trackId?: string;
}

export interface AssistantMusicOption {
  id: string;
  title: string;
  category: MusicCategory;
  bpm: number;
  source: 'library' | 'saved';
  reason: string;
}

export interface AssistantExecutableSuggestion {
  id: string;
  label: string;
  summary: string;
  commandText: string;
  applied?: boolean;
}

export interface AssistantShayariDraft {
  title: string;
  emotion: ReelEmotion;
  lines: string;
  caption?: string;
  hashtags?: string[];
  providerLabel: string;
}

export interface AssistantAttachmentInfo {
  id: string;
  kind: 'shayari-file' | 'audio-file';
  name: string;
  targetTrack?: 'voice' | 'music';
  sizeLabel?: string;
}

export interface AssistantChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  reason?: string;
  actionsApplied?: AssistantActionApplied[];
  pendingProposals?: PendingPreferenceProposal[];
  musicLinks?: AssistantMusicLink[];
  musicSearchResults?: AssistantMusicOption[];
  suggestedAction?: AssistantExecutableSuggestion;
  shayariDraft?: AssistantShayariDraft;
  attachment?: AssistantAttachmentInfo;
  providerLabel?: string;
  isError?: boolean;
  retryText?: string;
  createdAt: string;
}

export interface AssistantConversation {
  id: string;
  ownerScope?: string;
  title: string;
  messages: AssistantChatMessage[];
  createdAt: string;
  updatedAt: string;
}

export interface ServerCapabilityStatus {
  mp3EncoderAvailable: boolean;
  ffmpegVideoAvailable?: boolean;
  ffprobeAvailable?: boolean;
  maxVideoUploadMb?: number;
  imageSearchConfigured: boolean;
  youtubeApiConfigured?: boolean;
  aiProviderConfigured?: boolean;
  aiProviderName?: 'gemini' | 'openai' | null;
  geminiConfigured?: boolean;
  openaiConfigured?: boolean;
  chatgptOAuthSupported?: boolean;
  chatgptOAuthNote?: string;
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

// ── Self-Learning Creative Memory System Types ──

export type LearningEventType =
  | 'reel_generated'
  | 'manual_edit'
  | 'ai_suggestion_accepted'
  | 'ai_suggestion_rejected'
  | 'regenerated'
  | 'saved_project'
  | 'downloaded'
  | 'feedback_submitted';

export interface LearningSessionEvent {
  id: string;
  sessionId: string;
  eventType: LearningEventType;
  templateId: string;
  emotion: ReelEmotion;
  appliedEffects: string[]; // e.g. ['particle:rose-petals', 'vfx:lightSweep', 'anim:glow-breathing']
  removedEffects: string[]; // effects manually turned off / switched away from AI default
  addedEffects: string[]; // effects manually turned on
  musicCategory: MusicCategory;
  musicVolume: number;
  hasVoice: boolean;
  voiceStartOffsetSec: number;
  voiceVolume: number;
  animationStyle: TextAnimationStyle;
  kineticMotionsUsed: string[];
  transition: SlideTransition;
  duration: VideoDuration;
  regeneratedCount: number;
  explicitRating?: 'love' | 'good' | 'adjust';
  feedbackTags?: string[];
  source: string;
  assistantVersion: string;
  createdAt: string;
}

export interface LearnedCreativeRule {
  id: string;
  scope: 'individual' | 'global';
  emotion: ReelEmotion;
  recommendedTemplateId: string;
  recommendedParticle: ParticleKind;
  recommendedAnimation: TextAnimationStyle;
  recommendedTransition: SlideTransition;
  recommendedMusicCategory: MusicCategory;
  recommendedVisualEffects: string[];
  confidence: number; // 0 - 1
  sampleCount: number;
  positiveScore: number;
  reason: string;
  updatedAt: string;
}

export interface TemplatePerformanceStat {
  templateId: string;
  uses: number;
  saves: number;
  downloads: number;
  loveCount: number;
  adjustCount: number;
  regenerateCount: number;
  rejectionCount: number;
  netScore: number;
  confidence: number;
  lastUsedAt: string;
}

export interface EffectPerformanceStat {
  effectKey: string; // e.g. 'particle:rose-petals', 'vfx:lightSweep', 'anim:glow-breathing'
  label: string;
  category: 'particle' | 'visual-effect' | 'animation' | 'transition';
  appliedCount: number;
  keptCount: number;
  manualAddCount: number;
  manualRemoveCount: number;
  loveCount: number;
  adjustCount: number;
  netScore: number;
  confidence: number;
}

export interface MusicPreferenceStat {
  key: string; // `${emotion}::${category}`
  emotion: ReelEmotion;
  category: MusicCategory;
  uses: number;
  keeps: number;
  switchesAway: number;
  avgVolume: number;
  netScore: number;
  confidence: number;
}

export interface EmotionMappingRule {
  emotion: ReelEmotion;
  preferredTemplateId: string;
  preferredParticle: ParticleKind;
  preferredAnimation: TextAnimationStyle;
  preferredTransition: SlideTransition;
  preferredMusicCategory: MusicCategory;
  sampleCount: number;
  confidence: number;
  updatedAt: string;
}

export interface TextAnimationRule {
  animation: string;
  uses: number;
  keeps: number;
  manualChanges: number;
  loveCount: number;
  adjustCount: number;
  successScore: number;
  confidence: number;
}

export interface VoiceTimingLesson {
  sampleCount: number;
  avgStartOffsetSec: number;
  preferredVoiceVolume: number;
  preferredMusicVolumeWithVoice: number;
  autoDuckRate: number;
  confidence: number;
  note: string;
  updatedAt: string;
}

export interface LearningHistoryEntry {
  id: string;
  timestamp: string;
  scope: 'individual' | 'global';
  source: string;
  summary: string;
  ruleVersion: string;
  confidence?: number;
}

export interface DetectedCreativeProblem {
  id: string;
  area: 'effect' | 'template' | 'music' | 'timing' | 'feedback';
  title: string;
  evidenceCount: number;
  confidence: number;
  recommendation: string;
}

export interface SuggestedTemplateOrEffect {
  id: string;
  kind: 'template' | 'effect' | 'rule';
  title: string;
  basedOnMood: ReelEmotion;
  supportCount: number;
  confidence: number;
  rationale: string;
}

export interface IndividualCreativeMemory {
  uidScope: string;
  assistantVersion: string;
  totalEvents: number;
  creativeRules: LearnedCreativeRule[];
  templatePerformance: Record<string, TemplatePerformanceStat>;
  effectPerformance: Record<string, EffectPerformanceStat>;
  musicPreferences: Record<string, MusicPreferenceStat>;
  emotionMapping: Partial<Record<ReelEmotion, EmotionMappingRule>>;
  textAnimationRules: Record<string, TextAnimationRule>;
  voiceTimingLessons: VoiceTimingLesson;
  moodCounts: Partial<Record<ReelEmotion, number>>;
  improvementRequestCounts: Record<string, number>;
  recentEvents: LearningSessionEvent[];
  learningHistory: LearningHistoryEntry[];
  updatedAt: string;
}

export interface GlobalCreativeIntelligence {
  id: 'aggregate';
  assistantVersion: string;
  totalEvents: number;
  contributorCount: number;
  minSampleThreshold: number;
  minConfidenceThreshold: number;
  creativeRules: LearnedCreativeRule[];
  templatePerformance: Record<string, TemplatePerformanceStat>;
  effectPerformance: Record<string, EffectPerformanceStat>;
  musicPreferences: Record<string, MusicPreferenceStat>;
  emotionMapping: Partial<Record<ReelEmotion, EmotionMappingRule>>;
  textAnimationRules: Record<string, TextAnimationRule>;
  voiceTimingLessons: VoiceTimingLesson;
  moodCounts: Partial<Record<ReelEmotion, number>>;
  improvementRequestCounts: Record<string, number>;
  detectedProblems: DetectedCreativeProblem[];
  suggestedAdditions: SuggestedTemplateOrEffect[];
  learningHistory: LearningHistoryEntry[];
  source: string;
  updatedAt: string;
}

export interface MemoryDirectorRecommendation {
  recommendedTemplateId?: ReelTemplateId;
  recommendedEmotion?: ReelEmotion;
  recommendedParticle?: ParticleKind;
  recommendedAnimation?: TextAnimationStyle;
  recommendedTransition?: SlideTransition;
  recommendedMusicCategory?: MusicCategory;
  recommendedVisualEffects?: Partial<VisualEffectsConfig>;
  recommendedVoiceOffsetSec?: number;
  recommendedVoiceVolume?: number;
  recommendedMusicVolume?: number;
  avoidEffects: string[];
  explanations: string[];
  appliedRuleSource: 'individual' | 'global' | 'blended' | 'default';
  topConfidence: number;
}

