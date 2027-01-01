import styles from './Message.module.css';

/** Full-page status: not found, load failures, playback preparation. */
export default function Message({ title, detail, action, onAction }: {
  title: string; detail?: string; action?: string; onAction?: () => void;
}) {
  return (
    <main className={styles.wrap}>
      <h1 className={styles.title} role="status">{title}</h1>
      {detail && <p className={styles.detail}>{detail}</p>}
      {action && <button className={styles.action} onClick={onAction} autoFocus>{action}</button>}
    </main>
  );
}
