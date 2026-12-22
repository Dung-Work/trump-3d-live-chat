import { LipSyncData, TTSSettings } from '../types';

export interface SpeakCallbacks {
  onStart?: () => void;
  onEnd?: () => void;
  onError?: (error: Error) => void;
  onBoundary?: (charIndex: number) => void;
}

/**
 * Dual-mode TTS & Real-Time Lip-Sync Engine:
 * - Mode 1 (custom_api): Fetches audio blob (ElevenLabs, OpenAI TTS, or custom server),
 *   decodes via Web Audio API, plays through AnalyserNode to extract live volume &
 *   frequency band energy (low/mid/high) at 60fps.
 * - Mode 2 (browser): Uses window.speechSynthesis with onboundary-driven pseudo lip-sync
 *   envelopes so mouth and head animations match every spoken word naturally.
 */
export class TTSService {
  private audioContext: AudioContext | null = null;
  private analyser: AnalyserNode | null = null;
  private sourceNode: AudioBufferSourceNode | null = null;
  private freqData: Uint8Array<ArrayBuffer> | null = null;
  private timeData: Uint8Array<ArrayBuffer> | null = null;
  private rafId: number | null = null;
  private fetchController: AbortController | null = null;
  private keepAliveInterval: number | null = null;
  private pseudoActive = false;
  private pseudoImpulse = 0;
  private pseudoLastBoundary = 0;
  private pseudoStartTime = 0;
  private currentStopToken = 0;
  private lipSyncRef: { current: LipSyncData };

  constructor(lipSyncRef: { current: LipSyncData }) {
    this.lipSyncRef = lipSyncRef;
  }

