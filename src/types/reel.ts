export type DashboardSection =
  | 'shayari'
  | 'voice'
  | 'create'
  | 'projects'
  | 'audio'
  | 'downloads'
  | 'favorites'
  | 'settings';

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

export type ShayariLineCount = 2 | 4 | 8;

export type VideoResolution = '720p' | '1080p';
export type VideoDuration = 30 | 45 | 60;

export type ReelTemplateId = 'Romantic' | 'Sad' | 'Royal' | 'Cinematic';

export type SlideEffect = 'zoom-in' | 'zoom-out' | 'fade' | 'slow-motion' | 'pan-up';
export type SlideTransition = 'crossfade' | 'slide-up' | 'zoom-dissolve' | 'soft-flash';

export type VoiceGender = 'Male' | 'Female';
export type VoiceStyle = 'Emotional' | 'Romantic' | 'Sad' | 'Motivational' | 'Calm';

export type VoicePresetId =
  | 'male-deep-romantic'
  | 'male-emotional'
  | 'male-sad'
  | 'male-storytelling'
  | 'male-soft-calm'
  | 'female-sweet'
  | 'female-romantic'
  | 'female-emotional'
  | 'female-sad'
  | 'female-soft-calm';

export interface VoicePresetDefinition {
  id: VoicePresetId;
  label: string;
  labelHindi: string;
  gender: VoiceGender;
  geminiVoice: 'Orus' | 'Charon' | 'Fenrir' | 'Puck' | 'Aoede' | 'Zephyr' | 'Kore';
  defaultStyle: VoiceStyle;
  description: string;
  sampleLine: string;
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
  voiceId: VoicePresetId | 'uploaded' | 'recorded';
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

export interface ServerCapabilityStatus {
  geminiConfigured: boolean;
  ttsConfigured: boolean;
  mp3EncoderAvailable?: boolean;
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
