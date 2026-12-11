import React from 'react';
import ReactDOM from 'react-dom/client';
import './styles/liquid-glass.css';
import './styles/animations.css';
import { applyThemeToDom, loadThemeConfig } from './data/themes';
import App from './App';

// Apply saved theme & dark/light mode synchronously before first paint
// so the loading splash never flashes the wrong background color.
applyThemeToDom(loadThemeConfig());

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
