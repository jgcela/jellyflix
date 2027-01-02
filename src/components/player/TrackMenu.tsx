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

  const toggle = () => { if (open) close(); else { setOpen(true); onOpenChange(true); } };
  const close = () => { setOpen(false); onOpenChange(false); toggleRef.current?.focus(); };
  const pickAudio = (index: number) => { onAudio(index); close(); };
  const pickSubtitle = (index: number | null) => { onSubtitle(index); close(); };

  // Focus the selected track when opening.
  useEffect(() => {
    if (open) {
      const first = panelRef.current?.querySelector<HTMLElement>('button[aria-pressed="true"]') ?? panelRef.current?.querySelector<HTMLElement>('button');
      first?.focus({ preventScroll: true });
      first?.scrollIntoView?.({ block: 'nearest', inline: 'nearest' });
    }
  }, [open]);


  return (
    <div className={styles.wrap}>
      <button ref={toggleRef} onClick={toggle} aria-label="Audio and subtitles" aria-expanded={open} aria-haspopup="true"><Captions size={22} /></button>
      {open && (
        <div ref={panelRef} className={styles.panel} role="dialog" aria-label="Track selection">
          <div className={styles.col} data-track-column>
            <h3>Audio</h3>
            {audioTracks.map((t) => (
              <button key={t.index} aria-pressed={t.index === audioIndex} className={t.index === audioIndex ? styles.active : ''} onClick={() => pickAudio(t.index)}>
                <Mark on={t.index === audioIndex} />{t.label}
              </button>
            ))}
          </div>
          <div className={styles.col} data-track-column>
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
