import { useCallback, useEffect, useRef, useState } from 'react';
import {
  AppSettings,
  AvatarState,
  CaptionState,
  ChatMessage,
  LipSyncData,
} from '../types';
import { DEFAULT_GLB_PATH, loadSettings, saveSettings } from '../config/defaults';
import { generateLLMReply } from '../services/llmService';
import { TTSService } from '../services/ttsService';
import { isSpeechRecognitionSupported, STTService } from '../services/sttService';
import {
  EXPRESSION_PRESETS,
  getActiveModeAtChar,
  parseSpeechScript,
} from '../services/expressionEngine';

function createInitialLipSync(): LipSyncData {
  return {
    volume: 0,
    low: 0,
    mid: 0,
    high: 0,
    isActive: false,
    wordPulse: 0,
    expressionMode: 'neutral',
  };
}

export function useLiveChat() {
  const [settings, setSettings] = useState<AppSettings>(() => loadSettings());
  const [avatarState, setAvatarState] = useState<AvatarState>('idle');
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [caption, setCaption] = useState<CaptionState>({
    speaker: null,
    text: '',
    interim: false,
    spokenCharIndex: 0,
  });
  const [errorToast, setErrorToast] = useState<string | null>(null);
  const [isDemoActive, setIsDemoActive] = useState<boolean>(false);
  const [defaultGlbAvailable, setDefaultGlbAvailable] = useState<boolean>(false);
  const [sttSupported] = useState<boolean>(() => isSpeechRecognitionSupported());

  // Mutable ref read at 60fps by Three.js useFrame without triggering React re-renders
  const lipSyncRef = useRef<LipSyncData>(createInitialLipSync());
  const ttsRef = useRef<TTSService | null>(null);
  const sttRef = useRef<STTService | null>(null);
  const llmAbortRef = useRef<AbortController | null>(null);
  const settingsRef = useRef<AppSettings>(settings);
  const messagesRef = useRef<ChatMessage[]>(messages);
  const blobUrlRef = useRef<string | null>(null);

  useEffect(() => {
    settingsRef.current = settings;
    saveSettings(settings);
  }, [settings]);

  useEffect(() => {
    messagesRef.current = messages;
  }, [messages]);

  // Initialize TTS & STT singletons once
  useEffect(() => {
    const tts = new TTSService(lipSyncRef);
    const stt = new STTService();
    ttsRef.current = tts;
    sttRef.current = stt;

    return () => {
      tts.stop();
      stt.stop(true);
      llmAbortRef.current?.abort();
      if (blobUrlRef.current) {
        URL.revokeObjectURL(blobUrlRef.current);
      }
    };
  }, []);

  // Safely check if /public/models/trump.glb actually exists and isn't Vite's HTML fallback
  useEffect(() => {
    let cancelled = false;
    const checkDefaultModel = async () => {
      try {
        const res = await fetch(DEFAULT_GLB_PATH, { method: 'HEAD' });
        if (!res.ok) return;
        const contentType = res.headers.get('content-type') || '';
        if (contentType.toLowerCase().includes('text/html')) return;
        if (!cancelled) setDefaultGlbAvailable(true);
      } catch {
        // Not available — seamlessly use built-in stylized avatar
      }
    };
    void checkDefaultModel();
    return () => {
      cancelled = true;
    };
  }, []);

  const showToast = useCallback((msg: string) => {
    setErrorToast(msg);
  }, []);

  useEffect(() => {
    if (!errorToast) return;
    const timer = window.setTimeout(() => setErrorToast(null), 5500);
    return () => window.clearTimeout(timer);
  }, [errorToast]);

  const stopAll = useCallback(() => {
    llmAbortRef.current?.abort();
    llmAbortRef.current = null;
    sttRef.current?.stop(true);
    ttsRef.current?.stop();
    lipSyncRef.current.expressionMode = 'neutral';
    setAvatarState('idle');
    setCaption((prev) => ({ ...prev, interim: false, expressionLabel: undefined }));
  }, []);

  const speakText = useCallback(
    async (rawText: string) => {
      const tts = ttsRef.current;
      if (!tts) return;
      tts.unlockAudio();

      // Parse bracketed cues like [hạ giọng xuống trầm] & sentence sentiment
      // into timed 3D facial expressions + hand gestures, stripping tags from TTS audio
      const script = parseSpeechScript(rawText);
      const initialMode = getActiveModeAtChar(script.cues, 0, 'speaking');
      lipSyncRef.current.expressionMode = initialMode;

      setAvatarState('speaking');
      setCaption({
        speaker: 'assistant',
        text: script.spokenText,
        interim: false,
        spokenCharIndex: 0,
        expressionLabel: EXPRESSION_PRESETS[initialMode].labelVi,
      });

      await tts.speak(script.spokenText, settingsRef.current.tts, {
        onStart: () => {
          setAvatarState('speaking');
        },
        onBoundary: (charIndex) => {
          const nextMode = getActiveModeAtChar(
            script.cues,
            charIndex,
            'speaking'
          );
          lipSyncRef.current.expressionMode = nextMode;
          const nextLabel = EXPRESSION_PRESETS[nextMode].labelVi;
          setCaption((prev) =>
            prev.speaker === 'assistant'
              ? {
                  ...prev,
                  spokenCharIndex: charIndex,
                  expressionLabel: nextLabel,
                }
              : prev
          );
        },
        onError: (err) => {
          showToast(
            `${err.message} — chuyển sang giọng đọc trình duyệt.`
          );
        },
        onEnd: () => {
          lipSyncRef.current.expressionMode = 'neutral';
          setAvatarState('idle');
          setCaption((prev) => ({ ...prev, expressionLabel: undefined }));
        },
      });
    },
    [showToast]
  );

  const sendMessage = useCallback(
    async (rawText: string) => {
      const trimmed = rawText.trim();
      if (!trimmed) return;

      // Cancel any ongoing activity cleanly before starting a new turn
      llmAbortRef.current?.abort();
      sttRef.current?.stop(true);
      ttsRef.current?.stop();
      ttsRef.current?.unlockAudio();

      const userMsg: ChatMessage = {
        id: `u-${Date.now()}`,
        role: 'user',
        content: trimmed,
        timestamp: Date.now(),
      };

      const nextHistory = [...messagesRef.current, userMsg];
      setMessages(nextHistory);
      setCaption({
        speaker: 'user',
        text: trimmed,
        interim: false,
        spokenCharIndex: trimmed.length,
      });
      lipSyncRef.current.expressionMode = 'think';
      setAvatarState('thinking');

      const controller = new AbortController();
      llmAbortRef.current = controller;

      try {
        const currentSettings = settingsRef.current;
        const result = await generateLLMReply(
          nextHistory,
          currentSettings.systemPrompt,
          currentSettings.llm,
          controller.signal
        );

        if (controller.signal.aborted) return;

        setIsDemoActive(result.usedDemo);

        const assistantMsg: ChatMessage = {
          id: `a-${Date.now()}`,
          role: 'assistant',
          content: result.text,
          timestamp: Date.now(),
        };
        setMessages((prev) => [...prev, assistantMsg]);

        await speakText(result.text);
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') return;
        const msg = err instanceof Error ? err.message : 'Something went wrong.';
        showToast(msg);
        setAvatarState('idle');
      } finally {
        if (llmAbortRef.current === controller) {
          llmAbortRef.current = null;
        }
      }
    },
    [showToast, speakText]
  );

  const startListening = useCallback(() => {
    const stt = sttRef.current;
    if (!stt) return;

    // Interrupt speaking/thinking immediately for natural live conversation
    llmAbortRef.current?.abort();
    ttsRef.current?.stop();
    ttsRef.current?.unlockAudio();

    const { language, inputMode, autoSend } = settingsRef.current.stt;
    let finalCaptured = '';

    stt.start(language, inputMode === 'push_to_talk', {
      onStart: () => {
        lipSyncRef.current.expressionMode = 'listen';
        setAvatarState('listening');
        setCaption({
          speaker: 'user',
          text: 'Đang lắng nghe...',
          interim: true,
          spokenCharIndex: 0,
        });
      },
      onInterim: (transcript) => {
        finalCaptured = transcript;
        setCaption({
          speaker: 'user',
          text: transcript,
          interim: true,
          spokenCharIndex: 0,
        });
      },
      onFinal: (transcript) => {
        finalCaptured = transcript;
      },
      onError: (msg) => {
        showToast(msg);
        setAvatarState('idle');
      },
      onEnd: (transcript) => {
        const spoken = (transcript || finalCaptured).trim();
        if (spoken && autoSend) {
          void sendMessage(spoken);
        } else if (!spoken) {
          setAvatarState('idle');
          setCaption((prev) => (prev.interim ? { speaker: null, text: '', interim: false, spokenCharIndex: 0 } : prev));
        } else {
          setAvatarState('idle');
        }
      },
    });
  }, [sendMessage, showToast]);

  const stopListening = useCallback(() => {
    sttRef.current?.stop(false);
  }, []);

  const toggleListening = useCallback(() => {
    if (avatarState === 'listening') {
      stopListening();
    } else {
      startListening();
    }
  }, [avatarState, startListening, stopListening]);

  const testVoice = useCallback(() => {
    void speakText(
      '[cười tự tin] Tin tôi đi, hệ thống biểu cảm 3D và cử chỉ tay chân mới cực kỳ tuyệt vời — chưa từng có thứ gì như thế này trong lịch sử! [giơ tay ra hiệu dừng lại] Không ai làm đẹp hơn chúng ta đâu, mấy tờ Fake News cứ mà ghen tị! [giơ nắm đấm] Hãy cùng chiến thắng lớn. Rất lớn!'
    );
  }, [speakText]);

  const uploadCustomGlb = useCallback((file: File) => {
    if (blobUrlRef.current) {
      URL.revokeObjectURL(blobUrlRef.current);
    }
    const url = URL.createObjectURL(file);
    blobUrlRef.current = url;
    setSettings((prev) => ({
      ...prev,
      avatar: {
        ...prev.avatar,
        useCustomModel: true,
        customModelUrl: url,
        customModelName: file.name,
      },
    }));
  }, []);

  const clearCustomGlb = useCallback(() => {
    if (blobUrlRef.current) {
      URL.revokeObjectURL(blobUrlRef.current);
      blobUrlRef.current = null;
    }
    setSettings((prev) => ({
      ...prev,
      avatar: {
        ...prev.avatar,
        customModelUrl: null,
        customModelName: null,
      },
    }));
  }, []);

  const clearHistory = useCallback(() => {
    setMessages([]);
    setCaption({
      speaker: null,
      text: '',
      interim: false,
      spokenCharIndex: 0,
    });
  }, []);

  return {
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
  };
}
