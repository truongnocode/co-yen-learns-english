import { Component, type ErrorInfo, type ReactNode } from 'react';
import { useLocation } from 'react-router-dom';
import { Bear } from '@/noel/ui';
import '@/pages/learn.css';

interface Props { children: ReactNode; resetKey?: string }
interface State { error: Error | null }

/** Shows a reload screen instead of a blank page when a render throws
 * (for example on old iPad Safari that lacks a newer browser API). */
export class ErrorBoundary extends Component<Props, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State { return { error }; }

  componentDidCatch(error: Error, info: ErrorInfo) { console.error('Render error', error, info.componentStack); }

  componentDidUpdate(prev: Props) {
    if (this.state.error && prev.resetKey !== this.props.resetKey) this.setState({ error: null });
  }

  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div role="alert" className="nx nx-page" data-scene="dim">
        <div className="scene" aria-hidden="true" />
        <div className="nx-body lp-lost">
          <Bear />
          <h1>Có lỗi xảy ra, vui lòng tải lại trang</h1>
          <button type="button" className="go" onClick={() => window.location.reload()}>Tải lại</button>
        </div>
      </div>
    );
  }
}

/** Route-level boundary: going to another page clears the error screen. */
export function RouteErrorBoundary({ children }: { children: ReactNode }) {
  const { pathname } = useLocation();
  return <ErrorBoundary resetKey={pathname}>{children}</ErrorBoundary>;
}
