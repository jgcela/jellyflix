import { useEffect, useRef, useState } from 'react';
import { ChevronLeft, Play, Pause, RotateCcw, RotateCw, Maximize } from 'lucide-react';
import type { VideoEngine } from '../../hooks/player/useVideoEngine';
import { useAutoHide } from '../../hooks/player/useAutoHide';
import Scrubber from './Scrubber';
import { formatTime } from '../../lib/format';
import { focusControl, isArrow, playerKey, playerRows, rowTarget, trackColumns, trackTarget } from '../../lib/player/remote';
import styles from './ControlBar.module.css';

export default function ControlBar({
  engine, title, onBack, onScrub, onHover, menuOpen, extras, bubbleSlot, loading, resumeSeconds, fallbackDuration, notice,
}: {
  engine: VideoEngine; title: string; onBack: () => void;
  onScrub: (s: number) => void; onHover: (info: { seconds: number; x: number } | null) => void;
  menuOpen: boolean; extras: React.ReactNode; bubbleSlot?: React.ReactNode;
  loading?: boolean; resumeSeconds?: number; fallbackDuration?: number; notice?: string | null;
}) {
  const { state } = engine;
  const wrapRef = useRef<HTMLDivElement>(null);
  const adjustmentRef = useRef<HTMLElement | null>(null);
  const logicalFocus = useRef<HTMLElement | null>(null);
  const lastBottom = useRef<HTMLElement | null>(null);
  const [remoteMode, setRemoteMode] = useState(false);
  const [remoteStatus, setRemoteStatus] = useState('');
  const clearAdjustment = () => {
    adjustmentRef.current?.removeAttribute('data-slider-adjusting');
    adjustmentRef.current = null;
  };
  // Keep the controls (and the loading spinner) visible while loading/stalled — auto-hide
  // only during smooth playback, not while the user is waiting for the stream.
  const { visible, ping } = useAutoHide(!state.paused && !menuOpen && !loading, remoteMode ? 10000 : 3000);
  // Before the video has seeked to the resume point (currentTime still 0), show the resume
  // position and the item's known runtime so the scrubber starts AT the resume spot, not 0.
  const displayTime = state.currentTime > 0 || state.readyState > 0 || state.duration > 0 ? state.currentTime : (resumeSeconds ?? 0);
  const displayDuration = state.duration > 0 ? state.duration : (fallbackDuration ?? 0);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const key = playerKey(e);
      const wrap = wrapRef.current;
      if (!key || !wrap || e.altKey || e.ctrlKey || e.metaKey) return;

      // Capture before native sliders, React handlers and global navigation.
      e.preventDefault();
      e.stopImmediatePropagation();
      ping();
      setRemoteStatus(key);
      const dialog = wrap.querySelector<HTMLElement>('[role="dialog"]');
      const rows = dialog ? trackColumns(dialog) : playerRows(wrap);
      const nodes = rows.reduce<HTMLElement[]>((all, row) => all.concat(row), []);
      const defaultControl = dialog
        ? dialog.querySelector<HTMLElement>('button[aria-pressed="true"]') ?? nodes[0]
        : wrap.querySelector<HTMLElement>('[data-player-primary]') ?? nodes[0];
      const actual = document.activeElement as HTMLElement;
      const active = nodes.includes(logicalFocus.current as HTMLElement)
        ? logicalFocus.current!
        : nodes.includes(actual) ? actual : defaultControl;
      const select = (node: HTMLElement | undefined) => {
        if (!node) return;
        logicalFocus.current?.removeAttribute('data-remote-focused');
        logicalFocus.current = node;
        node.setAttribute('data-remote-focused', 'true');
        if (!dialog && rows[rows.length - 1]?.includes(node)) lastBottom.current = node;
        focusControl(node);
        setRemoteStatus(key + ' → ' + (node.getAttribute('aria-label') ?? node.textContent?.trim() ?? ''));
      };
      if (adjustmentRef.current !== active || !visible || menuOpen) clearAdjustment();

      if (isArrow(key)) {
        wrap.dataset.remoteNavigation = 'true';
        setRemoteMode(true);
        const start = !visible && !menuOpen ? defaultControl : active;
        if (!start) return;
        // Left/right on the focused progress bar seek directly. Up/down always navigate.
        if (visible && (key === 'ArrowLeft' || key === 'ArrowRight')) {
          const sign = key === 'ArrowRight' ? 1 : -1;
          if (active.matches('[role="slider"][aria-label="Seek"]')) {
            if (displayDuration > 0) onScrub(Math.max(0, Math.min(displayDuration, displayTime + sign * (e.shiftKey ? 60 : 10))));
            return;
          }
        }
        clearAdjustment();
        select(dialog ? trackTarget(rows, start, key) : rowTarget(rows, start, key, lastBottom.current));
        return;
      }

      if (e.repeat && ['OK', 'Toggle', 'Play', 'Pause', 'Back', 'Fullscreen'].includes(key)) return;
      if (key === 'OK') {
        wrap.dataset.remoteNavigation = 'true';
        setRemoteMode(true);
        if (menuOpen) {
          if (active?.matches('button')) active.click();
          else select(defaultControl);
        } else if (!visible || (!logicalFocus.current && !nodes.includes(actual))) {
          engine.togglePlay();
          select(defaultControl);
        } else if (active?.matches('button')) {
          active.click();
        } else if (active?.matches('[role="slider"]')) {
          if (adjustmentRef.current === active) clearAdjustment();
          else {
            adjustmentRef.current = active;
            active.dataset.sliderAdjusting = 'true';
            setRemoteStatus('OK → Adjust ' + (active.getAttribute('aria-label') ?? ''));
          }
        }
        return;
      }
      if (key === 'Back') {
        if (adjustmentRef.current) { clearAdjustment(); return; }
        if (menuOpen) wrap.querySelector<HTMLButtonElement>('button[aria-haspopup][aria-expanded="true"]')?.click();
        else onBack();
        return;
      }
      if (menuOpen && key === 'Toggle' && (e.key === ' ' || e.key === 'Spacebar')) {
        if (active?.matches('button')) active.click();
        else select(defaultControl);
        return;
      }
      switch (key) {
        case 'Toggle': engine.togglePlay(); break;
        case 'Play': engine.play(); break;
        case 'Pause': engine.pause(); break;
        case 'Forward': engine.seekBy(10); break;
        case 'Rewind': engine.seekBy(-10); break;
        case 'Fullscreen': engine.requestFullscreen(); break;
      }
    };
    // Some TV engines activate the native focused control on keyup.
    const onKeyUp = (e: KeyboardEvent) => {
      if (!playerKey(e) || e.altKey || e.ctrlKey || e.metaKey) return;
      e.preventDefault();
      e.stopImmediatePropagation();
    };
    window.addEventListener('keydown', onKey, true);
    window.addEventListener('keyup', onKeyUp, true);
    return () => {
      window.removeEventListener('keydown', onKey, true);
      window.removeEventListener('keyup', onKeyUp, true);
    };
  }, [engine, onBack, ping, menuOpen, visible, displayDuration, displayTime, onScrub]);

  const remaining = Math.max(0, displayDuration - displayTime);
  // Lock the button to Pause while loading/buffering (the player autoplays, so a Play icon
  // makes users press it and flicker play/pause). Pause signals "it's already going".
  const playing = !!loading || !state.paused || state.duration === 0 || state.waiting;
  return (
    <div ref={wrapRef} className={visible ? styles.wrap : `${styles.wrap} ${styles.hidden}`} tabIndex={-1} onPointerMove={ping}
      onPointerDown={() => { logicalFocus.current?.removeAttribute('data-remote-focused'); logicalFocus.current = null; clearAdjustment(); }}
      onFocus={(e) => {
        const node = e.target as HTMLElement;
        if (!node.matches('button, [role="slider"]')) return;
        if (logicalFocus.current !== node) {
          logicalFocus.current?.removeAttribute('data-remote-focused');
          clearAdjustment();
          logicalFocus.current = node;
          if (remoteMode) node.setAttribute('data-remote-focused', 'true');
        }
      }}>
      <div className={styles.top} data-player-row>
        <button className={styles.back} onClick={onBack}><ChevronLeft size={22} /> Back</button>
        <span className={styles.title}>{title}</span>
        <span className={styles.remoteStatus}>TV r3{remoteStatus ? " · " + remoteStatus : ""}</span>
      </div>
      <div className={styles.center} data-player-row>
        {loading && <div className={styles.spinner} aria-label="Loading" role="status" />}
        <button data-player-primary className={styles.bigPlay} onClick={engine.togglePlay} aria-label={playing ? 'Pause' : 'Play'}>
          {playing ? <Pause size={40} fill="currentColor" strokeWidth={0} /> : <Play size={40} fill="currentColor" strokeWidth={0} />}
        </button>
      </div>
      <div className={styles.bottom}>
        {notice && <div className={styles.playbackNotice} role="status">{notice}</div>}
        <div className={styles.scrubRow} data-player-row>
          {bubbleSlot}
          <Scrubber currentTime={displayTime} duration={displayDuration} bufferedEnd={state.bufferedEnd} onScrub={onScrub} onHover={onHover} />
        </div>
        <div className={styles.buttons} data-player-row>
          <button onClick={engine.togglePlay} aria-label={playing ? 'Pause' : 'Play'}>
            {playing ? <Pause size={20} fill="currentColor" strokeWidth={0} /> : <Play size={20} fill="currentColor" strokeWidth={0} />}
          </button>
          <button className={styles.icon10} onClick={() => engine.seekBy(-10)} aria-label="Rewind 10 seconds">
            <RotateCcw size={22} /><span className={styles.num} aria-hidden="true">10</span>
          </button>
          <button className={styles.icon10} onClick={() => engine.seekBy(10)} aria-label="Forward 10 seconds">
            <RotateCw size={22} /><span className={styles.num} aria-hidden="true">10</span>
          </button>
          <span className={styles.time}>{formatTime(displayTime)} / −{formatTime(remaining)}</span>
          <span className={styles.spacer} />
          {extras}
          <button onClick={engine.requestFullscreen} aria-label="Fullscreen"><Maximize size={22} /></button>
        </div>
      </div>
    </div>
  );
}
