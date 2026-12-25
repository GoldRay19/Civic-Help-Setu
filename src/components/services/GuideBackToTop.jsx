import { useEffect, useState } from 'react';

/** Keyboard-accessible return-to-top control for long service guide pages. */
export default function GuideBackToTop() {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    let frame = 0;
    const update = () => {
      if (frame) cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => setVisible(window.scrollY > 520));
    };
    update();
    window.addEventListener('scroll', update, { passive: true });
    return () => {
      window.removeEventListener('scroll', update);
      if (frame) cancelAnimationFrame(frame);
    };
  }, []);

  const returnToTop = () => {
    const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    window.scrollTo({ top: 0, behavior: reducedMotion ? 'auto' : 'smooth' });
    document.getElementById('service-guide-title')?.focus?.({ preventScroll: true });
  };

  if (!visible) return null;
  return (
    <button
      type="button"
      className="guide-back-to-top"
      onClick={returnToTop}
      aria-label="Back to the top of this service guide"
      title="Back to top"
      style={{
        position: 'fixed',
        right: 'max(1rem, env(safe-area-inset-right))',
        bottom: 'max(5.5rem, env(safe-area-inset-bottom))',
        zIndex: 40,
        border: '1px solid var(--border-main)',
        borderRadius: '999px',
        padding: '0.7rem 1rem',
        background: 'var(--bg-surface)',
        color: 'var(--text-primary)',
        boxShadow: 'var(--shadow-md)',
        fontWeight: 700,
      }}
    >
      ↑ <span>Back to top</span>
    </button>
  );
}
