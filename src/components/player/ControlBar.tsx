import { useEffect, useRef } from 'react';
import { ChevronLeft, Play, Pause, RotateCcw, RotateCw, Volume2, Volume1, VolumeX, Maximize } from 'lucide-react';
import type { VideoEngine } from '../../hooks/player/useVideoEngine';
import { useAutoHide } from '../../hooks/player/useAutoHide';
import Scrubber from './Scrubber';
import { formatTime } from '../../lib/format';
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
  // Keep the controls (and the loading spinner) visible while loading/stalled — auto-hide
  // only during smooth playback, not while the user is waiting for the stream.
  const { visible, ping } = useAutoHide(!state.paused && !menuOpen && !loading);
  // Before the video has seeked to the resume point (currentTime still 0), show the resume
  // position and the item's known runtime so the scrubber starts AT the resume spot, not 0.
  const displayTime = state.currentTime > 0 ? state.currentTime : (resumeSeconds ?? 0);
  const displayDuration = state.duration > 0 ? state.duration : (fallbackDuration ?? 0);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      ping();
      // TV arrows navigate controls, not playback shortcuts.
      const tv = /Tizen|SMART-TV/i.test(navigator.userAgent);
      const key = ({37:'ArrowLeft',38:'ArrowUp',39:'ArrowRight',40:'ArrowDown'} as Record<number,string>)[e.keyCode] || e.key;
      if (tv && ['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(key)) {
        e.preventDefault();
        e.stopPropagation();
        const root = menuOpen ? wrapRef.current?.querySelector('[role="dialog"]') : wrapRef.current;
        const nodes = Array.from(root?.querySelectorAll<HTMLButtonElement>('button:not(:disabled)') ?? []).filter(n => {
          const r = n.getBoundingClientRect();
          return r.width > 0 && r.height > 0 && getComputedStyle(n).visibility !== 'hidden';
        });
        const active = document.activeElement as HTMLButtonElement;
        if (!nodes.includes(active)) {
          (nodes.find(n => n.getAttribute('aria-label') === 'Audio and subtitles') ?? nodes[0])?.focus();
          return;
        }
        const a = active.getBoundingClientRect();
        const horizontal = key === 'ArrowLeft' || key === 'ArrowRight';
        const sign = key === 'ArrowLeft' || key === 'ArrowUp' ? -1 : 1;
        let best: HTMLButtonElement | undefined;
        let score = Infinity;
        for (const n of nodes) {
          if (n === active) continue;
          const b = n.getBoundingClientRect();
          const dx = b.left + b.width / 2 - a.left - a.width / 2;
          const dy = b.top + b.height / 2 - a.top - a.height / 2;
          const primary = (horizontal ? dx : dy) * sign;
          const s = primary + Math.abs(horizontal ? dy : dx) * 3;
          if (primary > 2 && s < score) { best = n; score = s; }
        }
        best?.focus();
        return;
      }
      // Samsung Tizen remote keycodes + standard keyboard
      switch (e.key) {
        // Play/Pause
        case ' ':
        case 'k':
        case 'MediaPlay':
        case 'MediaPause':
        case 'MediaPlayPause':
          e.preventDefault();
          e.stopPropagation();
          engine.togglePlay();
          break;
        // Seek forward (→ or FastForward remote button)
        case 'ArrowRight':
        case 'MediaFastForward':
          e.preventDefault();
          e.stopPropagation();
          engine.seekBy(10);
          break;
        // Seek back (← or Rewind remote button)
        case 'ArrowLeft':
        case 'MediaRewind':
        case 'MediaTrackPrevious':
          e.preventDefault();
          e.stopPropagation();
          engine.seekBy(-10);
          break;
        // Volume via remote D-pad up/down — stop propagation so global nav doesn't fire
        case 'ArrowUp':
          e.preventDefault();
          e.stopPropagation();
          engine.setVolume(Math.min(1, state.volume + 0.1));
          break;
        case 'ArrowDown':
          e.preventDefault();
          e.stopPropagation();
          engine.setVolume(Math.max(0, state.volume - 0.1));
          break;
        case 'f':
          engine.requestFullscreen();
          break;
        case 'm':
          engine.toggleMute();
          break;
        // Back: standard Escape + Samsung Tizen Return (keyCode 10009)
        case 'Escape':
        case 'GoBack':
        case 'BrowserBack':
          e.preventDefault();
          e.stopPropagation();
          onBack();
          break;
        default:
          // Samsung Tizen numeric keycodes (keyCode only, no key name)
          if (e.keyCode === 415 || e.keyCode === 10252) { e.preventDefault(); e.stopPropagation(); engine.togglePlay(); }
          else if (e.keyCode === 19) { e.preventDefault(); e.stopPropagation(); engine.togglePlay(); }
          else if (e.keyCode === 412) { e.preventDefault(); e.stopPropagation(); engine.seekBy(-10); }
          else if (e.keyCode === 417) { e.preventDefault(); e.stopPropagation(); engine.seekBy(10); }
          else if (e.keyCode === 10009 || e.keyCode === 10182) { e.preventDefault(); e.stopPropagation(); onBack(); }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [engine, state.volume, onBack, ping, menuOpen]);

  const remaining = Math.max(0, displayDuration - displayTime);
  // Lock the button to Pause while loading/buffering (the player autoplays, so a Play icon
  // makes users press it and flicker play/pause). Pause signals "it's already going".
  const playing = !!loading || !state.paused || state.duration === 0 || state.waiting;
  return (
    <div ref={wrapRef} className={visible ? styles.wrap : `${styles.wrap} ${styles.hidden}`} onPointerMove={ping}>
      <div className={styles.top}>
        <button className={styles.back} onClick={onBack}><ChevronLeft size={22} /> Back</button>
        <span className={styles.title}>{title}</span>
      </div>
      <div className={styles.center}>
        {loading && <div className={styles.spinner} aria-label="Loading" role="status" />}
        <button className={styles.bigPlay} onClick={engine.togglePlay} aria-label={playing ? 'Pause' : 'Play'}>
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
