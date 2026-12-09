import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import { App } from './App';
import { bootstrap } from './app/bootstrap';
import { initTheme } from './app/theme';
import { initSound } from './ui/sound';
import { initSpeech } from './ui/speak';
import { registerSW } from 'virtual:pwa-register';

initTheme();
initSound();
initSpeech();

// Load new versions as soon as they are deployed. Without this, iPhone Safari kept serving the
// old cached app from the service worker even after a deploy.
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  const updateSW = registerSW({
    immediate: true,
    onRegisteredSW(_url, reg) {
      if (!reg) return;
      const check = () => { if (navigator.onLine) void reg.update(); };
      document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') check(); });
      setInterval(check, 60 * 60 * 1000);
    },
  });
  void updateSW;
}

void bootstrap();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
