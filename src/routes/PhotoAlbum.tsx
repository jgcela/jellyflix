import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ChevronLeft, ChevronRight, Image, Play, X } from 'lucide-react';
import { useApi } from '../hooks/useApi';
import { useItem } from '../hooks/api/useItem';
import { useInfiniteItems } from '../hooks/api/useInfiniteItems';
import { getCardImageUrl, getBackdropUrl } from '../lib/jellyfin/images';
import TopNav from '../components/nav/TopNav';
import type { BaseItemDto } from '@jellyfin/sdk/lib/generated-client';
import styles from './PhotoAlbum.module.css';

export default function PhotoAlbum() {
  const { albumId = '' } = useParams();
  const navigate = useNavigate();
  const { api, session } = useApi();
  const { data: album } = useItem(albumId);
  const [lightboxIdx, setLightboxIdx] = useState<number | null>(null);
  const openerRef = useRef<HTMLElement | null>(null);

  const { items: photos, fetchNextPage, hasNextPage, isLoading } = useInfiniteItems({
    queryKey: ['photoAlbum', albumId, session.userId],
    enabled: !!albumId,
    argsFor: (startIndex: number) => ({
      userId: session.userId,
      parentId: albumId,
      includeItemTypes: ['Photo' as const, 'Video' as const],
      sortBy: ['DateCreated' as const],
      sortOrder: ['Ascending' as const],
      startIndex,
      limit: 60,
      fields: ['PrimaryImageAspectRatio' as const, 'MediaSources' as const],
    }),
  });

  // Keyboard navigation for lightbox
  useEffect(() => {
    if (lightboxIdx === null) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' || e.keyCode === 10009) { e.preventDefault(); setLightboxIdx(null); }
      else if (e.key === 'ArrowRight' || e.keyCode === 39) { e.preventDefault(); setLightboxIdx((i) => (i === null ? 0 : Math.min(photos.length - 1, i + 1))); }
      else if (e.key === 'ArrowLeft' || e.keyCode === 37) { e.preventDefault(); setLightboxIdx((i) => (i === null ? 0 : Math.max(0, i - 1))); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [lightboxIdx, photos.length]);

  // Load more when near end of grid
  const sentinelRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!sentinelRef.current || !hasNextPage || isLoading) return;
    const obs = new IntersectionObserver(([e]) => { if (e.isIntersecting) fetchNextPage(); }, { threshold: 0 });
    obs.observe(sentinelRef.current);
    return () => obs.disconnect();
  }, [hasNextPage, isLoading, fetchNextPage]);

  const openLightbox = useCallback((idx: number) => {
    // For videos, navigate to watch instead of lightbox
    const item = photos[idx];
    if (item?.Type === 'Video') { navigate(`/watch/${item.Id}`); return; }
    openerRef.current = document.activeElement as HTMLElement | null;
    setLightboxIdx(idx);
  }, [photos, navigate]);

  // Return focus to the photo that opened the viewer.
  useEffect(() => {
    if (lightboxIdx === null) { openerRef.current?.focus(); openerRef.current = null; }
  }, [lightboxIdx]);

  const title = album?.Name ?? 'Photos';

  return (
    <div className={styles.page}>
      <div inert={lightboxIdx !== null}>
        <TopNav />
        <div className={styles.header}>
          <button className={styles.backBtn} onClick={() => navigate(-1)}>
            <ChevronLeft size={20} /> Back
          </button>
          <h1 className={styles.title}>{title}</h1>
          {photos.length > 0 && <span className={styles.count}>{photos.length} {photos.length === 1 ? 'item' : 'items'}</span>}
        </div>

        {isLoading && photos.length === 0 ? (
          <div className={styles.grid}>
            {Array.from({ length: 24 }).map((_, i) => <div key={i} className={styles.skeleton} />)}
          </div>
        ) : (
          <ul className={styles.grid} role="list">
            {photos.map((photo, idx) => (
              <PhotoTile key={photo.Id} item={photo} api={api} index={idx} onOpen={openLightbox} />
            ))}
          </ul>
        )}
        <div ref={sentinelRef} style={{ height: 1 }} aria-hidden />
      </div>

      {lightboxIdx !== null && (
        <Lightbox
          photos={photos}
          index={lightboxIdx}
          api={api}
          onClose={() => setLightboxIdx(null)}
          onNext={() => setLightboxIdx((i) => (i === null ? 0 : Math.min(photos.length - 1, i + 1)))}
          onPrev={() => setLightboxIdx((i) => (i === null ? 0 : Math.max(0, i - 1)))}
        />
      )}
    </div>
  );
}

function PhotoTile({ item, api, index, onOpen }: {
  item: BaseItemDto; api: ReturnType<typeof useApi>['api'];
  index: number; onOpen: (idx: number) => void;
}) {
  const src = getCardImageUrl(api, item, { width: 400 }) ?? undefined;
  const label = item.Name ?? 'Photo';
  const isVideo = item.Type === 'Video';
  return (
    <li className={styles.tile}>
      <button className={styles.tileBtn} onClick={() => onOpen(index)} aria-label={label}>
        {src ? (
          <img src={src} alt={label} className={styles.tileImg} loading="lazy" />
        ) : (
          <span className={styles.tileFallback}>{isVideo ? <Play size={28} /> : <Image size={28} />}</span>
        )}
        {isVideo && <span className={styles.videoTag} aria-hidden="true"><Play size={14} fill="currentColor" strokeWidth={0} /></span>}
      </button>
    </li>
  );
}

function Lightbox({ photos, index, api, onClose, onNext, onPrev }: {
  photos: BaseItemDto[]; index: number;
  api: ReturnType<typeof useApi>['api'];
  onClose: () => void; onNext: () => void; onPrev: () => void;
}) {
  const item = photos[index];
  if (!item) return null;
  const src = getBackdropUrl(api, item, { width: 1920 }) ?? getCardImageUrl(api, item, { width: 1920 }) ?? undefined;
  const isFirst = index === 0;
  const isLast = index === photos.length - 1;

  return (
    <div className={styles.lightbox} role="dialog" aria-modal="true" aria-label="Photo viewer">
      <button className={styles.lbClose} onClick={onClose} aria-label="Close" autoFocus>
        <X size={24} />
      </button>
      <div className={styles.lbCounter}>{index + 1} / {photos.length}</div>
      {!isFirst && (
        <button className={`${styles.lbNav} ${styles.lbPrev}`} onClick={onPrev} aria-label="Previous photo">
          <ChevronLeft size={32} />
        </button>
      )}
      {!isLast && (
        <button className={`${styles.lbNav} ${styles.lbNext}`} onClick={onNext} aria-label="Next photo">
          <ChevronRight size={32} />
        </button>
      )}
      <div className={styles.lbContent} onClick={onClose}>
        {src && <img className={styles.lbImg} src={src} alt={item.Name ?? 'Photo'} onClick={(e) => e.stopPropagation()} />}
      </div>
      {item.Name && <div className={styles.lbCaption}>{item.Name}</div>}
    </div>
  );
}
