import React from 'react';
import { rendererErrorStore } from '@shared/observability/error-store';

type State = {
  error?: Error;
};

export class ErrorBoundary extends React.Component<React.PropsWithChildren, State> {
  state: State = {};

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  componentDidCatch(error: Error): void {
    rendererErrorStore.capture('timeline', error);
  }

  render(): React.ReactNode {
    if (this.state.error) {
      return (
        <main className="fatal-shell">
          <h1>Workbench halted</h1>
          <p>{this.state.error.message}</p>
        </main>
      );
    }

    return this.props.children;
  }
}
