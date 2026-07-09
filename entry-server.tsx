import React from 'react';
import { renderToString } from 'react-dom/server';
import { StaticRouter } from 'react-router-dom';
import App from './App.tsx';
import { setInitialData, InitialData } from './initialData.ts';

/**
 * Server render entry. Called by server.ts (dev via Vite ssrLoadModule, prod
 * via the built SSR bundle). `initialData` is the matched page's Firestore doc
 * (or null); it is made available to route wrappers via the initialData
 * channel so their SSR output already contains the page content.
 */
export function render(url: string, initialData: InitialData | null): string {
  setInitialData(initialData);
  const html = renderToString(
    <React.StrictMode>
      <StaticRouter location={url}>
        <App />
      </StaticRouter>
    </React.StrictMode>,
  );
  return html;
}
