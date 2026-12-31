import { useNavigate } from 'react-router-dom';

export default function NotFound() {
  const navigate = useNavigate();
  return (
    <div style={{
      display: 'grid', placeItems: 'center', height: '100%', gap: '1rem',
      padding: '2rem', textAlign: 'center',
    }}>
      <p style={{ color: 'var(--nf-grey)', fontSize: '1.1rem' }}>Page not found</p>
      <button
        autoFocus
        onClick={() => navigate('/', { replace: true })}
        style={{
          padding: '12px 28px', background: 'var(--nf-red)', color: '#fff',
          borderRadius: '999px', fontWeight: 700, fontSize: '1rem',
        }}
      >
        Go home
      </button>
    </div>
  );
}
