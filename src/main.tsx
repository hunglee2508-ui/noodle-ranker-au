import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import { MeProvider } from './me';
import { LangProvider, useLang } from './i18n';

/** Remount the app when the language changes so every label updates. */
function Root() { const { lang } = useLang(); return <App key={lang} />; }
import './styles.css';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <LangProvider>
      <MeProvider>
        <Root />
      </MeProvider>
    </LangProvider>
  </StrictMode>,
);

// Offline/installable support. Fails quietly where service workers aren't allowed (e.g. sandboxed previews).
if ('serviceWorker' in navigator && location.protocol === 'https:') {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  });
}
