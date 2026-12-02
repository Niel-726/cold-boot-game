import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './ui/App';

// Implements the AegisOS desktop entry point in design/game-brief.md.
const mount = document.getElementById('root');
if (!mount) throw new Error('The AegisOS mount element #root is missing.');

createRoot(mount).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
