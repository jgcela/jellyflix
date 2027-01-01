import { useEffect, useState } from 'react';
import { CircleCheck, Play } from 'lucide-react';
import { useApi } from '../../hooks/useApi';
import { useSeasons } from '../../hooks/api/useSeasons';
import { useEpisodes } from '../../hooks/api/useEpisodes';
import { getCardImageUrl } from '../../lib/jellyfin/images';
import { formatRuntime, playedPercent } from '../../lib/format';
import { Img } from '../common/Img';
import { ProgressBar } from '../common/ProgressBar';
import type { BaseItemDto } from '@jellyfin/sdk/lib/generated-client';
import styles from './EpisodeList.module.css';

export default function EpisodeList({ seriesId, onPlay, onSelect }: {
  seriesId: string; onPlay: (i: BaseItemDto) => void; onSelect: (id: string) => void;
}) {
  const { api } = useApi();
  const { data: seasons = [] } = useSeasons(seriesId);
  const [seasonId, setSeasonId] = useState<string | undefined>();
  useEffect(() => { if (!seasonId && seasons[0]?.Id) setSeasonId(seasons[0].Id); }, [seasons, seasonId]);
  const { data: episodes = [] } = useEpisodes(seriesId, seasonId);

  return (
    <div>
      {seasons.length > 1 && (
        <select className={styles.season} aria-label="Season" value={seasonId} onChange={(e) => setSeasonId(e.target.value)}>
          {seasons.map((s) => <option key={s.Id} value={s.Id}>{s.Name}</option>)}
        </select>
      )}
      <ul>
        {episodes.map((ep) => {
          const watched = !!ep.UserData?.Played;
          return (
            <li key={ep.Id} className={styles.ep}>
              <span className={styles.idx}>{ep.IndexNumber}</span>
              <button className={`${styles.thumb} ${watched ? styles.thumbWatched : ''}`}
                aria-label={`Play ${ep.Name ?? 'episode'}`} onClick={() => onPlay(ep)}>
                <Img src={getCardImageUrl(api, ep, { width: 240 })} alt="" />
                <span className={styles.playBtn}><Play size={18} fill="currentColor" strokeWidth={0} /></span>
                {watched
                  ? <span className={styles.check} role="img" aria-label="Watched"><CircleCheck size={20} /></span>
                  : <ProgressBar percent={playedPercent(ep)} />}
              </button>
              <button className={styles.info} onClick={() => ep.Id && onSelect(ep.Id)}>
                <span className={styles.epTitle}>{ep.Name} <span className={styles.rt}>{formatRuntime(ep.RunTimeTicks)}</span></span>
                <span className={styles.overview}>{ep.Overview}</span>
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
