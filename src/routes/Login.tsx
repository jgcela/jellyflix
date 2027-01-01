import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../hooks/useApi';
import styles from './Login.module.css';

export default function Login() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true); setError('');
    try {
      await login(username, password);
      navigate('/');
    } catch (err) {
      const status = (err as { response?: { status?: number } }).response?.status;
      setError(status === 401
        ? 'Incorrect username or password'
        : 'Can’t reach the Famitenly server. Check that it is on and try again.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className={styles.wrap}>
      <form className={styles.card} onSubmit={onSubmit}>
        <h1 className={styles.brand}><img src="/famitenly.svg" alt="Famitenly" width={1188} height={216} /></h1>
        {error && <p className={styles.error} role="alert">{error}</p>}
        <label>Username
          <input name="username" autoCapitalize="none" spellCheck={false} required value={username} onChange={(e) => setUsername(e.target.value)} autoComplete="username" />
        </label>
        <label>Password
          <input name="password" type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" />
        </label>
        <button className={styles.submit} type="submit" disabled={busy}>
          {busy ? <><span className={styles.spinner} aria-hidden="true" />Signing in…</> : 'Sign in'}
        </button>
        <button className={styles.demo} type="button" onClick={() => navigate('/demo')}>Try the demo</button>
      </form>
    </main>
  );
}
