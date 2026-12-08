import { browser } from "$app/environment";
import { createClient } from "@toggle-ctrl/js";

// Without a key the client runs in local mode. Set VITE_TOGGLE_CTRL_KEY to use a client SDK key.
// The server render uses defaults only, so the browser is the only place that talks to the service.
export function load() {
  const client = createClient({
    key: browser ? import.meta.env.VITE_TOGGLE_CTRL_KEY : undefined,
    defaults: { "new-checkout": false },
  });
  return { client };
}
