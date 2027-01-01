import { useCallback, useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import PreviewCard, { type CardShape } from './PreviewCard';
import { nextScrollLeft } from '../../lib/paging';
import type { BaseItemDto } from '@jellyfin/sdk/lib/generated-client';
import styles from './Row.module.css';

export default function Row({
  title, items, onOpen, onPlay, shape = 'wide',
}: { shape?: CardShape; title: string; items: BaseItemDto[]; onOpen: (i: BaseItemDto) => void; onPlay: (i: BaseItemDto) => void }) {
  const isTV = /Tizen|SMART-TV/i.test(navigator.userAgent);
  const stripRef = useRef<HTMLUListElement>(null);
  const [canPage, setCanPage] = useState({ left: false, right: false });

  // Arrows only exist while there is something to scroll to in that direction.
  const measure = useCallback(() => {
    const el = stripRef.current;
    if (!el) return;
    const left = el.scrollLeft > 4;
    const right = el.scrollLeft + el.clientWidth < el.scrollWidth - 4;
    setCanPage((p) => (p.left === left && p.right === right ? p : { left, right }));
  }, []);
  useEffect(() => {
    measure();
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  }, [measure, items.length]);

  if (!items.length) return null;
  const page = (dir: 1 | -1) => {
    const el = stripRef.current;
    if (el) el.scrollTo({ left: nextScrollLeft(el, dir), behavior: 'smooth' });
  };
  return (
    <section className={styles.row}>
      <h2 className={styles.title}>{title}</h2>
      <div className={styles.viewport}>
        {!isTV && canPage.left && (
          <button className={`${styles.arrow} ${styles.left}`} aria-label={`Scroll ${title} left`} onClick={() => page(-1)}><ChevronLeft size={22} /></button>
        )}
        <ul className={shape === 'poster' ? `${styles.strip} ${styles.posters}` : styles.strip} ref={stripRef} onScroll={measure}>
          {items.map((item) => (
            <li className={styles.cell} key={item.Id}>
              <PreviewCard item={item} onOpen={onOpen} onPlay={onPlay} shape={shape} />
            </li>
          ))}
        </ul>
        {!isTV && canPage.right && (
          <button className={`${styles.arrow} ${styles.right}`} aria-label={`Scroll ${title} right`} onClick={() => page(1)}><ChevronRight size={22} /></button>
        )}
      </div>
    </section>
  );
}
