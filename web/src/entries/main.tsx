import React from 'react';
import ReactDOM from 'react-dom/client';
import '../styles/tokens.css';
import '../styles/global.css';
import '../styles/markdown.css';
import '../styles/polish.css';
import { MainApp } from '../pages/MainApp';

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <MainApp />
  </React.StrictMode>
);
