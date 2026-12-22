import React, { useState } from 'react';
import {
  Keyboard,
  Mic,
  MicOff,
  Send,
  Square,
  X,
} from 'lucide-react';
import { AvatarState, LipSyncData, STTInputMode } from '../types';
import { QUICK_PROMPTS } from '../config/defaults';
import { AudioVisualizer } from './AudioVisualizer';

interface ControlBarProps {
  state: AvatarState;
  lipSyncRef: { current: LipSyncData };
  inputMode: STTInputMode;
  sttSupported: boolean;
  onToggleInputMode: () => void;
  onToggleListening: () => void;
  onStartPushToTalk: () => void;
  onStopPushToTalk: () => void;
  onStopAll: () => void;
  onSendMessage: (text: string) => void;
}

export function ControlBar({
  state,
  lipSyncRef,
  inputMode,
  sttSupported,
  onToggleInputMode,
  onToggleListening,
  onStartPushToTalk,
  onStopPushToTalk,
  onStopAll,
  onSendMessage,
}: ControlBarProps) {
  const [chatOpen, setChatOpen] = useState(false);
  const [draft, setDraft] = useState('');

  const isListening = state === 'listening';
  const isBusy = state === 'listening' || state === 'thinking' || state === 'speaking';

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const text = draft.trim();
    if (!text) return;
    setDraft('');
    onSendMessage(text);
  };

  const handlePointerDown = () => {
    if (inputMode === 'push_to_talk' && sttSupported) {
      onStartPushToTalk();
    }
  };

  const handlePointerUp = () => {
    if (inputMode === 'push_to_talk' && isListening) {
      onStopPushToTalk();
    }
  };

  return (
    <div className="pointer-events-auto flex flex-col items-center gap-2 sm:gap-2.5 w-full max-w-[min(96vw,640px)]">
      {/* Expandable Text Chat Input Bar */}
      {chatOpen && (
        <div className="w-full glass-panel rounded-2xl p-3 animate-slide-up">
          {/* Quick prompt suggestions */}
          <div className="flex flex-wrap gap-1.5 mb-2.5">
            {QUICK_PROMPTS.map((q) => (
              <button
                key={q}
                type="button"
                onClick={() => onSendMessage(q)}
                className="text-[11px] px-2.5 py-1 rounded-full bg-white/5 hover:bg-amber-400/20 border border-white/10 hover:border-amber-400/40 text-white/80 hover:text-amber-200 transition"
              >
                {q}
              </button>
            ))}
          </div>

          <form onSubmit={handleSubmit} className="flex items-center gap-2">
            <input
              type="text"
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              placeholder="Hỏi Donald Trump bất cứ điều gì..."
              autoFocus
              className="flex-1 bg-black/30 border border-white/15 focus:border-amber-400/60 rounded-xl px-3.5 py-2.5 text-sm text-white placeholder:text-white/40 outline-none transition"
            />
            <button
              type="submit"
              disabled={!draft.trim()}
              aria-label="Send message"
              className="h-10 w-10 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:bg-white/10 disabled:text-white/30 text-[#09111e] flex items-center justify-center transition shadow-lg"
            >
              <Send className="w-4 h-4" />
            </button>
          </form>
        </div>
      )}

      {/* Main Glassmorphism Control Dock */}
      <div className="glass-panel rounded-full px-3 sm:px-5 py-2 sm:py-2.5 flex items-center gap-3 sm:gap-5 shadow-2xl">
        {/* Chat Input Toggle */}
        <button
          type="button"
          onClick={() => setChatOpen((prev) => !prev)}
          title={chatOpen ? 'Close text chat' : 'Type a message'}
          className={`h-11 w-11 rounded-full flex items-center justify-center border transition ${
            chatOpen
              ? 'bg-amber-400/20 border-amber-400/50 text-amber-300'
              : 'bg-white/5 hover:bg-white/15 border-white/15 text-white/85'
          }`}
        >
          {chatOpen ? <X className="w-5 h-5" /> : <Keyboard className="w-5 h-5" />}
        </button>

        {/* Left Audio Waveform */}
        <div className="hidden sm:flex">
          <AudioVisualizer state={state} lipSyncRef={lipSyncRef} barCount={7} />
        </div>

        {/* Center Big Microphone Button */}
        <div className="relative flex flex-col items-center">
          {(isListening || state === 'speaking') && (
            <>
              <span
                className={`absolute inset-0 rounded-full ${
                  isListening ? 'bg-emerald-400/40' : 'bg-amber-400/35'
                } animate-mic-ripple pointer-events-none`}
              />
              <span
                className={`absolute inset-0 rounded-full ${
                  isListening ? 'bg-emerald-400/30' : 'bg-amber-400/25'
                } animate-mic-ripple-delayed pointer-events-none`}
              />
            </>
          )}
          <button
            type="button"
            disabled={!sttSupported}
            onClick={() => {
              if (inputMode === 'toggle') onToggleListening();
            }}
            onPointerDown={handlePointerDown}
            onPointerUp={handlePointerUp}
            onPointerLeave={handlePointerUp}
            title={
              !sttSupported
                ? 'SpeechRecognition not supported in this browser'
                : inputMode === 'push_to_talk'
                ? 'Hold to Talk'
                : isListening
                ? 'Click to Stop & Send'
                : 'Click to Speak'
            }
            className={`relative z-10 h-14 w-14 sm:h-16 sm:w-16 rounded-full flex items-center justify-center transition-all duration-200 shadow-2xl border-2 select-none touch-none ${
              !sttSupported
                ? 'bg-white/10 border-white/15 text-white/35 cursor-not-allowed'
                : isListening
                ? 'bg-gradient-to-br from-emerald-400 to-emerald-600 border-emerald-200 text-[#071a14] scale-105'
                : state === 'speaking'
                ? 'bg-gradient-to-br from-amber-300 to-amber-500 border-amber-100 text-[#1b1202]'
                : 'bg-gradient-to-br from-[#c81e27] to-[#8f1018] hover:from-[#de2731] hover:to-[#a5141e] border-amber-300/60 text-white hover:scale-105'
            }`}
          >
            {isListening ? (
              <MicOff className="w-7 h-7" />
            ) : (
              <Mic className="w-7 h-7" />
            )}
          </button>
        </div>

        {/* Right Audio Waveform */}
        <div className="hidden sm:flex">
          <AudioVisualizer state={state} lipSyncRef={lipSyncRef} barCount={7} />
        </div>

        {/* Stop Button */}
        <button
          type="button"
          onClick={onStopAll}
          disabled={!isBusy}
          title="Stop listening / speaking"
          className={`h-11 w-11 rounded-full flex items-center justify-center border transition ${
            isBusy
              ? 'bg-red-500/25 hover:bg-red-500/40 border-red-400/50 text-red-200'
              : 'bg-white/5 border-white/10 text-white/30 cursor-not-allowed'
          }`}
        >
          <Square className="w-4 h-4 fill-current" />
        </button>
      </div>

      {/* Subtle Mode Toggle Pill under Dock */}
      <div className="flex items-center gap-2 text-[11px] text-white/60">
        <button
          type="button"
          onClick={onToggleInputMode}
          className="px-2.5 py-0.5 rounded-full bg-black/30 hover:bg-white/10 border border-white/10 transition"
        >
          Mode:{' '}
          <span className="text-amber-300 font-medium">
            {inputMode === 'toggle' ? 'Click to Toggle' : 'Hold to Talk'}
          </span>
        </button>
        <span className="hidden sm:inline text-white/35">•</span>
        <span className="hidden sm:inline">Drag to orbit · Scroll to zoom</span>
      </div>
    </div>
  );
}
