import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './app/App';
import { finishSignIn } from './shared/google/signIn';
import './shared/styles/base.css';
import './shared/styles/components.css';

finishSignIn();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
