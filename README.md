# 3D AI Donald Trump Live Chat

Interactive full-screen 3D web application for live voice & text conversation with a stylized 3D Donald Trump avatar featuring real-time lip-sync, expressive gestures, and configurable OpenAI-compatible LLM & TTS backends.

## Quick Start

```bash
npm install
npm run dev
```

Open `http://localhost:5173` in Chrome or Edge (recommended for Web Speech API microphone support).

## Features
- **3D Studio Stage (`StudioScene.tsx`)**: 3-point studio lighting, minimalist Oval Office / press briefing backdrop, presidential podium with dual microphones, and contact shadows.
- **Stylized 3D Fallback Avatar (`StylizedTrump.tsx`)**: Built-in navy suit, long red tie, golden pompadour hair, blinking eyes, expressive eyebrows, articulated jaw/mouth lip-sync, and gestures (`idle`, `listening`, `thinking`, `speaking`).
- **Live GLB / VRM Support (`LoadedGlbAvatar.tsx`)**: Auto-loads `public/models/trump.glb` if present, or swap any `.glb` / `.vrm` live from **Settings → Avatar & Prompt**. Supports ARKit, Ready Player Me, VRM morph targets, and bone-based jaw/head fallback.
- **Dual TTS & Real-Time Lip-Sync (`ttsService.ts`)**:
  - **Custom Audio API**: ElevenLabs, OpenAI TTS, or custom local TTS server decoded via Web Audio API + `AnalyserNode` (live RMS volume & FFT low/mid/high energy bands).
  - **Browser TTS Fallback**: `window.speechSynthesis` with `onboundary`-driven pseudo lip-sync envelopes.
- **Voice Input (`sttService.ts`)**: Click-to-Toggle and Push-to-Talk via Web Speech API, plus text chat input and quick prompt chips.
- **LLM Integration (`llmService.ts`)**: OpenAI-compatible `/chat/completions` endpoint (OpenAI, Groq, OpenRouter, Ollama Local), editable System Prompt, and built-in Demo Mode when no API key is provided.

## Replacing with a Real `trump.glb` Model
1. Place your rigged `.glb` (or `.vrm`) file at `public/models/trump.glb`.
2. Refresh the page — the app detects the file automatically (or upload it temporarily from **Settings → Avatar & Prompt**).
3. Adjust **Scale** and **Height** sliders in Settings if needed.
