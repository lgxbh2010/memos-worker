import React from 'react';
import ReactDOM from 'react-dom/client';
import '../styles/tokens.css';
import '../styles/global.css';
import '../styles/markdown.css';
import '../styles/polish.css';
import { DocsApp } from '../pages/DocsApp';

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <DocsApp />
  </React.StrictMode>
);
