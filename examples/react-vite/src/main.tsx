import { StrictMode } from "react";

import { createRoot } from "react-dom/client";

import { createClient } from "@toggle-ctrl/js";
import { ToggleCtrlProvider } from "@toggle-ctrl/react";

import { App } from "./App";

// Without a key the client runs in local mode. Set VITE_TOGGLE_CTRL_KEY to use a client SDK key.
const client = createClient({
  key: import.meta.env.VITE_TOGGLE_CTRL_KEY,
  defaults: { "new-checkout": false },
});

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <ToggleCtrlProvider client={client}>
      <App />
    </ToggleCtrlProvider>
  </StrictMode>,
);
