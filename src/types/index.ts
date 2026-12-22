export type AvatarState = 'idle' | 'listening' | 'thinking' | 'speaking';

export type ExpressionMode =
  | 'neutral'
  | 'listen'
  | 'think'
  | 'boast'
  | 'serious'
  | 'attack'
  | 'story'
  | 'fight'
  | 'point';

export type TTSMode = 'browser' | 'custom_api';

export type TTSProviderPreset = 'elevenlabs' | 'openai_tts' | 'custom';

export type STTInputMode = 'toggle' | 'push_to_talk';

export interface LipSyncData {
  /** Normalized overall speaking volume (0..1) */
  volume: number;
  /** Low frequency energy - drives jaw opening height (0..1) */
  low: number;
  /** Mid frequency energy - drives rounded "O" pucker shape (0..1) */
  mid: number;
  /** High frequency energy - drives smile/wide mouth shape (0..1) */
  high: number;
  /** True while audio or speech synthesis is actively emitting sound */
  isActive: boolean;
  /** Timestamp of latest word boundary pulse (for expressive head/hand nods) */
  wordPulse: number;
  /** Current choreographed expression & gesture mode driven by sentence rhetoric */
  expressionMode: ExpressionMode;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant' | 'system';
  content: string;
  timestamp: number;
}

export interface LLMSettings {
  baseURL: string;
  apiKey: string;
  model: string;
  temperature: number;
  maxTokens: number;
  useDemoWhenNoKey: boolean;
}

export interface TTSSettings {
  mode: TTSMode;
  providerPreset: TTSProviderPreset;
  endpointUrl: string;
  apiKey: string;
  voiceId: string;
  model: string;
  browserVoiceURI: string;
  rate: number;
  pitch: number;
  volume: number;
}

export interface STTSettings {
  language: string;
  inputMode: STTInputMode;
  autoSend: boolean;
}

export interface AvatarSettings {
  useCustomModel: boolean;
  customModelUrl: string | null;
  customModelName: string | null;
  modelScale: number;
  modelOffsetY: number;
  enableGestures: boolean;
  showSubtitles: boolean;
}

export interface AppSettings {
  systemPrompt: string;
  llm: LLMSettings;
  tts: TTSSettings;
  stt: STTSettings;
  avatar: AvatarSettings;
}

export interface CaptionState {
  speaker: 'user' | 'assistant' | null;
  text: string;
  interim: boolean;
  spokenCharIndex: number;
  expressionLabel?: string;
}
