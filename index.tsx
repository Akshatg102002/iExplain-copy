
import React from 'react';
import { hydrateRoot } from 'react-dom/client';
import App from './App.tsx';
import { BrowserRouter } from 'react-router-dom';
import { setInitialData } from './initialData.ts';

console.log("iExplain App: Hydrating React root...");

const rootElement = document.getElementById('root');
if (!rootElement) {
  throw new Error("Could not find root element to mount to");
}

// Seed the initial-data channel from the server before the first render so the
// client's first render matches the server-rendered HTML (no hydration mismatch)
// and route wrappers can skip a redundant fetch.
setInitialData((window as any).__INITIAL_DATA__ || null);

hydrateRoot(
  rootElement,
  <React.StrictMode>
    <BrowserRouter>
      <App />
    </BrowserRouter>
  </React.StrictMode>
);
