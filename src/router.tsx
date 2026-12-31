import { createHashRouter } from 'react-router-dom';
import Demo from './routes/Demo';
import Login from './routes/Login';
import Home from './routes/Home';
import Watch from './routes/Watch';
import Library from './routes/Library';
import Search from './routes/Search';
import Detail from './routes/Detail';
import PhotoAlbum from './routes/PhotoAlbum';
import MusicAlbum from './routes/MusicAlbum';
import RequireAuth from './components/common/RequireAuth';

export const router = createHashRouter([
  { path: '/demo', element: <Demo /> },
  { path: '/login', element: <Login /> },
  { path: '/', element: <RequireAuth><Home /></RequireAuth> },
  { path: '/library/:viewId', element: <RequireAuth><Library /></RequireAuth> },
  { path: '/search', element: <RequireAuth><Search /></RequireAuth> },
  { path: '/watch/:itemId', element: <RequireAuth><Watch /></RequireAuth> },
  { path: '/detail/:itemId', element: <RequireAuth><Detail /></RequireAuth> },
  { path: '/photos/:albumId', element: <RequireAuth><PhotoAlbum /></RequireAuth> },
  { path: '/music/:albumId', element: <RequireAuth><MusicAlbum /></RequireAuth> },
]);
