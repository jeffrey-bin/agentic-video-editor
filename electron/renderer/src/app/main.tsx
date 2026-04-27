import React from 'react';
import ReactDOM from 'react-dom/client';
import { App } from '../features/app-shell/App';
import { ErrorBoundary } from '../features/app-shell/ErrorBoundary';
import '../styles/tailwind.css';

ReactDOM.createRoot(document.getElementById('root') as HTMLElement).render(
  <React.StrictMode>
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  </React.StrictMode>
);
