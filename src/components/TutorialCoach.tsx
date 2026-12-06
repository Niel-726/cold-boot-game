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

  // Measure the live target, then re-measure whenever the DOM changes (app or step switches)
  // and on scroll/resize. A same-value guard keeps the observer from looping on our own render.
  useEffect(() => {
    let frame = 0;
    let found = false;
    const measure = () => {
      const element = document.querySelector(`[data-tutorial-target="${targetId}"]`);
      const box = element?.getBoundingClientRect();
      const next = box
        ? { left: box.left, top: box.top, width: box.width, height: box.height }
        : null;
      if (!next) found = false;
      const previous = rectRef.current;
      if (
        next?.left === previous?.left &&
        next?.top === previous?.top &&
        next?.width === previous?.width &&
        next?.height === previous?.height
      ) return;
      rectRef.current = next;
      setRect(next);
    };
    const tick = () => {
      frame = 0;
      measure();
      if (!found) frame = window.requestAnimationFrame(tick);
    };
    const schedule = () => {
      if (!frame) frame = window.requestAnimationFrame(tick);
    };
    measure();
    found = rectRef.current !== null;
    if (!found) schedule();
    const observer = new MutationObserver(schedule);
    observer.observe(document.body, { childList: true, subtree: true });
    window.addEventListener('resize', schedule);
    window.addEventListener('scroll', schedule, true);
    return () => {
      window.cancelAnimationFrame(frame);
      observer.disconnect();
      window.removeEventListener('resize', schedule);
      window.removeEventListener('scroll', schedule, true);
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
      <div className="tutorial-directive">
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
