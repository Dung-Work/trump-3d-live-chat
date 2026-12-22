import { useState } from 'react';
import {
  AlertTriangle,
  Camera,
  Settings,
  Volume2,
  X,
} from 'lucide-react';
import { Avatar3D } from './components/Avatar3D';
import { CaptionOverlay } from './components/CaptionOverlay';
import { ControlBar } from './components/ControlBar';
import { SettingsDrawer } from './components/SettingsDrawer';
import { DEFAULT_GLB_PATH } from './config/defaults';
import { useLiveChat } from './hooks/useLiveChat';
import { isLocalEndpoint } from './services/llmService';

const STATUS_META = {
  idle: { label: 'Ready', dot: 'bg-emerald-400', text: 'text-emerald-200' },
  listening: {
    label: 'Listening',
    dot: 'bg-emerald-400 animate-ping',
    text: 'text-emerald-300',
  },
  thinking: {
    label: 'Thinking',
    dot: 'bg-sky-400 animate-pulse',
    text: 'text-sky-200',
  },
  speaking: {
    label: 'Speaking',
    dot: 'bg-amber-400 animate-pulse',
    text: 'text-amber-200',
  },
} as const;

export function App() {
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [cameraResetSignal, setCameraResetSignal] = useState(0);

  const {
    settings,
    setSettings,
    avatarState,
    messages,
    caption,
    errorToast,
    setErrorToast,
    isDemoActive,
    defaultGlbAvailable,
    sttSupported,
    lipSyncRef,
    sendMessage,
    startListening,
    stopListening,
    toggleListening,
    stopAll,
    testVoice,
    uploadCustomGlb,
    clearCustomGlb,
    clearHistory,
    showToast,
  } = useLiveChat();

  const statusMeta = STATUS_META[avatarState];
  const hasLiveLlm =
    settings.llm.apiKey.trim().length > 0 ||
    isLocalEndpoint(settings.llm.baseURL);

  return (
    <main className="relative h-screen w-screen overflow-hidden bg-[#09111e] text-white">
      {/* Full-screen 3D Stage */}
      <Avatar3D
        state={avatarState}
        lipSyncRef={lipSyncRef}
        avatarSettings={settings.avatar}
        defaultGlbAvailable={defaultGlbAvailable}
        defaultGlbUrl={DEFAULT_GLB_PATH}
        cameraResetSignal={cameraResetSignal}
        onModelLoadError={showToast}
      />

      {/* Subtle Vignette Framing */}
      <div
        className="pointer-events-none fixed inset-0 z-10"
        style={{
          background:
            'radial-gradient(circle at center, transparent 52%, rgba(4, 8, 16, 0.58) 100%)',
        }}
      />

      {/* Top-Left Brand & Live Status HUD */}
      <header className="fixed top-4 left-4 sm:top-5 sm:left-6 z-30 flex flex-col gap-2">
        <div className="glass-pill rounded-full px-3.5 py-2 flex items-center gap-2.5 shadow-xl">
          <span className="relative flex h-2.5 w-2.5">
            <span
              className={`inline-flex h-full w-full rounded-full ${statusMeta.dot}`}
            />
          </span>
          <span className="font-serif text-sm sm:text-base font-semibold tracking-wide text-white">
            Trump 3D Live
          </span>
          <span className="h-3.5 w-px bg-white/20" />
          <span
            className={`text-[11px] font-medium uppercase tracking-wider ${statusMeta.text}`}
          >
            {statusMeta.label}
          </span>
        </div>

        {/* Active Backend Badges */}
        <div className="flex flex-wrap items-center gap-1.5 pl-1">
          <span className="text-[10px] px-2 py-0.5 rounded-full bg-black/40 border border-white/10 text-white/75">
            {hasLiveLlm && !isDemoActive
              ? settings.llm.model
              : 'Demo LLM Mode'}
          </span>
          <span className="text-[10px] px-2 py-0.5 rounded-full bg-black/40 border border-white/10 text-white/75">
            STT: {settings.stt.language}
          </span>
          <span className="text-[10px] px-2 py-0.5 rounded-full bg-black/40 border border-white/10 text-white/75">
            {settings.tts.mode === 'custom_api'
              ? `${settings.tts.providerPreset.replace('_', ' ')} TTS`
              : 'Browser TTS'}
          </span>
          {(settings.avatar.customModelUrl || defaultGlbAvailable) && (
            <span className="text-[10px] px-2 py-0.5 rounded-full bg-amber-500/20 border border-amber-400/35 text-amber-200">
              Custom GLB
            </span>
          )}
        </div>
      </header>

      {/* Top-Right Quick Actions */}
      <div className="fixed top-4 right-4 sm:top-5 sm:right-6 z-30 flex items-center gap-2">
        <button
          type="button"
          onClick={testVoice}
          title="Quick voice & lip-sync test"
          className="glass-pill h-10 px-3 rounded-full flex items-center gap-1.5 text-xs font-medium text-amber-200 hover:bg-amber-400/20 hover:border-amber-400/40 transition shadow-lg"
        >
          <Volume2 className="w-4 h-4" />
          <span className="hidden sm:inline">Test Voice</span>
        </button>

        <button
          type="button"
          onClick={() => setCameraResetSignal((n) => n + 1)}
          title="Reset camera angle"
          className="glass-pill h-10 w-10 rounded-full flex items-center justify-center text-white/80 hover:text-white hover:bg-white/15 transition shadow-lg"
        >
          <Camera className="w-4 h-4" />
        </button>

        <button
          type="button"
          onClick={() => setSettingsOpen(true)}
          title="Open Settings"
          className="glass-pill h-10 px-3.5 rounded-full flex items-center gap-1.5 text-xs font-medium text-white hover:bg-white/15 hover:border-amber-400/40 transition shadow-lg"
        >
          <Settings className="w-4 h-4 text-amber-300" />
          <span className="hidden sm:inline">Settings</span>
        </button>
      </div>

      {/* Error / Info Toast */}
      {errorToast && (
        <div className="fixed top-20 left-1/2 -translate-x-1/2 z-40 w-[min(92vw,480px)] animate-fade-in">
          <div className="glass-panel rounded-xl px-4 py-2.5 border border-red-400/40 bg-red-950/75 flex items-center gap-2.5 text-xs text-red-100 shadow-2xl">
            <AlertTriangle className="w-4 h-4 text-red-300 shrink-0" />
            <span className="flex-1">{errorToast}</span>
            <button
              type="button"
              onClick={() => setErrorToast(null)}
              className="text-red-200/70 hover:text-white"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Unified Bottom Stack: Guarantees Caption & Control Dock never overlap on desktop or mobile */}
      <div className="pointer-events-none fixed inset-x-0 bottom-0 z-30 flex flex-col items-center gap-2.5 sm:gap-3 px-2.5 sm:px-4 pb-[max(0.9rem,env(safe-area-inset-bottom))]">
        {/* Live Caption Subtitles */}
        <CaptionOverlay
          caption={caption}
          state={avatarState}
          visible={settings.avatar.showSubtitles}
        />

        {/* Bottom Glassmorphism Control Dock */}
        <ControlBar
          state={avatarState}
          lipSyncRef={lipSyncRef}
          inputMode={settings.stt.inputMode}
          sttSupported={sttSupported}
          onToggleInputMode={() =>
            setSettings((prev) => ({
              ...prev,
              stt: {
                ...prev.stt,
                inputMode:
                  prev.stt.inputMode === 'toggle' ? 'push_to_talk' : 'toggle',
              },
            }))
          }
          onToggleListening={toggleListening}
          onStartPushToTalk={startListening}
          onStopPushToTalk={stopListening}
          onStopAll={stopAll}
          onSendMessage={sendMessage}
        />
      </div>

      {/* Settings Drawer */}
      <SettingsDrawer
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        settings={settings}
        onChange={setSettings}
        defaultGlbAvailable={defaultGlbAvailable}
        onUploadGlb={uploadCustomGlb}
        onClearCustomGlb={clearCustomGlb}
        onTestVoice={testVoice}
        onClearHistory={clearHistory}
        messageCount={messages.length}
      />
    </main>
  );
}

export default App;
