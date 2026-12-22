import React, { useEffect, useRef, useState } from 'react';
import {
  Bot,
  CheckCircle2,
  Eye,
  EyeOff,
  Loader2,
  RotateCcw,
  Sparkles,
  Trash2,
  Upload,
  Volume2,
  X,
} from 'lucide-react';
import { AppSettings, TTSProviderPreset } from '../types';
import {
  DEFAULT_SYSTEM_PROMPT,
  LLM_PRESETS,
  TTS_PRESETS,
} from '../config/defaults';
import { testLLMConnection } from '../services/llmService';
import { getAvailableBrowserVoices } from '../services/ttsService';

type TabId = 'llm' | 'tts' | 'avatar';

interface SettingsDrawerProps {
  open: boolean;
  onClose: () => void;
  settings: AppSettings;
  onChange: React.Dispatch<React.SetStateAction<AppSettings>>;
  defaultGlbAvailable: boolean;
  onUploadGlb: (file: File) => void;
  onClearCustomGlb: () => void;
  onTestVoice: () => void;
  onClearHistory: () => void;
  messageCount: number;
}

export function SettingsDrawer({
  open,
  onClose,
  settings,
  onChange,
  defaultGlbAvailable,
  onUploadGlb,
  onClearCustomGlb,
  onTestVoice,
  onClearHistory,
  messageCount,
}: SettingsDrawerProps) {
  const [tab, setTab] = useState<TabId>('llm');
  const [showLlmKey, setShowLlmKey] = useState(false);
  const [showTtsKey, setShowTtsKey] = useState(false);
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [testState, setTestState] = useState<{
    loading: boolean;
    ok?: boolean;
    message?: string;
  }>({ loading: false });
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const loadVoices = () => setVoices(getAvailableBrowserVoices());
    loadVoices();
    if ('speechSynthesis' in window) {
      window.speechSynthesis.addEventListener('voiceschanged', loadVoices);
      return () =>
        window.speechSynthesis.removeEventListener('voiceschanged', loadVoices);
    }
  }, []);

  if (!open) return null;

  const handleTestConnection = async () => {
    setTestState({ loading: true });
    const res = await testLLMConnection(settings.llm);
    setTestState({ loading: false, ok: res.ok, message: res.message });
  };

  const applyTtsPreset = (presetId: TTSProviderPreset) => {
    const found = TTS_PRESETS.find((p) => p.id === presetId);
    if (!found) return;
    onChange((prev) => ({
      ...prev,
      tts: {
        ...prev.tts,
        providerPreset: presetId,
        endpointUrl: found.endpointUrl,
        model: found.model,
        voiceId: 'voiceId' in found && found.voiceId ? found.voiceId : prev.tts.voiceId,
      },
    }));
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    onUploadGlb(file);
    e.target.value = '';
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      {/* Backdrop */}
      <div
        className="absolute inset-0 bg-black/50 backdrop-blur-[2px] animate-fade-in"
        onClick={onClose}
      />

      {/* Slide-over Drawer */}
      <aside className="relative z-10 h-full w-full max-w-md glass-panel border-l border-white/15 flex flex-col animate-fade-in">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-white/10">
          <div>
            <h2 className="text-base font-semibold text-white tracking-wide flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-amber-400" />
              Studio Settings
            </h2>
            <p className="text-[11px] text-white/50">
              All API keys & prompts are saved locally in your browser
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close settings"
            className="h-8 w-8 rounded-lg bg-white/5 hover:bg-white/15 flex items-center justify-center text-white/75 transition"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Navigation Tabs */}
        <div className="grid grid-cols-3 gap-1.5 p-3 border-b border-white/10 bg-black/20">
          {(
            [
              { id: 'llm', label: 'LLM API', icon: Bot },
              { id: 'tts', label: 'Voice / TTS', icon: Volume2 },
              { id: 'avatar', label: 'Avatar & Prompt', icon: Upload },
            ] as const
          ).map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={`flex items-center justify-center gap-1.5 py-2 px-2 rounded-lg text-xs font-medium transition ${
                tab === id
                  ? 'bg-amber-400/20 text-amber-300 border border-amber-400/40'
                  : 'text-white/60 hover:text-white hover:bg-white/5 border border-transparent'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{label}</span>
            </button>
          ))}
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-5 text-sm">
          {/* ============ LLM TAB ============ */}
          {tab === 'llm' && (
            <>
              <div>
                <label className="block text-[11px] uppercase tracking-wider text-white/50 mb-2">
                  Quick Provider Presets
                </label>
                <div className="grid grid-cols-2 gap-2">
                  {LLM_PRESETS.map((p) => (
                    <button
                      key={p.name}
                      type="button"
                      onClick={() =>
                        onChange((prev) => ({
                          ...prev,
                          llm: {
                            ...prev.llm,
                            baseURL: p.baseURL,
                            model: p.model,
                          },
                        }))
                      }
                      className="text-left px-3 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 hover:border-amber-400/40 transition"
                    >
                      <div className="text-xs font-medium text-white">{p.name}</div>
                      <div className="text-[10px] text-white/45 truncate">
                        {p.model}
                      </div>
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-3">
                <div>
                  <label className="block text-xs text-white/70 mb-1">
                    Base URL (OpenAI-compatible)
                  </label>
                  <input
                    type="text"
                    value={settings.llm.baseURL}
                    onChange={(e) =>
                      onChange((prev) => ({
                        ...prev,
                        llm: { ...prev.llm, baseURL: e.target.value },
                      }))
                    }
                    placeholder="https://api.openai.com/v1"
                    className="w-full rounded-xl bg-black/35 border border-white/15 focus:border-amber-400/60 px-3 py-2 text-xs text-white outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs text-white/70 mb-1">
                    API Key
                  </label>
                  <div className="relative">
                    <input
                      type={showLlmKey ? 'text' : 'password'}
                      value={settings.llm.apiKey}
                      onChange={(e) =>
                        onChange((prev) => ({
                          ...prev,
                          llm: { ...prev.llm, apiKey: e.target.value },
                        }))
                      }
                      placeholder="sk-..."
                      className="w-full rounded-xl bg-black/35 border border-white/15 focus:border-amber-400/60 pl-3 pr-9 py-2 text-xs text-white outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => setShowLlmKey((s) => !s)}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-white/45 hover:text-white"
                    >
                      {showLlmKey ? (
                        <EyeOff className="w-3.5 h-3.5" />
                      ) : (
                        <Eye className="w-3.5 h-3.5" />
                      )}
                    </button>
                  </div>
                </div>

                <div>
                  <label className="block text-xs text-white/70 mb-1">
                    Model Name
                  </label>
                  <input
                    type="text"
                    value={settings.llm.model}
                    onChange={(e) =>
                      onChange((prev) => ({
                        ...prev,
                        llm: { ...prev.llm, model: e.target.value },
                      }))
                    }
                    placeholder="gpt-4o-mini"
                    className="w-full rounded-xl bg-black/35 border border-white/15 focus:border-amber-400/60 px-3 py-2 text-xs text-white outline-none"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="flex justify-between text-xs text-white/70 mb-1">
                      <span>Temperature</span>
                      <span className="text-amber-300">
                        {settings.llm.temperature.toFixed(2)}
                      </span>
                    </label>
                    <input
                      type="range"
                      min="0"
                      max="1.4"
                      step="0.05"
                      value={settings.llm.temperature}
                      onChange={(e) =>
                        onChange((prev) => ({
                          ...prev,
                          llm: {
                            ...prev.llm,
                            temperature: parseFloat(e.target.value),
                          },
                        }))
                      }
                      className="w-full accent-amber-400"
                    />
                  </div>
                  <div>
                    <label className="flex justify-between text-xs text-white/70 mb-1">
                      <span>Max Tokens</span>
                      <span className="text-amber-300">
                        {settings.llm.maxTokens}
                      </span>
                    </label>
                    <input
                      type="range"
                      min="60"
                      max="400"
                      step="20"
                      value={settings.llm.maxTokens}
                      onChange={(e) =>
                        onChange((prev) => ({
                          ...prev,
                          llm: {
                            ...prev.llm,
                            maxTokens: parseInt(e.target.value, 10),
                          },
                        }))
                      }
                      className="w-full accent-amber-400"
                    />
                  </div>
                </div>

                <label className="flex items-start gap-2.5 p-3 rounded-xl bg-white/5 border border-white/10 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={settings.llm.useDemoWhenNoKey}
                    onChange={(e) =>
                      onChange((prev) => ({
                        ...prev,
                        llm: {
                          ...prev.llm,
                          useDemoWhenNoKey: e.target.checked,
                        },
                      }))
                    }
                    className="mt-0.5 accent-amber-400"
                  />
                  <div>
                    <div className="text-xs font-medium text-white">
                      Built-in Demo Mode (when no API Key)
                    </div>
                    <div className="text-[11px] text-white/50">
                      Generates fun in-character replies automatically until you connect a live LLM key.
                    </div>
                  </div>
                </label>

                <button
                  type="button"
                  onClick={handleTestConnection}
                  disabled={testState.loading}
                  className="w-full py-2 rounded-xl bg-amber-500/20 hover:bg-amber-500/30 border border-amber-400/40 text-amber-200 text-xs font-medium flex items-center justify-center gap-2 transition"
                >
                  {testState.loading ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <CheckCircle2 className="w-3.5 h-3.5" />
                  )}
                  Test LLM Connection
                </button>

                {testState.message && (
                  <div
                    className={`p-2.5 rounded-xl text-[11px] border ${
                      testState.ok
                        ? 'bg-emerald-500/15 border-emerald-400/35 text-emerald-200'
                        : 'bg-red-500/15 border-red-400/35 text-red-200'
                    }`}
                  >
                    {testState.message}
                  </div>
                )}
              </div>
            </>
          )}

          {/* ============ TTS / VOICE TAB ============ */}
          {tab === 'tts' && (
            <>
              <div>
                <label className="block text-[11px] uppercase tracking-wider text-white/50 mb-2">
                  TTS Mode
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      onChange((prev) => ({
                        ...prev,
                        tts: { ...prev.tts, mode: 'browser' },
                      }))
                    }
                    className={`p-3 rounded-xl border text-left transition ${
                      settings.tts.mode === 'browser'
                        ? 'bg-amber-400/20 border-amber-400/50 text-amber-100'
                        : 'bg-white/5 border-white/10 text-white/65 hover:bg-white/10'
                    }`}
                  >
                    <div className="text-xs font-semibold">Browser TTS</div>
                    <div className="text-[10px] opacity-75 mt-0.5">
                      Free • Pseudo lip-sync
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      onChange((prev) => ({
                        ...prev,
                        tts: { ...prev.tts, mode: 'custom_api' },
                      }))
                    }
                    className={`p-3 rounded-xl border text-left transition ${
                      settings.tts.mode === 'custom_api'
                        ? 'bg-amber-400/20 border-amber-400/50 text-amber-100'
                        : 'bg-white/5 border-white/10 text-white/65 hover:bg-white/10'
                    }`}
                  >
                    <div className="text-xs font-semibold">Custom Audio API</div>
                    <div className="text-[10px] opacity-75 mt-0.5">
                      ElevenLabs / OpenAI / FFT
                    </div>
                  </button>
                </div>
              </div>

              {settings.tts.mode === 'custom_api' && (
                <div className="space-y-3 p-3.5 rounded-xl bg-black/25 border border-white/10">
                  <div className="flex gap-1.5">
                    {TTS_PRESETS.map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => applyTtsPreset(p.id)}
                        className={`flex-1 py-1.5 rounded-lg text-[11px] font-medium border transition ${
                          settings.tts.providerPreset === p.id
                            ? 'bg-amber-400/25 border-amber-400/50 text-amber-200'
                            : 'bg-white/5 border-white/10 text-white/60 hover:bg-white/10'
                        }`}
                      >
                        {p.name.split(' ')[0]}
                      </button>
                    ))}
                  </div>
                  <p className="text-[10px] text-white/50">
                    {
                      TTS_PRESETS.find((p) => p.id === settings.tts.providerPreset)
                        ?.note
                    }
                  </p>

                  <div>
                    <label className="block text-xs text-white/70 mb-1">
                      Endpoint URL
                    </label>
                    <input
                      type="text"
                      value={settings.tts.endpointUrl}
                      onChange={(e) =>
                        onChange((prev) => ({
                          ...prev,
                          tts: { ...prev.tts, endpointUrl: e.target.value },
                        }))
                      }
                      className="w-full rounded-xl bg-black/40 border border-white/15 focus:border-amber-400/60 px-3 py-2 text-xs text-white outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-xs text-white/70 mb-1">
                      API Key
                    </label>
                    <div className="relative">
                      <input
                        type={showTtsKey ? 'text' : 'password'}
                        value={settings.tts.apiKey}
                        onChange={(e) =>
                          onChange((prev) => ({
                            ...prev,
                            tts: { ...prev.tts, apiKey: e.target.value },
                          }))
                        }
                        placeholder="Optional for local server"
                        className="w-full rounded-xl bg-black/40 border border-white/15 focus:border-amber-400/60 pl-3 pr-9 py-2 text-xs text-white outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => setShowTtsKey((s) => !s)}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-white/45 hover:text-white"
                      >
                        {showTtsKey ? (
                          <EyeOff className="w-3.5 h-3.5" />
                        ) : (
                          <Eye className="w-3.5 h-3.5" />
                        )}
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block text-xs text-white/70 mb-1">
                        Voice ID
                      </label>
                      <input
                        type="text"
                        value={settings.tts.voiceId}
                        onChange={(e) =>
                          onChange((prev) => ({
                            ...prev,
                            tts: { ...prev.tts, voiceId: e.target.value },
                          }))
                        }
                        className="w-full rounded-xl bg-black/40 border border-white/15 px-3 py-2 text-xs text-white outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-xs text-white/70 mb-1">
                        Model
                      </label>
                      <input
                        type="text"
                        value={settings.tts.model}
                        onChange={(e) =>
                          onChange((prev) => ({
                            ...prev,
                            tts: { ...prev.tts, model: e.target.value },
                          }))
                        }
                        className="w-full rounded-xl bg-black/40 border border-white/15 px-3 py-2 text-xs text-white outline-none"
                      />
                    </div>
                  </div>
                </div>
              )}

              {/* Browser Voice Selection */}
              <div>
                <label className="block text-xs text-white/70 mb-1">
                  Browser Fallback Voice
                </label>
                <select
                  value={settings.tts.browserVoiceURI}
                  onChange={(e) =>
                    onChange((prev) => ({
                      ...prev,
                      tts: { ...prev.tts, browserVoiceURI: e.target.value },
                    }))
                  }
                  className="w-full rounded-xl bg-black/40 border border-white/15 focus:border-amber-400/60 px-3 py-2 text-xs text-white outline-none"
                >
                  <option value="">Auto (Best English / Vietnamese Male)</option>
                  {voices.map((v) => (
                    <option key={v.voiceURI} value={v.voiceURI}>
                      {v.name} ({v.lang})
                    </option>
                  ))}
                </select>
              </div>

              {/* Rate / Pitch / Volume */}
              <div className="space-y-3">
                <div>
                  <label className="flex justify-between text-xs text-white/70 mb-1">
                    <span>Speaking Rate</span>
                    <span className="text-amber-300">
                      {settings.tts.rate.toFixed(2)}x
                    </span>
                  </label>
                  <input
                    type="range"
                    min="0.7"
                    max="1.4"
                    step="0.05"
                    value={settings.tts.rate}
                    onChange={(e) =>
                      onChange((prev) => ({
                        ...prev,
                        tts: { ...prev.tts, rate: parseFloat(e.target.value) },
                      }))
                    }
                    className="w-full accent-amber-400"
                  />
                </div>
                <div>
                  <label className="flex justify-between text-xs text-white/70 mb-1">
                    <span>Voice Pitch (Browser TTS)</span>
                    <span className="text-amber-300">
                      {settings.tts.pitch.toFixed(2)}
                    </span>
                  </label>
                  <input
                    type="range"
                    min="0.6"
                    max="1.25"
                    step="0.02"
                    value={settings.tts.pitch}
                    onChange={(e) =>
                      onChange((prev) => ({
                        ...prev,
                        tts: { ...prev.tts, pitch: parseFloat(e.target.value) },
                      }))
                    }
                    className="w-full accent-amber-400"
                  />
                </div>
                <div>
                  <label className="flex justify-between text-xs text-white/70 mb-1">
                    <span>Volume</span>
                    <span className="text-amber-300">
                      {Math.round(settings.tts.volume * 100)}%
                    </span>
                  </label>
                  <input
                    type="range"
                    min="0"
                    max="1"
                    step="0.05"
                    value={settings.tts.volume}
                    onChange={(e) =>
                      onChange((prev) => ({
                        ...prev,
                        tts: { ...prev.tts, volume: parseFloat(e.target.value) },
                      }))
                    }
                    className="w-full accent-amber-400"
                  />
                </div>
              </div>

              {/* Microphone STT Language */}
              <div className="pt-2 border-t border-white/10 space-y-2.5">
                <label className="block text-[11px] uppercase tracking-wider text-white/50">
                  Microphone Recognition (STT)
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <select
                    value={settings.stt.language}
                    onChange={(e) =>
                      onChange((prev) => ({
                        ...prev,
                        stt: { ...prev.stt, language: e.target.value },
                      }))
                    }
                    className="rounded-xl bg-black/40 border border-white/15 px-3 py-2 text-xs text-white outline-none"
                  >
                    <option value="en-US">English (US)</option>
                    <option value="en-GB">English (UK)</option>
                    <option value="vi-VN">Tiếng Việt</option>
                  </select>
                  <select
                    value={settings.stt.inputMode}
                    onChange={(e) =>
                      onChange((prev) => ({
                        ...prev,
                        stt: {
                          ...prev.stt,
                          inputMode: e.target.value as 'toggle' | 'push_to_talk',
                        },
                      }))
                    }
                    className="rounded-xl bg-black/40 border border-white/15 px-3 py-2 text-xs text-white outline-none"
                  >
                    <option value="toggle">Click to Toggle</option>
                    <option value="push_to_talk">Push to Talk</option>
                  </select>
                </div>
              </div>

              <button
                type="button"
                onClick={onTestVoice}
                className="w-full py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-[#09111e] font-semibold text-xs flex items-center justify-center gap-2 transition shadow-lg"
              >
                <Volume2 className="w-4 h-4" />
                Test Voice & Real-Time Lip-Sync
              </button>
            </>
          )}

          {/* ============ AVATAR & PROMPT TAB ============ */}
          {tab === 'avatar' && (
            <>
              {/* Custom GLB / VRM Upload */}
              <div className="space-y-3 p-3.5 rounded-xl bg-black/25 border border-white/10">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-white">
                    3D Character Model (.glb / .vrm)
                  </span>
                  <span
                    className={`text-[10px] px-2 py-0.5 rounded-full border ${
                      settings.avatar.customModelUrl
                        ? 'bg-emerald-500/20 border-emerald-400/40 text-emerald-200'
                        : defaultGlbAvailable
                        ? 'bg-amber-500/20 border-amber-400/40 text-amber-200'
                        : 'bg-white/5 border-white/15 text-white/55'
                    }`}
                  >
                    {settings.avatar.customModelUrl
                      ? 'Custom Uploaded'
                      : defaultGlbAvailable
                      ? 'trump.glb Loaded'
                      : 'Built-in Stylized'}
                  </span>
                </div>

                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".glb,.gltf,.vrm"
                  onChange={handleFileChange}
                  className="hidden"
                />

                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="w-full py-3 rounded-xl border border-dashed border-amber-400/45 bg-amber-400/10 hover:bg-amber-400/20 text-amber-200 text-xs font-medium flex flex-col items-center gap-1 transition"
                >
                  <Upload className="w-5 h-5" />
                  <span>
                    {settings.avatar.customModelName
                      ? `Loaded: ${settings.avatar.customModelName}`
                      : 'Upload .glb / .vrm to swap live'}
                  </span>
                </button>

                {settings.avatar.customModelUrl && (
                  <button
                    type="button"
                    onClick={onClearCustomGlb}
                    className="w-full py-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-white/70 text-[11px] flex items-center justify-center gap-1.5 transition"
                  >
                    <RotateCcw className="w-3 h-3" />
                    Revert to Default Avatar
                  </button>
                )}

                <p className="text-[10px] text-white/45 leading-relaxed">
                  Tip: Drop your permanent file at{' '}
                  <code className="text-amber-300/90">
                    public/models/trump.glb
                  </code>{' '}
                  and refresh — the app detects it automatically.
                </p>

                {/* Model Scale & Vertical Offset */}
                {(settings.avatar.customModelUrl || defaultGlbAvailable) && (
                  <div className="grid grid-cols-2 gap-3 pt-2 border-t border-white/10">
                    <div>
                      <label className="flex justify-between text-[11px] text-white/65 mb-1">
                        <span>Scale</span>
                        <span>{settings.avatar.modelScale.toFixed(2)}x</span>
                      </label>
                      <input
                        type="range"
                        min="0.5"
                        max="1.8"
                        step="0.05"
                        value={settings.avatar.modelScale}
                        onChange={(e) =>
                          onChange((prev) => ({
                            ...prev,
                            avatar: {
                              ...prev.avatar,
                              modelScale: parseFloat(e.target.value),
                            },
                          }))
                        }
                        className="w-full accent-amber-400"
                      />
                    </div>
                    <div>
                      <label className="flex justify-between text-[11px] text-white/65 mb-1">
                        <span>Height</span>
                        <span>{settings.avatar.modelOffsetY.toFixed(2)}m</span>
                      </label>
                      <input
                        type="range"
                        min="-0.8"
                        max="0.8"
                        step="0.05"
                        value={settings.avatar.modelOffsetY}
                        onChange={(e) =>
                          onChange((prev) => ({
                            ...prev,
                            avatar: {
                              ...prev.avatar,
                              modelOffsetY: parseFloat(e.target.value),
                            },
                          }))
                        }
                        className="w-full accent-amber-400"
                      />
                    </div>
                  </div>
                )}

                <div className="flex items-center justify-between pt-1">
                  <label className="flex items-center gap-2 text-xs text-white/80 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={settings.avatar.enableGestures}
                      onChange={(e) =>
                        onChange((prev) => ({
                          ...prev,
                          avatar: {
                            ...prev.avatar,
                            enableGestures: e.target.checked,
                          },
                        }))
                      }
                      className="accent-amber-400"
                    />
                    Hand & Body Gestures
                  </label>
                  <label className="flex items-center gap-2 text-xs text-white/80 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={settings.avatar.showSubtitles}
                      onChange={(e) =>
                        onChange((prev) => ({
                          ...prev,
                          avatar: {
                            ...prev.avatar,
                            showSubtitles: e.target.checked,
                          },
                        }))
                      }
                      className="accent-amber-400"
                    />
                    Live Captions
                  </label>
                </div>
              </div>

              {/* System Prompt Editor */}
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-xs font-semibold text-white">
                    System Prompt (Persona)
                  </label>
                  <button
                    type="button"
                    onClick={() =>
                      onChange((prev) => ({
                        ...prev,
                        systemPrompt: DEFAULT_SYSTEM_PROMPT,
                      }))
                    }
                    className="text-[11px] text-amber-300 hover:text-amber-200 flex items-center gap-1"
                  >
                    <RotateCcw className="w-3 h-3" />
                    Reset Default
                  </button>
                </div>
                <textarea
                  rows={8}
                  value={settings.systemPrompt}
                  onChange={(e) =>
                    onChange((prev) => ({
                      ...prev,
                      systemPrompt: e.target.value,
                    }))
                  }
                  className="w-full rounded-xl bg-black/35 border border-white/15 focus:border-amber-400/60 p-3 text-xs text-white/90 leading-relaxed outline-none resize-none"
                />
              </div>

              {/* Clear Chat History */}
              <button
                type="button"
                disabled={messageCount === 0}
                onClick={onClearHistory}
                className="w-full py-2 rounded-xl bg-red-500/15 hover:bg-red-500/25 disabled:opacity-40 border border-red-400/30 text-red-200 text-xs font-medium flex items-center justify-center gap-2 transition"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Clear Conversation History ({messageCount})
              </button>
            </>
          )}
        </div>
      </aside>
    </div>
  );
}
