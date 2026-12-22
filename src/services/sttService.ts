/**
 * Minimal cross-browser TypeScript definitions for the Web Speech API
 */
interface SpeechRecognitionAlternativeLike {
  transcript: string;
  confidence: number;
}

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  length: number;
  [index: number]: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionResultListLike {
  length: number;
  [index: number]: SpeechRecognitionResultLike;
}

interface SpeechRecognitionEventLike extends Event {
  resultIndex: number;
  results: SpeechRecognitionResultListLike;
}

interface SpeechRecognitionErrorEventLike extends Event {
  error: string;
  message?: string;
}

interface SpeechRecognitionLike extends EventTarget {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  onstart: (() => void) | null;
  onend: (() => void) | null;
  onerror: ((event: SpeechRecognitionErrorEventLike) => void) | null;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

type SpeechRecognitionCtor = new () => SpeechRecognitionLike;

function getSpeechRecognitionCtor(): SpeechRecognitionCtor | null {
  if (typeof window === 'undefined') return null;
  const win = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return win.SpeechRecognition || win.webkitSpeechRecognition || null;
}

export function isSpeechRecognitionSupported(): boolean {
  return getSpeechRecognitionCtor() !== null;
}

export interface STTCallbacks {
  onStart?: () => void;
  onInterim?: (transcript: string) => void;
  onFinal?: (transcript: string) => void;
  onEnd?: (finalTranscript: string) => void;
  onError?: (message: string) => void;
}

export class STTService {
  private recognition: SpeechRecognitionLike | null = null;
  private isListening = false;
  private accumulatedFinal = '';
  private latestInterim = '';

  public start(
    language: string,
    continuous: boolean,
    callbacks: STTCallbacks
  ): boolean {
    const Ctor = getSpeechRecognitionCtor();
    if (!Ctor) {
      callbacks.onError?.(
        'Speech Recognition is not supported in this browser. Please use Chrome/Edge or type in the chat box.'
      );
      return false;
    }

    this.stop(true);
    this.accumulatedFinal = '';
    this.latestInterim = '';

    const rec = new Ctor();
    rec.lang = language || 'en-US';
    rec.continuous = continuous;
    rec.interimResults = true;
    rec.maxAlternatives = 1;

    rec.onstart = () => {
      this.isListening = true;
      callbacks.onStart?.();
    };

    rec.onresult = (event: SpeechRecognitionEventLike) => {
      let interim = '';
      let finalChunk = '';
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const result = event.results[i];
        const text = result[0]?.transcript ?? '';
        if (result.isFinal) {
          finalChunk += text;
        } else {
          interim += text;
        }
      }
      if (finalChunk) {
        this.accumulatedFinal = `${this.accumulatedFinal} ${finalChunk}`.trim();
        callbacks.onFinal?.(this.accumulatedFinal);
      }
      this.latestInterim = interim.trim();
      const combined = `${this.accumulatedFinal} ${this.latestInterim}`.trim();
      if (combined) {
        callbacks.onInterim?.(combined);
      }
    };

    rec.onerror = (event: SpeechRecognitionErrorEventLike) => {
      if (event.error === 'no-speech' || event.error === 'aborted') {
        return;
      }
      if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
        callbacks.onError?.(
          'Microphone permission denied. Please allow microphone access in your browser.'
        );
      } else {
        callbacks.onError?.(`Microphone error: ${event.error}`);
      }
    };

    rec.onend = () => {
      this.isListening = false;
      const resultText = `${this.accumulatedFinal} ${this.latestInterim}`.trim();
      this.recognition = null;
      callbacks.onEnd?.(resultText);
    };

    this.recognition = rec;
    try {
      rec.start();
      return true;
    } catch {
      this.recognition = null;
      this.isListening = false;
      callbacks.onError?.('Could not start microphone recognition.');
      return false;
    }
  }

  public stop(abort = false): void {
    const rec = this.recognition;
    if (!rec) return;
    this.isListening = false;
    try {
      if (abort) {
        rec.abort();
      } else {
        rec.stop();
      }
    } catch {
      // Already stopped
    }
    if (abort) {
      this.recognition = null;
    }
  }

  public get active(): boolean {
    return this.isListening;
  }
}
