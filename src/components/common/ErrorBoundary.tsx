import { Component, type ReactNode } from 'react';

type Props = { children: ReactNode };
type State = { error: Error | null };

export default class ErrorBoundary extends Component<Props, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  reset = () => this.setState({ error: null });

  render() {
    const { error } = this.state;
    if (!error) return this.props.children;
    return (
      <div style={{
        display: 'grid', placeItems: 'center', height: '100%', gap: '1rem',
        padding: '2rem', textAlign: 'center',
      }}>
        <p style={{ color: 'var(--nf-grey)', fontSize: '1.1rem' }}>
          Something went wrong
        </p>
        <p style={{ color: 'var(--nf-grey)', fontSize: '0.85rem', opacity: 0.6, maxWidth: 480 }}>
          {error.message}
        </p>
        <button
          onClick={this.reset}
          style={{
            padding: '12px 28px', background: 'var(--nf-red)', color: '#fff',
            borderRadius: '999px', fontWeight: 700, fontSize: '1rem',
          }}
        >
          Try again
        </button>
      </div>
    );
  }
}
