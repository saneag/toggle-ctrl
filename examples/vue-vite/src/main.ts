import { createClient } from "@toggle-ctrl/js";
import { ToggleCtrlPlugin } from "@toggle-ctrl/vue";
import { createApp } from "vue";

import App from "./App.vue";

// Without a key the client runs in local mode. Set VITE_TOGGLE_CTRL_KEY to use a client SDK key.
const client = createClient({
  key: import.meta.env.VITE_TOGGLE_CTRL_KEY,
  defaults: { "new-checkout": false },
});

createApp(App).use(ToggleCtrlPlugin, { client }).mount("#app");
