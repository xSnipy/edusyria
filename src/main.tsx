import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { ErrorBoundary } from './components/ErrorBoundary';
import './index.css';
import App from './App.tsx';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  </StrictMode>
);

// Dismiss startup splash smoothly once initial zoom-in beat finishes
const splash = document.getElementById('edu-splash');
if (splash) {
  const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const minDelayMs = prefersReduced ? 0 : Math.max(0, 620 - performance.now());

  window.setTimeout(() => {
    splash.classList.add('edu-splash--out');
    const removeSplash = () => splash.remove();
    splash.addEventListener('transitionend', removeSplash, { once: true });
    window.setTimeout(removeSplash, 380);
  }, minDelayMs);
}
