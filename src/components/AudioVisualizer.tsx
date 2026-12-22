import { useEffect, useRef } from 'react';
import { AvatarState, LipSyncData } from '../types';

interface AudioVisualizerProps {
  state: AvatarState;
  lipSyncRef: { current: LipSyncData };
  barCount?: number;
}

/**
 * Lightweight 60fps audio waveform visualizer driven directly by lipSyncRef
 * (DOM style updates via rAF — zero React re-renders).
 */
export function AudioVisualizer({
  state,
  lipSyncRef,
  barCount = 9,
}: AudioVisualizerProps) {
  const barRefs = useRef<Array<HTMLSpanElement | null>>([]);

  useEffect(() => {
    let rafId = 0;
    const render = () => {
      const now = performance.now() / 1000;
      const vol = lipSyncRef.current.volume;
      const active = state === 'speaking' || state === 'listening';

      for (let i = 0; i < barCount; i++) {
        const el = barRefs.current[i];
        if (!el) continue;
        const centerDist = Math.abs(i - (barCount - 1) / 2) / (barCount / 2);
        const envelope = 1 - centerDist * 0.55;

        let heightPct = 18;
        if (state === 'speaking') {
          const wave = 0.55 + 0.45 * Math.sin(now * 14 + i * 0.85);
          heightPct = 18 + Math.min(1, vol * 1.15) * wave * envelope * 82;
        } else if (state === 'listening') {
          const wave = 0.5 + 0.5 * Math.sin(now * 8.5 + i * 0.7);
          heightPct = 22 + wave * envelope * 68;
        } else if (state === 'thinking') {
          const wave = 0.5 + 0.5 * Math.sin(now * 4 + i * 0.65);
          heightPct = 20 + wave * 34;
        }

        el.style.height = `${Math.round(heightPct)}%`;
        el.style.opacity = active ? '1' : state === 'thinking' ? '0.8' : '0.45';
      }

      rafId = requestAnimationFrame(render);
    };
    rafId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(rafId);
  }, [state, lipSyncRef, barCount]);

  const barColor =
    state === 'listening'
      ? 'bg-emerald-400'
      : state === 'speaking'
      ? 'bg-amber-400'
      : state === 'thinking'
      ? 'bg-sky-400'
      : 'bg-white/40';

  return (
    <div className="flex items-center justify-center gap-[3px] h-7 w-16">
      {Array.from({ length: barCount }).map((_, idx) => (
        <span
          key={idx}
          ref={(el) => {
            barRefs.current[idx] = el;
          }}
          className={`w-[3px] rounded-full transition-colors duration-200 ${barColor}`}
          style={{ height: '18%' }}
        />
      ))}
    </div>
  );
}
