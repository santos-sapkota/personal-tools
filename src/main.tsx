import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
// The shared styles come first, so a tool's own styles can adjust them.
import './shared/styles/base.css';
import './shared/styles/components.css';
import { App } from './app/App';
import { finishSignIn } from './shared/google/signIn';

finishSignIn();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
