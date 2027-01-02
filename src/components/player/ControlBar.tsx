import { useEffect, useRef } from 'react';
import { ChevronLeft, Play, Pause, RotateCcw, RotateCw, Volume2, Volume1, VolumeX, Maximize } from 'lucide-react';
import type { VideoEngine } from '../../hooks/player/useVideoEngine';
import { useAutoHide } from '../../hooks/player/useAutoHide';
import Scrubber from './Scrubber';
import { formatTime } from '../../lib/format';
import { directionalTarget, focusableControls, focusControl, isArrow, playerKey } from '../../lib/player/remote';
import styles from './ControlBar.module.css';

function VolumeIcon({ muted, volume }: { muted: boolean; volume: number }) {
  if (muted || volume === 0) return <VolumeX size={20} />;
  if (volume <= 0.5) return <Volume1 size={20} />;
  return <Volume2 size={20} />;
}

export default function ControlBar({
  engine, title, onBack, onScrub, onHover, menuOpen, extras, bubbleSlot, loading, resumeSeconds, fallbackDuration,
}: {
  engine: VideoEngine; title: string; onBack: () => void;
  onScrub: (s: number) => void; onHover: (info: { seconds: number; x: number } | null) => void;
  menuOpen: boolean; extras: React.ReactNode; bubbleSlot?: React.ReactNode;
  loading?: boolean; resumeSeconds?: number; fallbackDuration?: number;
}) {
  const { state } = engine;
  const wrapRef = useRef<HTMLDivElement>(null);
  const adjustmentRef = useRef<HTMLElement | null>(null);
  // Keep the controls (and the loading spinner) visible while loading/stalled — auto-hide
  // only during smooth playback, not while the user is waiting for the stream.
  const { visible, ping } = useAutoHide(!state.paused && !menuOpen && !loading);
  // Before the video has seeked to the resume point (currentTime still 0), show the resume
  // position and the item's known runtime so the scrubber starts AT the resume spot, not 0.
  const displayTime = state.currentTime > 0 ? state.currentTime : (resumeSeconds ?? 0);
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
      const active = document.activeElement as HTMLElement;
      const clearAdjustment = () => {
        adjustmentRef.current?.removeAttribute('data-slider-adjusting');
        adjustmentRef.current = null;
      };
      if (adjustmentRef.current !== active || !visible || menuOpen) clearAdjustment();
      const dialog = wrap.querySelector<HTMLElement>('[role="dialog"]');
      const nodes = focusableControls(dialog ?? wrap);
      const defaultControl = dialog
        ? dialog.querySelector<HTMLElement>('button[aria-pressed="true"]') ?? nodes[0]
        : wrap.querySelector<HTMLElement>('[data-player-primary]') ?? nodes[0];

      if (isArrow(key)) {
        wrap.dataset.remoteNavigation = 'true';
        if ((!visible && !menuOpen) || !nodes.includes(active)) {
          focusControl(defaultControl);
          return;
        }
        // OK explicitly enters slider adjustment. Otherwise every arrow navigates.
        if (adjustmentRef.current === active && (key === 'ArrowLeft' || key === 'ArrowRight')) {
          const sign = key === 'ArrowRight' ? 1 : -1;
          if (active.matches('[role="slider"][aria-label="Seek"]')) {
            if (displayDuration > 0) onScrub(Math.max(0, Math.min(displayDuration, displayTime + sign * (e.shiftKey ? 60 : 10))));
            return;
          }
          if (active.matches('input[type="range"][aria-label="Volume"]')) {
            engine.setVolume(Math.max(0, Math.min(1, (state.muted ? 0 : state.volume) + sign * 0.05)));
            return;
          }
        }
        clearAdjustment();
        focusControl(directionalTarget(nodes, active, key));
        return;
      }

      if (e.repeat && ['OK', 'Toggle', 'Play', 'Pause', 'Back', 'Mute', 'Fullscreen'].includes(key)) return;
      if (key === 'OK') {
        wrap.dataset.remoteNavigation = 'true';
        if (menuOpen) {
          if (nodes.includes(active) && active.matches('button')) active.click();
          else focusControl(defaultControl);
        } else if (!visible || !nodes.includes(active)) {
          engine.togglePlay();
          focusControl(defaultControl);
        } else if (active.matches('button')) {
          active.click();
        } else if (active.matches('[role="slider"], input[type="range"]')) {
          if (adjustmentRef.current === active) clearAdjustment();
          else {
            adjustmentRef.current = active;
            active.dataset.sliderAdjusting = 'true';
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
        if (nodes.includes(active) && active.matches('button')) active.click();
        else focusControl(defaultControl);
        return;
      }
      switch (key) {
        case 'Toggle': engine.togglePlay(); break;
        case 'Play': engine.play(); break;
        case 'Pause': engine.pause(); break;
        case 'Forward': engine.seekBy(10); break;
        case 'Rewind': engine.seekBy(-10); break;
        case 'Fullscreen': engine.requestFullscreen(); break;
        case 'Mute': engine.toggleMute(); break;
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [engine, state.volume, state.muted, onBack, ping, menuOpen, visible, displayDuration, displayTime, onScrub]);

  const remaining = Math.max(0, displayDuration - displayTime);
  // Lock the button to Pause while loading/buffering (the player autoplays, so a Play icon
  // makes users press it and flicker play/pause). Pause signals "it's already going".
  const playing = !!loading || !state.paused || state.duration === 0 || state.waiting;
  return (
    <div ref={wrapRef} className={visible ? styles.wrap : `${styles.wrap} ${styles.hidden}`} onPointerMove={ping} onBlur={(e) => { if (adjustmentRef.current === e.target) { adjustmentRef.current.removeAttribute('data-slider-adjusting'); adjustmentRef.current = null; } }}>
      <div className={styles.top}>
        <button className={styles.back} onClick={onBack}><ChevronLeft size={22} /> Back</button>
        <span className={styles.title}>{title}</span>
      </div>
      <div className={styles.center}>
        {loading && <div className={styles.spinner} aria-label="Loading" role="status" />}
        <button data-player-primary className={styles.bigPlay} onClick={engine.togglePlay} aria-label={playing ? 'Pause' : 'Play'}>
          {playing ? <Pause size={40} fill="currentColor" strokeWidth={0} /> : <Play size={40} fill="currentColor" strokeWidth={0} />}
        </button>
      </div>
      <div className={styles.bottom}>
        <div className={styles.scrubRow}>
          {bubbleSlot}
          <Scrubber currentTime={displayTime} duration={displayDuration} bufferedEnd={state.bufferedEnd} onScrub={onScrub} onHover={onHover} />
        </div>
        <div className={styles.buttons}>
          <button onClick={engine.togglePlay} aria-label={playing ? 'Pause' : 'Play'}>
            {playing ? <Pause size={20} fill="currentColor" strokeWidth={0} /> : <Play size={20} fill="currentColor" strokeWidth={0} />}
          </button>
          <button className={styles.icon10} onClick={() => engine.seekBy(-10)} aria-label="Rewind 10 seconds">
            <RotateCcw size={22} /><span className={styles.num} aria-hidden="true">10</span>
          </button>
          <button className={styles.icon10} onClick={() => engine.seekBy(10)} aria-label="Forward 10 seconds">
            <RotateCw size={22} /><span className={styles.num} aria-hidden="true">10</span>
          </button>
          <div className={styles.volumeGroup}>
            <button onClick={engine.toggleMute} aria-label={state.muted ? 'Unmute' : 'Mute'}>
              <VolumeIcon muted={state.muted} volume={state.volume} />
            </button>
            <input className={styles.volume} type="range" min={0} max={1} step={0.05} value={state.muted ? 0 : state.volume}
              onChange={(e) => engine.setVolume(Number(e.target.value))} aria-label="Volume" />
          </div>
          <span className={styles.time}>{formatTime(displayTime)} / −{formatTime(remaining)}</span>
          <span className={styles.spacer} />
          {extras}
          <button onClick={engine.requestFullscreen} aria-label="Fullscreen"><Maximize size={22} /></button>
        </div>
      </div>
    </div>
  );
}
