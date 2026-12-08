import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { HashRouter } from 'react-router-dom';
import App from './App';
import { primeAudio, setSilentBypass } from './lib/feedback';
import { isIOS } from './lib/platform';
import { watchTheme } from './lib/theme';
import { useStore } from './store/store';
import './styles/index.css';

/**
 * Hauteur reelle du viewport.
 *
 * 100vh compte la barre d'URL retractile de Safari mobile et deborde donc de
 * l'ecran, ce qui pousse la tab bar sous le pli. On mesure la vraie hauteur et
 * on la republie en variable CSS.
 */
function syncViewportHeight(): void {
  document.documentElement.style.setProperty('--vh', `${window.innerHeight}px`);
}
syncViewportHeight();
window.addEventListener('resize', syncViewportHeight);
window.addEventListener('orientationchange', syncViewportHeight);

primeAudio();

watchTheme(
  () => useStore.getState().settings.theme,
  (cb) => useStore.subscribe(cb),
);

/**
 * Sur iPhone, passer outre le bouton silence met en pause la musique d'une
 * autre app : on ne le demande que pendant une seance, jamais a l'ouverture.
 */
if (isIOS) {
  const sync = (s: ReturnType<typeof useStore.getState>) =>
    setSilentBypass(s.session !== null && s.settings.sound && s.settings.ignoreSilentSwitch);
  sync(useStore.getState());
  useStore.subscribe(sync);
}

createRoot(document.getElementById('root') as HTMLElement).render(
  <StrictMode>
    <HashRouter>
      <App />
    </HashRouter>
  </StrictMode>,
);
