import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import { initSoundService } from './services/sound.service';
import './index.css';

initSoundService();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
