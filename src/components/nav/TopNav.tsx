import { Link, useLocation } from 'react-router-dom';
import { Clapperboard, Folder, House, Image, LogOut, Music, Tv, Video, type LucideIcon } from 'lucide-react';
import { useAuth } from '../../hooks/useApi';
import { useUserViews } from '../../hooks/api/useUserViews';
import { viewLabel } from '../../lib/viewLabel';
import { useScrolled } from '../common/useScrolled';
import ThemeToggle from '../common/ThemeToggle';
import SearchBox from './SearchBox';
import styles from './TopNav.module.css';

const VIEW_ICONS: Record<string, LucideIcon> = {
  movies: Clapperboard, tvshows: Tv, homevideos: Video, photos: Image, music: Music,
};

export default function TopNav() {
  const scrolled = useScrolled(8);
  const { logout } = useAuth();
  const { data: views = [] } = useUserViews();
  const { pathname } = useLocation();

  const links = [
    { to: '/', label: 'Home', Icon: House },
    ...views.filter((v) => v.Id).map((v) => ({
      to: `/library/${v.Id}`, label: viewLabel(v), Icon: VIEW_ICONS[v.CollectionType ?? ''] ?? Folder,
    })),
  ];

  return (
    <header className={scrolled ? `${styles.nav} ${styles.solid}` : styles.nav}>
      <div className={styles.brand}>
        <Link to="/" className={styles.logo}><img src="/famitenly.svg" alt="Famitenly home" width={1188} height={216} translate="no" /></Link>
      </div>
      <nav className={styles.links} aria-label="Libraries" data-tabbar>
        {links.map(({ to, label, Icon }) => (
          <Link key={to} to={to} className={pathname === to ? styles.active : ''} aria-current={pathname === to ? 'page' : undefined}>
            <Icon className={styles.tabIcon} size={20} strokeWidth={1.75} aria-hidden="true" />
            <span>{label}</span>
          </Link>
        ))}
      </nav>
      <div className={styles.right}>
        <SearchBox />
        <ThemeToggle className={styles.iconBtn} />
        <button className={styles.iconBtn} onClick={logout} aria-label="Sign out" title="Sign out">
          <LogOut size={18} /><span className={styles.signOutLabel}>Sign out</span>
        </button>
      </div>
    </header>
  );
}
