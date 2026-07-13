import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import './index.css';
import { registerSW } from 'virtual:pwa-register';

registerSW({
  onNeedRefresh() {
    if (confirm('Nova versão disponível. Deseja atualizar agora?')) {
      window.location.reload();
    }
  },
  onOfflineReady() {
    console.info('[SW] Aplicação pronta para uso offline.');
  },
  onRegistered(r) {
    console.info('[SW] Service Worker registrado:', r);
  },
  onRegisterError(error) {
    console.warn('[SW] Erro ao registrar Service Worker:', error);
  },
});

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>
);
