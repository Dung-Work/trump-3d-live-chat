import { AvatarState, CaptionState } from '../types';

interface CaptionOverlayProps {
  caption: CaptionState;
  state: AvatarState;
  visible: boolean;
}

export function CaptionOverlay({ caption, state, visible }: CaptionOverlayProps) {
  if (!visible || (!caption.text && state !== 'thinking')) return null;

  const isAssistant = caption.speaker === 'assistant';
  const showThinking = state === 'thinking';

  // Highlight spoken words smoothly for assistant replies
  const renderHighlightedText = () => {
    if (!isAssistant || caption.spokenCharIndex <= 0) {
      return <span className="text-white/95">{caption.text}</span>;
    }
    const split = Math.min(caption.text.length, caption.spokenCharIndex + 12);
    const spoken = caption.text.slice(0, split);
    const remaining = caption.text.slice(split);
    return (
      <>
        <span className="text-amber-300 font-medium">{spoken}</span>
        <span className="text-white/65">{remaining}</span>
      </>
    );
  };

  return (
    <div className="pointer-events-auto w-full max-w-[min(94vw,720px)] animate-fade-in">
      <div className="glass-panel rounded-2xl px-4 py-2.5 sm:px-5 sm:py-3 text-center border border-white/15 shadow-2xl">
        {showThinking ? (
          <div className="flex items-center justify-center gap-2 text-sm sm:text-base text-sky-200">
            <span className="inline-flex gap-1">
              <span className="h-2 w-2 rounded-full bg-amber-400 animate-bounce [animation-delay:-0.3s]" />
              <span className="h-2 w-2 rounded-full bg-amber-400 animate-bounce [animation-delay:-0.15s]" />
              <span className="h-2 w-2 rounded-full bg-amber-400 animate-bounce" />
            </span>
            <span className="font-medium tracking-wide">
              Đang nghĩ một câu trả lời cực kỳ đỉnh...
            </span>
          </div>
        ) : (
          <div className="flex flex-col items-center gap-1">
            <div className="flex items-center gap-2">
              <span
                className={`text-[10px] uppercase tracking-[0.2em] font-semibold ${
                  isAssistant ? 'text-amber-400' : 'text-emerald-400'
                }`}
              >
                {isAssistant ? 'Donald Trump' : caption.interim ? 'Đang nghe bạn nói' : 'Bạn'}
              </span>
              {isAssistant && caption.expressionLabel && (
                <span className="text-[9px] px-2 py-0.5 rounded-full bg-amber-400/15 border border-amber-300/35 text-amber-200 font-medium tracking-wide">
                  {caption.expressionLabel}
                </span>
              )}
            </div>
            <p className="text-xs sm:text-sm md:text-base leading-relaxed max-h-[18vh] sm:max-h-28 overflow-y-auto pr-1">
              {renderHighlightedText()}
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
