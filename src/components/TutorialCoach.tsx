import { useEffect, useState } from 'react';

type Rect = { left: number; top: number; width: number; height: number };

export default function TutorialCoach({
  step,
  total,
  targetId,
  app,
  directive,
  onSkip,
  onExit,
}: {
  step: number;
  total: number;
  targetId: string;
  app: string;
  directive: string;
  onSkip: () => void;
  onExit: () => void;
}) {
  const [rect, setRect] = useState<Rect | null>(null);

  useEffect(() => {
    let frame = 0;
    const measure = () => {
      const element = document.querySelector(`[data-tutorial-target="${targetId}"]`);
      if (element) {
        const box = element.getBoundingClientRect();
        setRect({ left: box.left, top: box.top, width: box.width, height: box.height });
      } else {
        setRect(null);
      }
      frame = window.requestAnimationFrame(measure);
    };
    measure();
    return () => window.cancelAnimationFrame(frame);
  }, [targetId]);

  const cardWidth = 236;
  const cardLeft = rect
    ? rect.left + rect.width + cardWidth + 24 < window.innerWidth
      ? rect.left + rect.width + 12
      : Math.max(8, rect.left - cardWidth - 12)
    : 16;
  const cardTop = rect ? Math.max(8, Math.min(rect.top, window.innerHeight - 150)) : 56;
  const bracketStyle = rect
    ? { left: rect.left - 6, top: rect.top - 6, width: rect.width + 12, height: rect.height + 12 }
    : undefined;

  return (
    <div className="tutorial-coach" aria-live="polite">
      {rect && (
        <div className="tutorial-bracket" style={bracketStyle}>
          <i className="bracket tl" /><i className="bracket tr" /><i className="bracket bl" /><i className="bracket br" />
        </div>
      )}
      <div className="tutorial-directive" style={{ left: cardLeft, top: cardTop, width: cardWidth }}>
        <p className="eyebrow">STEP {step + 1}/{total} // {app.toUpperCase()}</p>
        <p>{directive}</p>
        <div className="button-row">
          <button className="button" onClick={onSkip} type="button">Skip Step &gt;&gt;</button>
          <button className="button button-danger" onClick={onExit} type="button">Exit Tutorial</button>
        </div>
      </div>
    </div>
  );
}
