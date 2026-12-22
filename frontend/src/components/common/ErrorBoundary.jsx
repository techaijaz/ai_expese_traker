import React from 'react';
import { RefreshCw, AlertTriangle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { reloadOnce } from '@/utils/reloadOnce';

export default class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, isOffline: false };
  }

  static getDerivedStateFromError(error) {
    const offline =
      !navigator.onLine ||
      error?.message?.includes('Failed to fetch dynamically imported module') ||
      error?.message?.includes('Importing a module script failed');

    return { hasError: true, isOffline: offline };
  }

  componentDidCatch(error, errorInfo) {
    console.error('App crashed:', error, errorInfo);
    if (navigator.onLine && /dynamically imported module|Importing a module script/.test(error?.message || '')) reloadOnce();
  }

  handleRetry = () => {
    window.location.reload();
  };

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    if (this.state.isOffline) {
      return (
        <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-background px-6 text-center">
          <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-amber-500/10 text-amber-500">
            <AlertTriangle className="h-8 w-8" />
          </div>
          <div className="space-y-2">
            <h1 className="text-2xl font-bold text-text">No internet connection</h1>
            <p className="max-w-md text-sm text-text2">
              The app could not load properly while offline. Please reconnect and
              retry.
            </p>
          </div>
          <Button type="button" onClick={this.handleRetry}>
            <RefreshCw className="h-4 w-4" />
            Retry
          </Button>
        </div>
      );
    }

    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-background px-6 text-center">
        <h1 className="text-2xl font-bold text-text">Something went wrong</h1>
        <p className="max-w-md text-sm text-text2">
          An unexpected error occurred. Please refresh the page.
        </p>
        <Button type="button" onClick={this.handleRetry}>
          <RefreshCw className="h-4 w-4" />
          Refresh
        </Button>
      </div>
    );
  }
}
