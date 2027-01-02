import { useEffect, useState } from 'react';
import { RouterProvider } from 'react-router-dom';
import { router } from './router';
import ErrorBoundary from './components/common/ErrorBoundary';

export default function App() {
  const [intro, setIntro] = useState(
    () => !sessionStorage.getItem('fam-intro-seen') && !window.matchMedia('(prefers-reduced-motion: reduce)').matches,
  );

  useEffect(() => {
    if (!intro) return;
    sessionStorage.setItem('fam-intro-seen', '1');
    const timer = window.setTimeout(() => setIntro(false), 1400);
    return () => window.clearTimeout(timer);
  }, [intro]);

  // Spatial D-pad navigation for TV remote and keyboard
  useEffect(() => {
    const ARROW_KEYS = new Set(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']);
    // Samsung Tizen remote keycodes that map to arrow keys
    const SAMSUNG_ARROW: Record<number, string> = { 38: 'ArrowUp', 40: 'ArrowDown', 37: 'ArrowLeft', 39: 'ArrowRight' };

    const handler = (e: KeyboardEvent) => {
      const key = ARROW_KEYS.has(e.key) ? e.key : SAMSUNG_ARROW[e.keyCode];
      if (!key || e.defaultPrevented || document.querySelector('[data-player]')) return;

      // Let ControlBar / Scrubber handle arrows when player is active
      const target = e.target as HTMLElement;
      if (
        (target instanceof HTMLInputElement && (!/Tizen|SMART-TV/i.test(navigator.userAgent) || key === 'ArrowLeft' || key === 'ArrowRight')) ||
        target instanceof HTMLTextAreaElement ||
        target instanceof HTMLVideoElement ||
        target.closest('[data-player], [aria-modal="true"]')
      ) return;

      const nodes = Array.from(
        document.querySelectorAll<HTMLElement>('button:not(:disabled),a[href],input:not(:disabled):not([type="hidden"]):not([tabindex="-1"]),textarea:not(:disabled):not([tabindex="-1"]),[tabindex="0"]:not([tabindex="-1"])'),
      ).filter((n) => {
        const r = n.getBoundingClientRect();
        return r.width > 0 && r.height > 0 && getComputedStyle(n).visibility !== 'hidden';
      });

      const active = document.activeElement as HTMLElement;
      if (!nodes.includes(active)) {
        nodes[0]?.focus();
        e.preventDefault();
        return;
      }

      if (/Tizen|SMART-TV/i.test(navigator.userAgent) && active.matches('[data-tv-card]') && (key === 'ArrowLeft' || key === 'ArrowRight')) {
        const strip = active.closest('ul');
        if (strip) {
          const cards = Array.from(strip.querySelectorAll<HTMLElement>('[data-tv-card]'));
          const next = cards[cards.indexOf(active) + (key === 'ArrowRight' ? 1 : -1)];
          e.preventDefault();
          if (next) {
            next.focus({ preventScroll: true });
            next.scrollIntoView({ block: 'nearest', inline: 'nearest' });
          }
          return;
        }
      }

      const a = active.getBoundingClientRect();
      const cx = a.left + a.width / 2;
      const cy = a.top + a.height / 2;
      const horizontal = key === 'ArrowLeft' || key === 'ArrowRight';
      const sign = key === 'ArrowLeft' || key === 'ArrowUp' ? -1 : 1;

      let best: HTMLElement | undefined;
      let bestScore = Infinity;
      for (const n of nodes) {
        if (n === active) continue;
        const b = n.getBoundingClientRect();
        const dx = b.left + b.width / 2 - cx;
        const dy = b.top + b.height / 2 - cy;
        const primary = (horizontal ? dx : dy) * sign;
        const secondary = Math.abs(horizontal ? dy : dx);
        if (primary <= 2) continue;
        // Weight: prefer items mostly in line (secondary penalty smaller at 2× vs 4×)
        const score = primary + secondary * 2;
        if (score < bestScore) { bestScore = score; best = n; }
      }

      if (best) {
        e.preventDefault();
        best.focus({ preventScroll: true });
        best.scrollIntoView({ block: 'nearest', inline: 'nearest' });
      }
    };

    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, []);

  return (
    <ErrorBoundary>
      <RouterProvider router={router} />
      {intro && (
        <div className="fam-intro" aria-hidden="true">
          <img src="/famitenly.svg" alt="" />
        </div>
      )}
    </ErrorBoundary>
  );
}
