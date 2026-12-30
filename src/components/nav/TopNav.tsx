import { useAuth } from '../../hooks/useApi';
import { useScrolled } from '../common/useScrolled';
import { useUserViews } from '../../hooks/api/useUserViews';
import { useLocation } from 'react-router-dom';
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
        <a href="#/" className={styles.logo}><img src="/famitenly.svg" alt="Famitenly home" /></a>
        <nav className={styles.links}>
          <a href="#/" className={location.pathname === '/' ? styles.active : ''}>Home</a>
          {views.filter(v => v.Id).map(v => <a key={v.Id} href={`#/library/${v.Id}`} className={isActive(v.Id) ? styles.active : ''}>{v.CollectionType === 'movies' ? 'Movies' : v.CollectionType === 'tvshows' ? 'TV Shows' : v.Name}</a>)}
        </nav>
      </div>
      <div className={styles.right}>
        <SearchBox /><button className={styles.logout} onClick={()=>{const next=document.documentElement.dataset.theme==='noche'?'blanco':'noche';document.documentElement.dataset.theme=next;localStorage.setItem('fam-theme',next)}} aria-label="Change theme">◐</button>
        <button className={styles.logout} onClick={logout}>Sign out</button>
      </div>
    </header>
  );
}
