import { useAuth } from '../../hooks/useApi';
import { useScrolled } from '../common/useScrolled';
import { useUserViews } from '../../hooks/api/useUserViews';
import { Link, useLocation } from 'react-router-dom';
import SearchBox from './SearchBox';
import styles from './TopNav.module.css';

export default function TopNav() {
  const scrolled = useScrolled(80);
  const { logout } = useAuth();
  const { data: views = [] } = useUserViews();
  const location = useLocation();
  const isActive = (id?: string) => id && location.pathname === `/library/${id}`;

  return (
    <header className={scrolled ? `${styles.nav} ${styles.solid}` : styles.nav}>
      <div className={styles.left}>
        <Link to="/" className={styles.logo}><img src="/famitenly.svg" alt="Famitenly home" /></Link>
        <nav className={styles.links}>
          <Link to="/" className={location.pathname === '/' ? styles.active : ''} aria-current={location.pathname === '/' ? 'page' : undefined}>Home</Link>
          {views.filter(v => v.Id).map(v => <Link key={v.Id} to={`/library/${v.Id}`} className={isActive(v.Id) ? styles.active : ''} aria-current={isActive(v.Id) ? 'page' : undefined}>{v.CollectionType === 'movies' ? 'Movies' : v.CollectionType === 'tvshows' ? 'TV Shows' : v.Name}</Link>)}
        </nav>
      </div>
      <div className={styles.right}>
        <SearchBox /><button className={styles.logout} onClick={()=>{const next=document.documentElement.dataset.theme==='noche'?'blanco':'noche';document.documentElement.dataset.theme=next;localStorage.setItem('fam-theme',next)}} aria-label="Change theme">◐</button>
        <button className={styles.logout} onClick={logout}>Sign out</button>
      </div>
    </header>
  );
}