  private ensureAudioContext(): AudioContext {
    if (!this.audioContext) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext })
          .webkitAudioContext;
      this.audioContext = new AudioCtx();
    }
    if (this.audioContext.state === 'suspended') {
      void this.audioContext.resume();
    }
    if (!this.analyser) {
      this.analyser = this.audioContext.createAnalyser();
      this.analyser.fftSize = 512;
      this.analyser.smoothingTimeConstant = 0.62;
      this.freqData = new Uint8Array(
        new ArrayBuffer(this.analyser.frequencyBinCount)
      );
      this.timeData = new Uint8Array(new ArrayBuffer(this.analyser.fftSize));
      this.analyser.connect(this.audioContext.destination);
    }
    return this.audioContext;
  }

  public unlockAudio(): void {
    try {
      this.ensureAudioContext();
    } catch {
      // Ignore if browser blocks audio before user gesture
    }
  }

  private resetLipSync(): void {
    this.lipSyncRef.current.volume = 0;
    this.lipSyncRef.current.low = 0;
    this.lipSyncRef.current.mid = 0;
    this.lipSyncRef.current.high = 0;
    this.lipSyncRef.current.isActive = false;
  }

  public stop(): void {
    this.currentStopToken += 1;

    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }

    if (this.fetchController) {
      this.fetchController.abort();
      this.fetchController = null;
    }

    if (this.sourceNode) {
      try {
        this.sourceNode.onended = null;
        this.sourceNode.stop();
        this.sourceNode.disconnect();
      } catch {
        // Already stopped
      }
      this.sourceNode = null;
    }

    if (this.keepAliveInterval !== null) {
      window.clearInterval(this.keepAliveInterval);
      this.keepAliveInterval = null;
    }

    this.pseudoActive = false;
    this.pseudoImpulse = 0;

    if ('speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // Ignore browser quirks
      }
    }

    this.resetLipSync();
  }

  public async speak(
    text: string,
    settings: TTSSettings,
    callbacks: SpeakCallbacks = {}
  ): Promise<void> {
    this.stop();
    const token = this.currentStopToken;
    const cleaned = text.trim();
    if (!cleaned) {
      callbacks.onEnd?.();
      return;
    }

    if (settings.mode === 'custom_api' && settings.endpointUrl.trim()) {
      try {
        await this.speakViaCustomApi(cleaned, settings, token, callbacks);
        return;
      } catch (err) {
        if (token !== this.currentStopToken) return;
        // Inform caller then seamlessly fall back to browser TTS so the avatar still speaks
        const error =
          err instanceof Error
            ? err
            : new Error('Custom TTS request failed.');
        callbacks.onError?.(error);
        this.speakViaBrowser(cleaned, settings, token, callbacks);
        return;
      }
    }

    this.speakViaBrowser(cleaned, settings, token, callbacks);
  }

  private async fetchAudioBlob(
    text: string,
    settings: TTSSettings,
    signal: AbortSignal
  ): Promise<Blob> {
    let url = settings.endpointUrl.trim();
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
    };
    let body: Record<string, unknown>;

    if (settings.providerPreset === 'elevenlabs') {
      const voiceId = settings.voiceId.trim() || 'pNInz6obpgDQGcFmaJgB';
      url = url.replace('{voiceId}', encodeURIComponent(voiceId));
      if (settings.apiKey.trim()) {
        headers['xi-api-key'] = settings.apiKey.trim();
      }
      headers['Accept'] = 'audio/mpeg';
      body = {
        text,
        model_id: settings.model.trim() || 'eleven_turbo_v2_5',
        voice_settings: {
          stability: 0.45,
          similarity_boost: 0.8,
          style: 0.55,
          use_speaker_boost: true,
        },
      };
    } else if (settings.providerPreset === 'openai_tts') {
      if (settings.apiKey.trim()) {
        headers['Authorization'] = `Bearer ${settings.apiKey.trim()}`;
      }
      body = {
        model: settings.model.trim() || 'tts-1',
        input: text,
        voice: settings.voiceId.trim() || 'onyx',
        speed: Math.min(4.0, Math.max(0.25, settings.rate)),
        response_format: 'mp3',
      };
    } else {
      if (settings.apiKey.trim()) {
        headers['Authorization'] = `Bearer ${settings.apiKey.trim()}`;
      }
      body = {
        text,
        voice: settings.voiceId.trim() || undefined,
        model: settings.model.trim() || undefined,
        rate: settings.rate,
        pitch: settings.pitch,
      };
    }

    const res = await fetch(url, {
      method: 'POST',
      headers,
      body: JSON.stringify(body),
      signal,
    });

    if (!res.ok) {
      let detail = `${res.status} ${res.statusText}`;
      try {
        const textBody = await res.text();
        if (textBody) detail = `${detail} — ${textBody.slice(0, 140)}`;
      } catch {
        // Ignore
      }
      throw new Error(`TTS API Error: ${detail}`);
    }

    return await res.blob();
  }

  private async speakViaCustomApi(
    text: string,
    settings: TTSSettings,
    token: number,
    callbacks: SpeakCallbacks
  ): Promise<void> {
    this.fetchController = new AbortController();
    const blob = await this.fetchAudioBlob(
      text,
      settings,
      this.fetchController.signal
    );
    if (token !== this.currentStopToken) return;

    const arrayBuffer = await blob.arrayBuffer();
    if (token !== this.currentStopToken) return;

    const ctx = this.ensureAudioContext();
    const audioBuffer = await ctx.decodeAudioData(arrayBuffer);
    if (token !== this.currentStopToken) return;

    const source = ctx.createBufferSource();
    source.buffer = audioBuffer;

    // Optional gain node for user-configured volume
    const gainNode = ctx.createGain();
    gainNode.gain.value = Math.min(1, Math.max(0, settings.volume));
    source.connect(gainNode);
    gainNode.connect(this.analyser!);

    this.sourceNode = source;
    const durationMs = Math.max(100, audioBuffer.duration * 1000);
    const startTime = performance.now();

    source.onended = () => {
      if (token !== this.currentStopToken) return;
      if (this.rafId !== null) {
        cancelAnimationFrame(this.rafId);
        this.rafId = null;
      }
      this.sourceNode = null;
      this.resetLipSync();
      callbacks.onBoundary?.(text.length);
      callbacks.onEnd?.();
    };

    callbacks.onStart?.();
    this.lipSyncRef.current.isActive = true;
    source.start(0);

    // Real-time Web Audio API AnalyserNode loop (60fps)
    const analyzeLoop = () => {
      if (
        token !== this.currentStopToken ||
        !this.analyser ||
        !this.freqData ||
        !this.timeData
      ) {
        return;
      }

      this.analyser.getByteTimeDomainData(this.timeData);
      this.analyser.getByteFrequencyData(this.freqData);

      // Compute RMS amplitude from time-domain waveform
      let sumSquares = 0;
      for (let i = 0; i < this.timeData.length; i++) {
        const normalized = (this.timeData[i] - 128) / 128;
        sumSquares += normalized * normalized;
      }
      const rms = Math.sqrt(sumSquares / this.timeData.length);
      const targetVol = Math.min(1, Math.max(0, (rms - 0.015) * 4.4));

      // Split FFT spectrum into voice-relevant bands
      const binHz = ctx.sampleRate / this.analyser.fftSize;
      const bandAvg = (minHz: number, maxHz: number) => {
        const start = Math.max(0, Math.floor(minHz / binHz));
        const end = Math.min(
          this.freqData!.length - 1,
          Math.ceil(maxHz / binHz)
        );
        if (end <= start) return 0;
        let total = 0;
        for (let i = start; i <= end; i++) {
          total += this.freqData![i];
        }
        return total / ((end - start + 1) * 255);
      };

      const lowTarget = Math.min(1, bandAvg(85, 550) * 2.1);
      const midTarget = Math.min(1, bandAvg(550, 1800) * 2.4);
      const highTarget = Math.min(1, bandAvg(1800, 4800) * 2.8);

      const data = this.lipSyncRef.current;
      // Fast attack, smooth natural release
      const volSmooth = targetVol > data.volume ? 0.55 : 0.25;
      data.volume += (targetVol - data.volume) * volSmooth;
      data.low += (lowTarget - data.low) * 0.45;
      data.mid += (midTarget - data.mid) * 0.45;
      data.high += (highTarget - data.high) * 0.45;
      data.isActive = true;

      if (targetVol > 0.52) {
        data.wordPulse = performance.now();
      }

      // Approximate live caption progress for audio buffer playback
      const progress = Math.min(1, (performance.now() - startTime) / durationMs);
      callbacks.onBoundary?.(Math.floor(progress * text.length));

      this.rafId = requestAnimationFrame(analyzeLoop);
    };

    this.rafId = requestAnimationFrame(analyzeLoop);
  }

  private speakViaBrowser(
    text: string,
    settings: TTSSettings,
    token: number,
    callbacks: SpeakCallbacks
  ): void {
    if (!('speechSynthesis' in window)) {
      callbacks.onError?.(
        new Error('Browser does not support SpeechSynthesis.')
      );
      callbacks.onEnd?.();
      return;
    }

    const utterance = new SpeechSynthesisUtterance(text);
    const voices = window.speechSynthesis.getVoices();
    const chosenVoice = this.pickBestVoice(voices, settings.browserVoiceURI, text);
    if (chosenVoice) {
      utterance.voice = chosenVoice;
      utterance.lang = chosenVoice.lang;
    } else {
      utterance.lang = 'en-US';
    }

    utterance.rate = Math.min(1.6, Math.max(0.6, settings.rate));
    utterance.pitch = Math.min(1.5, Math.max(0.5, settings.pitch));
    utterance.volume = Math.min(1, Math.max(0, settings.volume));

    const startPseudoLoop = () => {
      this.pseudoActive = true;
      this.pseudoStartTime = performance.now();
      this.pseudoLastBoundary = this.pseudoStartTime;
      this.pseudoImpulse = 0.85;
      this.lipSyncRef.current.isActive = true;
      this.lipSyncRef.current.wordPulse = this.pseudoStartTime;

      const step = () => {
        if (!this.pseudoActive || token !== this.currentStopToken) return;
        const now = performance.now();
        const sinceBoundary = now - this.pseudoLastBoundary;
        const elapsed = (now - this.pseudoStartTime) / 1000;

        // Natural syllable cadence between word boundaries
        const syllableWave =
          0.5 +
          0.32 * Math.sin(elapsed * 16.5) +
          0.18 * Math.sin(elapsed * 27.3 + 0.9);

        // If onboundary fires regularly, decay tightly between words for crisp lip-sync
        const boundaryBoost =
          sinceBoundary < 260
            ? Math.max(0, 1 - sinceBoundary / 260)
            : 0.45 * syllableWave;

        this.pseudoImpulse *= 0.86;
        const targetVolume = Math.min(
          1,
          Math.max(0, boundaryBoost * 0.65 + this.pseudoImpulse * 0.55)
        );
        const lowTarget = Math.min(
          1,
          targetVolume * (0.78 + 0.22 * Math.sin(elapsed * 11.2))
        );
        const midTarget = Math.min(
          1,
          targetVolume * (0.55 + 0.35 * Math.cos(elapsed * 9.7))
        );
        const highTarget = Math.min(
          1,
          targetVolume * (0.35 + 0.45 * Math.abs(Math.sin(elapsed * 14.3)))
        );

        const data = this.lipSyncRef.current;
        data.volume += (targetVolume - data.volume) * 0.48;
        data.low += (lowTarget - data.low) * 0.45;
        data.mid += (midTarget - data.mid) * 0.42;
        data.high += (highTarget - data.high) * 0.42;
        data.isActive = true;

        this.rafId = requestAnimationFrame(step);
      };
      this.rafId = requestAnimationFrame(step);
    };

    utterance.onstart = () => {
      if (token !== this.currentStopToken) return;
      callbacks.onStart?.();
      startPseudoLoop();

      // Chrome bug workaround: pause/resume every 10s to prevent silent cutoffs
      this.keepAliveInterval = window.setInterval(() => {
        if (window.speechSynthesis.speaking && !window.speechSynthesis.paused) {
          window.speechSynthesis.pause();
          window.speechSynthesis.resume();
        }
      }, 10000);
    };

    utterance.onboundary = (event) => {
      if (token !== this.currentStopToken) return;
      this.pseudoLastBoundary = performance.now();
      this.lipSyncRef.current.wordPulse = this.pseudoLastBoundary;
      // Vary impulse slightly by word length so longer words open wider
      const len = event.charLength || 4;
      this.pseudoImpulse = Math.min(1, 0.58 + (len % 5) * 0.09);
      callbacks.onBoundary?.(event.charIndex);
    };

    const finish = () => {
      if (token !== this.currentStopToken) return;
      this.pseudoActive = false;
      if (this.rafId !== null) {
        cancelAnimationFrame(this.rafId);
        this.rafId = null;
      }
      if (this.keepAliveInterval !== null) {
        window.clearInterval(this.keepAliveInterval);
        this.keepAliveInterval = null;
      }
      this.resetLipSync();
      callbacks.onBoundary?.(text.length);
      callbacks.onEnd?.();
    };

    utterance.onend = finish;
    utterance.onerror = (e) => {
      if (e.error !== 'interrupted' && e.error !== 'canceled') {
        callbacks.onError?.(new Error(`SpeechSynthesis error: ${e.error}`));
      }
      finish();
    };

    window.speechSynthesis.speak(utterance);
  }

  private pickBestVoice(
    voices: SpeechSynthesisVoice[],
    preferredURI: string,
    text: string
  ): SpeechSynthesisVoice | null {
    if (!voices.length) return null;

    if (preferredURI) {
      const exact = voices.find((v) => v.voiceURI === preferredURI);
      if (exact) return exact;
    }

    const isVietnamese =
      /[ăâđêôơưàáảãạằắẳẵặầấẩẫậèéẻẽẹềếểễệìíỉĩịòóỏõọồốổỗộờớởỡợùúủũụừứửữựỳýỷỹỵ]/i.test(
        text
      );

    if (isVietnamese) {
      const viVoices = voices.filter((v) =>
        v.lang.toLowerCase().startsWith('vi')
      );
      if (viVoices.length) {
        const preferredViMale = [
          'namminh',
          'nam minh',
          'microsoft namminh',
          'an',
          'male',
          'minh',
        ];
        for (const target of preferredViMale) {
          const match = viVoices.find((v) =>
            v.name.toLowerCase().includes(target)
          );
          if (match) return match;
        }
        return viVoices[0];
      }
      return voices[0];
    }

    // Prefer commanding male English voices that fit the Trump persona
    const preferredNames = [
      'Microsoft David',
      'Microsoft Mark',
      'Microsoft George',
      'Google US English',
      'Daniel',
      'Alex',
      'Fred',
      'Arthur',
      'Aaron',
    ];

    for (const target of preferredNames) {
      const match = voices.find(
        (v) =>
          v.name.toLowerCase().includes(target.toLowerCase()) &&
          v.lang.toLowerCase().startsWith('en')
      );
      if (match) return match;
    }

    return (
      voices.find((v) => v.lang === 'en-US') ??
      voices.find((v) => v.lang.toLowerCase().startsWith('en')) ??
      voices[0]
    );
  }
}

export function getAvailableBrowserVoices(): SpeechSynthesisVoice[] {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    return [];
  }
  return window.speechSynthesis.getVoices();
}
