import { lazy, Suspense } from 'react';
import { createHashRouter } from 'react-router-dom';
import Login from './routes/Login';
import NotFound from './routes/NotFound';
import RequireAuth from './components/common/RequireAuth';

const Demo = lazy(() => import('./routes/Demo'));
const Home = lazy(() => import('./routes/Home'));
const Library = lazy(() => import('./routes/Library'));
const Search = lazy(() => import('./routes/Search'));
const Watch = lazy(() => import('./routes/Watch'));
const Detail = lazy(() => import('./routes/Detail'));
const PhotoAlbum = lazy(() => import('./routes/PhotoAlbum'));
const MusicAlbum = lazy(() => import('./routes/MusicAlbum'));

// Suspense with no visible fallback: React Router preserves the outgoing page
// until the lazy chunk loads, so users never see a blank flash between navigations.
const S = ({ children }: { children: React.ReactNode }) => <Suspense>{children}</Suspense>;

export const router = createHashRouter([
  { path: '/demo',           element: <S><Demo /></S> },
  { path: '/login',          element: <Login /> },
  { path: '/',               element: <RequireAuth><S><Home /></S></RequireAuth> },
  { path: '/library/:viewId',element: <RequireAuth><S><Library /></S></RequireAuth> },
  { path: '/search',         element: <RequireAuth><S><Search /></S></RequireAuth> },
  { path: '/watch/:itemId',  element: <RequireAuth><S><Watch /></S></RequireAuth> },
  { path: '/detail/:itemId', element: <RequireAuth><S><Detail /></S></RequireAuth> },
  { path: '/photos/:albumId',element: <RequireAuth><S><PhotoAlbum /></S></RequireAuth> },
  { path: '/music/:albumId', element: <RequireAuth><S><MusicAlbum /></S></RequireAuth> },
  { path: '*',               element: <NotFound /> },
]);
