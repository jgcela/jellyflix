import { useEffect, useRef, useState } from 'react';
import { Captions, Check } from 'lucide-react';
import type { AudioTrack, SubtitleTrack } from '../../lib/jellyfin/mediaStreams';
import styles from './TrackMenu.module.css';

/** Fixed-width slot so labels stay in one column whether or not they are selected. */
function Mark({ on }: { on: boolean }) {
  return <span className={styles.mark} aria-hidden="true">{on && <Check size={16} />}</span>;
}

export default function TrackMenu({
  audioTracks, subtitleTracks, audioIndex, subtitleIndex, onAudio, onSubtitle, onOpenChange,
}: {
  audioTracks: AudioTrack[]; subtitleTracks: SubtitleTrack[];
  audioIndex?: number; subtitleIndex?: number;
  onAudio: (index: number) => void; onSubtitle: (index: number | null) => void;
  onOpenChange: (open: boolean) => void;
}) {
  const [open, setOpen] = useState(false);
  const panelRef = useRef<HTMLDivElement>(null);
  const toggleRef = useRef<HTMLButtonElement>(null);

  const toggle = () => { const n = !open; setOpen(n); onOpenChange(n); };
  const close = () => { setOpen(false); onOpenChange(false); toggleRef.current?.focus(); };
  const pickAudio = (index: number) => { onAudio(index); close(); };
  const pickSubtitle = (index: number | null) => { onSubtitle(index); close(); };

  // Auto-focus first item in panel when it opens
  useEffect(() => {
    if (open) {
      const first = panelRef.current?.querySelector<HTMLElement>('button');
      first?.focus();
    }
  }, [open]);

  // Close on Escape / Samsung Return key
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' || e.keyCode === 10009) { e.preventDefault(); e.stopPropagation(); close(); }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className={styles.wrap}>
      <button ref={toggleRef} onClick={toggle} aria-label="Audio and subtitles" aria-expanded={open} aria-haspopup="true"><Captions size={22} /></button>
      {open && (
        <div ref={panelRef} className={styles.panel} role="dialog" aria-label="Track selection">
          <div className={styles.col}>
            <h3>Audio</h3>
            {audioTracks.map((t) => (
              <button key={t.index} aria-pressed={t.index === audioIndex} className={t.index === audioIndex ? styles.active : ''} onClick={() => pickAudio(t.index)}>
                <Mark on={t.index === audioIndex} />{t.label}
              </button>
            ))}
          </div>
          <div className={styles.col}>
            <h3>Subtitles</h3>
            <button aria-pressed={subtitleIndex == null} className={subtitleIndex == null ? styles.active : ''} onClick={() => pickSubtitle(null)}>
              <Mark on={subtitleIndex == null} />Off
            </button>
            {subtitleTracks.map((t) => (
              <button key={t.index} aria-pressed={t.index === subtitleIndex} className={t.index === subtitleIndex ? styles.active : ''} onClick={() => pickSubtitle(t.index)}>
                <Mark on={t.index === subtitleIndex} />{t.label}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
