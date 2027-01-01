import type { CardShape } from '../row/PreviewCard';
import styles from './RowSkeleton.module.css';

export default function RowSkeleton({ title, shape = 'wide' }: { title: string; shape?: CardShape }) {
  return (
    <section className={styles.row}>
      <h2 className={styles.title}>{title}</h2>
      <div className={shape === 'poster' ? `${styles.strip} ${styles.posters}` : styles.strip}>
        {Array.from({ length: 8 }).map((_, i) => <div key={i} className={styles.tile} />)}
      </div>
    </section>
  );
}
