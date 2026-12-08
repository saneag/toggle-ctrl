import { createClient } from "../dist/index.js";

const client = createClient({ defaults: { "dark-mode": true, "new-checkout": false } });
await client.ready();
if (client.status !== "local" || !client.isEnabled("dark-mode")) throw new Error("defaults failed");
client.overrides.set("new-checkout", true);
if (!client.isEnabled("new-checkout")) throw new Error("override failed");
console.log("ok");
