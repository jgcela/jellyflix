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
  const movies = views.find((v) => v.CollectionType === 'movies');
  const tv = views.find((v) => v.CollectionType === 'tvshows');
  const isActive = (id?: string) => id && location.pathname === `/library/${id}`;

  return (
    <header className={scrolled ? `${styles.nav} ${styles.solid}` : styles.nav}>
      <div className={styles.left}>
        <a href="#/" className={styles.logo}><img src="/famitenly.svg" alt="Famitenly home" /></a>
        <nav className={styles.links}>
          <a href="#/" className={location.pathname === '/' ? styles.active : ''}>Inicio</a>
          {tv && <a href={`#/library/${tv.Id}`} className={isActive(tv.Id) ? styles.active : ''}>Series</a>}
          {movies && <a href={`#/library/${movies.Id}`} className={isActive(movies.Id) ? styles.active : ''}>Películas</a>}
        </nav>
      </div>
      <div className={styles.right}>
        <SearchBox /><button className={styles.logout} onClick={()=>{const next=document.documentElement.dataset.theme==='noche'?'blanco':'noche';document.documentElement.dataset.theme=next;localStorage.setItem('fam-theme',next)}} aria-label="Cambiar tema">◐</button>
        <button className={styles.logout} onClick={logout}>Salir</button>
      </div>
    </header>
  );
}
