import { useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import type { BaseItemDto } from '@jellyfin/sdk/lib/generated-client';
import TopNav from '../components/nav/TopNav';
import Billboard from '../components/home/Billboard';
import Row from '../components/row/Row';
import RowSkeleton from '../components/common/RowSkeleton';
import { useUserViews } from '../hooks/api/useUserViews';
import { useResumeItems } from '../hooks/api/useResumeItems';
import { useNextUp } from '../hooks/api/useNextUp';
import { useLatestMedia } from '../hooks/api/useLatestMedia';
import { useFavorites } from '../hooks/api/useFavorites';
import { useWatchlist } from '../hooks/api/useWatchlist';
import { useHotNow } from '../hooks/api/useHotNow';
import { useRecentlyAdded } from '../hooks/api/useRecentlyAdded';
import { viewLabel } from '../lib/viewLabel';
import styles from './Home.module.css';

function LatestRow({ view, onOpen, onPlay }: { view: BaseItemDto; onOpen: (i: BaseItemDto) => void; onPlay: (i: BaseItemDto) => void }) {
  const { data = [] } = useLatestMedia(view.Id ?? '');
  const shape = view.CollectionType === 'movies' || view.CollectionType === 'tvshows' ? 'poster' : 'wide';
  return <Row shape={shape} title={`Latest ${viewLabel(view)}`} items={data} onOpen={onOpen} onPlay={onPlay} />;
}

export default function Home() {
  const navigate = useNavigate();
  const { data: views = [] } = useUserViews();
  const resumeQ = useResumeItems();
  const nextUpQ = useNextUp();
  const favoritesQ = useFavorites();
  const watchlist = useWatchlist();
  const hotQ = useHotNow();
  const recentQ = useRecentlyAdded();

  const mediaViews = useMemo(
    () => views.filter((v) => v.Id && ['movies', 'tvshows', 'homevideos', 'photos', 'mixed'].includes(v.CollectionType ?? 'mixed')),
    [views],
  );
  const hero = resumeQ.data?.[0] ?? nextUpQ.data?.[0] ?? recentQ.data?.find(i => i.Type !== 'Photo' && i.Type !== 'Audio') ?? undefined;

  const onOpen = (i: BaseItemDto) => navigate(`/detail/${i.Id}`);
  const onPlay = (i: BaseItemDto) => i.Type === 'Photo' ? navigate(`/detail/${i.Id}`) : navigate(`/watch/${i.Id}`);

  return (
    <div className={styles.page}>
      <TopNav />
      {hero && <Billboard item={hero} onPlay={onPlay} onMoreInfo={onOpen} />}
      <main className={styles.rows}>
        {resumeQ.isLoading ? <RowSkeleton title="Continue watching" /> : <Row title="Continue watching" items={resumeQ.data ?? []} onOpen={onOpen} onPlay={onPlay} />}
        {nextUpQ.isLoading ? <RowSkeleton title="Next up" /> : <Row title="Next up" items={nextUpQ.data ?? []} onOpen={onOpen} onPlay={onPlay} />}
        {hotQ.isLoading ? <RowSkeleton shape="poster" title="Hot right now" /> : <Row shape="poster" title="Hot right now" items={hotQ.data ?? []} onOpen={onOpen} onPlay={onPlay} />}
        {recentQ.isLoading ? <RowSkeleton title="Recently added" /> : <Row title="Recently added" items={recentQ.data ?? []} onOpen={onOpen} onPlay={onPlay} />}
        <Row shape="poster" title="My list" items={watchlist.items} onOpen={onOpen} onPlay={onPlay} />
        {mediaViews.map((v) => <LatestRow key={v.Id} view={v} onOpen={onOpen} onPlay={onPlay} />)}
        <Row title="Favorites" items={favoritesQ.data ?? []} onOpen={onOpen} onPlay={onPlay} />
      </main>
    </div>
  );
}
