import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import { MeProvider } from './me';
import './styles.css';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <MeProvider>
      <App />
    </MeProvider>
  </StrictMode>,
);

// Offline/installable support. Fails quietly where service workers aren't allowed (e.g. sandboxed previews).
if ('serviceWorker' in navigator && location.protocol === 'https:') {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  });
}
