import { useCallback } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ChevronLeft, Play, Music } from 'lucide-react';
import { useApi } from '../hooks/useApi';
import { useItem } from '../hooks/api/useItem';
import { useInfiniteItems } from '../hooks/api/useInfiniteItems';
import { getCardImageUrl, getBackdropUrl } from '../lib/jellyfin/images';
import { formatRuntime, formatTime, ticksToSeconds } from '../lib/format';
import ItemActions from '../components/common/ItemActions';
import TopNav from '../components/nav/TopNav';
import type { BaseItemDto } from '@jellyfin/sdk/lib/generated-client';
import styles from './MusicAlbum.module.css';

export default function MusicAlbum() {
  const { albumId = '' } = useParams();
  const navigate = useNavigate();
  const { api, session } = useApi();
  const { data: album } = useItem(albumId);

  const { items: tracks, isLoading } = useInfiniteItems({
    queryKey: ['musicAlbum', albumId, session.userId],
    enabled: !!albumId,
    argsFor: (startIndex: number) => ({
      userId: session.userId,
      parentId: albumId,
      includeItemTypes: ['Audio' as const],
      sortBy: ['IndexNumber' as const, 'SortName' as const],
      sortOrder: ['Ascending' as const],
      startIndex,
      limit: 200,
      fields: ['MediaSources' as const],
    }),
  });

  const onPlayTrack = useCallback((track: BaseItemDto) => {
    navigate(`/watch/${track.Id}`);
  }, [navigate]);

  const art = album ? (getBackdropUrl(api, album, { width: 800 }) ?? getCardImageUrl(api, album, { width: 400 })) : null;
  const totalRuntime = tracks.reduce((sum: number, t: BaseItemDto) => sum + (t.RunTimeTicks ?? 0), 0);

  return (
    <div className={styles.page}>
      <TopNav />
      <div className={styles.hero}>
        {art && <img className={styles.heroBg} src={art} alt="" />}
        <div className={styles.heroScrim} />
        <div className={styles.heroContent}>
          <button className={styles.backBtn} onClick={() => navigate(-1)}>
            <ChevronLeft size={20} /> Back
          </button>
          {art
            ? <img className={styles.albumArt} src={art} alt={album?.Name ?? ''} />
            : <div className={styles.albumArtFallback}><Music size={56} /></div>}
          <div className={styles.info}>
            <h1 className={styles.title}>{album?.Name ?? 'Album'}</h1>
            {album?.AlbumArtist && <p className={styles.artist}>{album.AlbumArtist}</p>}
            <div className={styles.meta}>
              {album?.ProductionYear && <span>{album.ProductionYear}</span>}
              {tracks.length > 0 && <span>{tracks.length} track{tracks.length !== 1 ? 's' : ''}</span>}
              {totalRuntime > 0 && <span>{formatRuntime(totalRuntime)}</span>}
            </div>
            <div className={styles.actions}>
              {tracks.length > 0 && (
                <button className={styles.playAll} onClick={() => onPlayTrack(tracks[0])} autoFocus>
                  <Play size={18} fill="currentColor" strokeWidth={0} /> Play
                </button>
              )}
              {album && <ItemActions item={album} size="md" />}
            </div>
          </div>
        </div>
      </div>

      <div className={styles.trackList}>
        {isLoading ? (
          Array.from({ length: 8 }).map((_, i) => <div key={i} className={styles.trackSkeleton} />)
        ) : (
          <ul>
            {tracks.map((track, idx) => (
              <TrackRow key={track.Id} track={track} index={idx + 1} onPlay={onPlayTrack} />
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

function TrackRow({ track, index, onPlay }: {
  track: BaseItemDto; index: number; onPlay: (t: BaseItemDto) => void;
}) {
  return (
    <li className={styles.track}>
      <button className={styles.trackBtn} onClick={() => onPlay(track)}>
        <span className={styles.trackIdx}>{index}</span>
        <span className={styles.trackInfo}>
          <span className={styles.trackName}>{track.Name}</span>
          {track.Artists?.length ? <span className={styles.trackArtist}>{track.Artists.join(', ')}</span> : null}
        </span>
        <span className={styles.trackDuration}>{formatTime(ticksToSeconds(track.RunTimeTicks))}</span>
        <Play size={16} className={styles.trackPlayIcon} fill="currentColor" strokeWidth={0} />
      </button>
    </li>
  );
}
