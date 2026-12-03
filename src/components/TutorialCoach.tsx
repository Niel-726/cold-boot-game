import { useEffect, useRef, useState } from 'react';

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
  const rectRef = useRef<Rect | null>(null);
  const reticleRef = useRef<HTMLDivElement>(null);

  // Measure the live target once it mounts, then refresh on scroll/resize instead of every frame.
  useEffect(() => {
    let frame = 0;
    let found = false;
    const measure = () => {
      const element = document.querySelector(`[data-tutorial-target="${targetId}"]`);
      if (!element) {
        rectRef.current = null;
        setRect(null);
        return;
      }
      const box = element.getBoundingClientRect();
      const next = { left: box.left, top: box.top, width: box.width, height: box.height };
      rectRef.current = next;
      setRect(next);
      found = true;
    };
    const poll = () => {
      if (found) return;
      measure();
      frame = window.requestAnimationFrame(poll);
    };
    measure();
    if (!found) frame = window.requestAnimationFrame(poll);
    const refresh = () => measure();
    window.addEventListener('resize', refresh);
    window.addEventListener('scroll', refresh, true);
    return () => {
      window.cancelAnimationFrame(frame);
      window.removeEventListener('resize', refresh);
      window.removeEventListener('scroll', refresh, true);
    };
  }, [targetId]);

  // Keep the native cursor; this halo follows the pointer and snaps green near the target.
  useEffect(() => {
    const reticle = reticleRef.current;
    if (!reticle) return;
    const onMove = (event: PointerEvent) => {
      reticle.style.transform = `translate3d(${event.clientX}px, ${event.clientY}px, 0)`;
      reticle.classList.add('visible');
      const target = rectRef.current;
      const near = target
        ? Math.hypot(
          event.clientX - (target.left + target.width / 2),
          event.clientY - (target.top + target.height / 2),
        ) < Math.max(48, Math.min(110, Math.max(target.width, target.height) * 0.75))
        : false;
      reticle.classList.toggle('near', near);
    };
    window.addEventListener('pointermove', onMove, { passive: true });
    return () => window.removeEventListener('pointermove', onMove);
  }, []);

  const cardWidth = 236;
  const cardLeftFallback = Math.max(184, window.innerWidth - cardWidth - 20);
  const cardLeft = rect
    ? rect.left + rect.width + cardWidth + 24 < window.innerWidth
      ? rect.left + rect.width + 12
      : Math.max(8, rect.left - cardWidth - 12)
    : cardLeftFallback;
  const cardTop = rect ? Math.max(8, Math.min(rect.top, window.innerHeight - 150)) : 56;
  const bracketStyle = rect
    ? { left: rect.left - 6, top: rect.top - 6, width: rect.width + 12, height: rect.height + 12 }
    : undefined;

  return (
    <div className="tutorial-coach" aria-live="polite">
      <div aria-hidden="true" className="tutorial-reticle" ref={reticleRef} />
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
