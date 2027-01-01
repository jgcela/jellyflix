import { Component, type ReactNode } from 'react';
import Message from './Message';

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
    return <Message title="Something went wrong" detail={error.message} action="Try again" onAction={this.reset} />;
  }
}
