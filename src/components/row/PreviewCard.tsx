import { Play } from 'lucide-react';
import { useApi } from '../../hooks/useApi';
import { getCardImageUrl, getPosterUrl } from '../../lib/jellyfin/images';
import { playedPercent, cardTitle, cardMeta, episodeCode } from '../../lib/format';
import { Img } from '../common/Img';
import { ProgressBar } from '../common/ProgressBar';
import ItemActions from '../common/ItemActions';
import type { BaseItemDto } from '@jellyfin/sdk/lib/generated-client';
import styles from './PreviewCard.module.css';

/** wide = 16:9 still with the title on it; poster = 2:3 artwork with the title below. */
export type CardShape = 'wide' | 'poster';

export default function PreviewCard({
  item, onOpen, onPlay, shape = 'wide',
}: { shape?: CardShape; item: BaseItemDto; onOpen: (i: BaseItemDto) => void; onPlay: (i: BaseItemDto) => void }) {
  const isTV = /Tizen|SMART-TV/i.test(navigator.userAgent);
  const { api } = useApi();
  const poster = shape === 'poster';
  const src = poster ? getPosterUrl(api, item, { width: 300 }) : getCardImageUrl(api, item, { width: 400 });
  const { title, subtitle } = cardTitle(item);
  const fullLabel = subtitle ? `${title} – ${subtitle}` : title;
  // In-progress cards (Continue Watching) show just the title above the progress
  // bar; not-yet-started cards get one metadata line: SxEx · year · rating ·
  // seasons/runtime (episode code first, kept to a single non-wrapping line).
  const inProgress = playedPercent(item) > 0;
  const meta = [episodeCode(item), ...cardMeta(item)].filter(Boolean);
  const caption = (
    <>
      <span className={styles.infoTitle}>{title}</span>
      {!inProgress && meta.length > 0 && <span className={styles.infoMeta}>{meta.join(' · ')}</span>}
    </>
  );
  return (
    <div className={styles.card}>
      <button data-tv-card className={poster ? styles.posterHit : styles.art} onClick={() => onOpen(item)} aria-label={fullLabel}>
        {poster ? (
          <>
            <span className={styles.poster}><Img src={src} alt="" /><ProgressBar percent={playedPercent(item)} /></span>
            {caption}
          </>
        ) : (
          <>
            <Img src={src} alt="" />
            <span className={inProgress ? `${styles.info} ${styles.inProgress}` : styles.info}>{caption}</span>
            <ProgressBar percent={playedPercent(item)} />
          </>
        )}
      </button>
      {!isTV && <div className={styles.panel}>
        <div className={styles.actions}>
          <button className={styles.play} onClick={() => onPlay(item)} aria-label={`Play ${fullLabel}`} title="Play">
            <Play size={18} fill="currentColor" strokeWidth={0} />
          </button>
          <ItemActions item={item} size="sm" />
        </div>
      </div>}
    </div>
  );
}
