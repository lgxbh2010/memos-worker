import React from 'react';
import ReactDOM from 'react-dom/client';
import '../styles/tokens.css';
import '../styles/global.css';
import '../styles/markdown.css';
import '../styles/polish.css';
import { ShareApp } from '../pages/ShareApp';

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <ShareApp />
  </React.StrictMode>
);
