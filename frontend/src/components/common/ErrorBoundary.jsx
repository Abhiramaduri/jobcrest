import React from 'react';
import { AlertTriangle, Home, RefreshCw } from 'lucide-react';
import Button from './Button';

export class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }

  componentDidCatch(error, errorInfo) {
    console.error('Uncaught application error:', error, errorInfo);
  }

  handleReload = () => {
    this.setState({ hasError: false, error: null });
    window.location.reload();
  };

  handleGoHome = () => {
    this.setState({ hasError: false, error: null });
    window.location.assign('/');
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-[70vh] flex items-center justify-center px-4 py-16">
          <div className="max-w-md w-full bg-white rounded-3xl border border-sand-border p-8 shadow-wine-md text-center space-y-5">
            <div className="w-14 h-14 rounded-2xl bg-rose-50 border border-rose-200 text-rose-600 flex items-center justify-center mx-auto">
              <AlertTriangle className="w-7 h-7" />
            </div>

            <div className="space-y-1.5">
              <h2 className="font-display text-2xl font-extrabold text-wine-deep">
                Something went wrong
              </h2>
              <p className="text-xs text-ink-muted leading-relaxed">
                An unexpected error occurred while rendering this page. Please refresh or return to the home page.
              </p>
            </div>

            {import.meta.env.DEV && this.state.error?.message && (
              <pre className="text-left text-[11px] bg-sand-canvas border border-sand-border rounded-xl p-3 overflow-x-auto text-rose-800">
                {this.state.error.message}
              </pre>
            )}

            <div className="flex items-center justify-center gap-3 pt-2">
              <Button variant="primary" size="sm" icon={RefreshCw} onClick={this.handleReload}>
                Reload Page
              </Button>
              <Button variant="outline" size="sm" icon={Home} onClick={this.handleGoHome}>
                Go Home
              </Button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}

export default ErrorBoundary;
