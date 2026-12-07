import { Component, type ErrorInfo, type ReactNode } from 'react';
import { useLocation } from 'react-router-dom';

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
      <div role="alert" className="flex min-h-screen items-center justify-center bg-background px-5">
        <div className="max-w-md text-center">
          <p className="mb-6 text-lg font-semibold text-foreground">Có lỗi xảy ra, vui lòng tải lại trang</p>
          <button type="button" onClick={() => window.location.reload()}
            className="rounded-xl bg-primary px-6 py-3 font-semibold text-primary-foreground shadow-sm hover:bg-primary/90">
            Tải lại
          </button>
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
