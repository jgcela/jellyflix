import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Play, ChevronLeft, Tv } from 'lucide-react';
import { useApi } from '../hooks/useApi';
import { useItem } from '../hooks/api/useItem';
import { getBackdropUrl, getLogoUrl, getCardImageUrl } from '../lib/jellyfin/images';
import { formatRuntime, cardTitle, isResumable, playedPercent, cardMeta } from '../lib/format';
import EpisodeList from '../components/detail/EpisodeList';
import ItemActions from '../components/common/ItemActions';
import TopNav from '../components/nav/TopNav';
import type { BaseItemDto } from '@jellyfin/sdk/lib/generated-client';
import styles from './Detail.module.css';

export default function Detail() {
  const { itemId: paramId = '' } = useParams();
  const navigate = useNavigate();
  const { api } = useApi();
  // Allow navigating between episode → series in-page without changing the URL
  const [id, setId] = useState(paramId);
  useEffect(() => { setId(paramId); }, [paramId]);

  const { data: item, isLoading } = useItem(id);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' || e.keyCode === 10009) {
        e.preventDefault();
        navigate(-1);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [navigate]);

  const onPlay = (i: BaseItemDto) => {
    if (i.Type === 'Photo') return;
    navigate(`/watch/${i.Id}`);
  };

  if (isLoading || !item) {
    return (
      <div className={styles.loadPage}>
        <TopNav />
        <div className={styles.spinner} aria-label="Loading" role="status" />
      </div>
    );
  }

  if (item.Type === 'Photo') {
    return <PhotoDetail item={item} api={api} onBack={() => navigate(-1)} />;
  }

  if (item.Type === 'Audio') {
    return <AudioDetail item={item} api={api} onBack={() => navigate(-1)} onPlay={onPlay} />;
  }

  // Albums and collections: redirect to their dedicated gallery pages
  if (item.Type === 'MusicAlbum' && item.Id) {
    navigate(`/music/${item.Id}`, { replace: true });
    return null;
  }
  if ((item.Type === 'PhotoAlbum' || item.CollectionType === 'photos') && item.Id) {
    navigate(`/photos/${item.Id}`, { replace: true });
    return null;
  }

  const backdrop = getBackdropUrl(api, item, { width: 1920 });
  const logo = getLogoUrl(api, item);
  const { title, subtitle } = cardTitle(item);
  const meta = cardMeta(item);
  const resumable = isResumable(item);

  return (
    <div className={styles.page}>
      <div className={styles.hero}>
        {backdrop && <img className={styles.heroBg} src={backdrop} alt="" />}
        <div className={styles.heroScrim} />
        <div className={styles.heroContent}>
          <button className={styles.backBtn} onClick={() => navigate(-1)} aria-label="Go back">
            <ChevronLeft size={22} /> Back
          </button>
          {logo
            ? <img className={styles.logo} src={logo} alt={title} />
            : <h1 className={styles.title}>{title}</h1>}
          {subtitle && <p className={styles.subtitle}>{subtitle}</p>}
          {meta.length > 0 && (
            <div className={styles.meta}>
              {meta.map((m, i) => <span key={i} className={i > 0 ? styles.metaSep : ''}>{m}</span>)}
            </div>
          )}
          <div className={styles.buttons}>
            <button className={styles.play} onClick={() => onPlay(item)} autoFocus>
              <Play size={20} fill="currentColor" strokeWidth={0} />
              {resumable ? 'Continue' : 'Play'}
              {resumable && (
                <span className={styles.playProgress}>
                  <span style={{ width: `${playedPercent(item)}%` }} />
                </span>
              )}
            </button>
            {item.Type === 'Episode' && item.SeriesId && (
              <button className={styles.secondaryBtn} onClick={() => setId(item.SeriesId!)}>
                <Tv size={18} />
                <span>{item.SeriesName ?? 'Series'}</span>
              </button>
            )}
            <ItemActions item={item} size="md" />
          </div>
          {item.Overview && <p className={styles.overview}>{item.Overview}</p>}
          {item.Genres?.length ? (
            <p className={styles.genres}>
              <span className={styles.genresLabel}>Genres:</span> {item.Genres.join(' · ')}
            </p>
          ) : null}
        </div>
      </div>

      {item.Type === 'Series' && item.Id && (
        <div className={styles.episodes}>
          <h2 className={styles.episodesTitle}>Episodes</h2>
          <EpisodeList seriesId={item.Id} onPlay={onPlay} onSelect={setId} />
        </div>
      )}
    </div>
  );
}

function PhotoDetail({ item, api, onBack }: { item: BaseItemDto; api: ReturnType<typeof useApi>['api']; onBack: () => void }) {
  const src = getCardImageUrl(api, item, { width: 1920 }) ?? undefined;
  return (
    <div className={styles.photoPage}>
      <TopNav />
      <button className={styles.backBtn} onClick={onBack} aria-label="Go back">
        <ChevronLeft size={22} /> Back
      </button>
      <div className={styles.photoWrap}>
        {src && <img className={styles.photo} src={src} alt={item.Name ?? 'Photo'} />}
        <div className={styles.photoMeta}>
          {item.Name && <h1 className={styles.photoTitle}>{item.Name}</h1>}
          {item.PremiereDate && (
            <p className={styles.photoDate}>{new Date(item.PremiereDate).toLocaleDateString()}</p>
          )}
          <ItemActions item={item} size="md" />
        </div>
      </div>
    </div>
  );
}

function AudioDetail({ item, api, onBack, onPlay }: {
  item: BaseItemDto; api: ReturnType<typeof useApi>['api'];
  onBack: () => void; onPlay: (i: BaseItemDto) => void;
}) {
  const art = getCardImageUrl(api, item, { width: 400 }) ?? undefined;
  return (
    <div className={styles.audioPage}>
      <TopNav />
      <div className={styles.audioContent}>
        <button className={styles.backBtn} onClick={onBack} aria-label="Go back">
          <ChevronLeft size={22} /> Back
        </button>
        {art && <img className={styles.albumArt} src={art} alt={item.Album ?? item.Name ?? ''} />}
        <div className={styles.audioMeta}>
          <h1 className={styles.audioTitle}>{item.Name}</h1>
          {item.AlbumArtist && <p className={styles.audioArtist}>{item.AlbumArtist}</p>}
          {item.Album && <p className={styles.audioAlbum}>{item.Album}</p>}
          <div className={styles.audioButtons}>
            <button className={styles.play} onClick={() => onPlay(item)} autoFocus>
              <Play size={20} fill="currentColor" strokeWidth={0} /> Play
            </button>
            <ItemActions item={item} size="md" />
          </div>
          <div className={styles.audioInfo}>
            {item.RunTimeTicks && <span>{formatRuntime(item.RunTimeTicks)}</span>}
          </div>
        </div>
      </div>
    </div>
  );
}

export function DetailLink({ item, children }: { item: BaseItemDto; children?: React.ReactNode }) {
  const navigate = useNavigate();
  return (
    <span onClick={() => navigate(`/detail/${item.Id}`)} style={{ cursor: 'pointer' }}>
      {children ?? item.Name}
    </span>
  );
}
