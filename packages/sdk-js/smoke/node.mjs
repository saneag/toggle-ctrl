import assert from "node:assert/strict";

import { createClient } from "../dist/index.js";

const client = createClient({ defaults: { "dark-mode": true, "new-checkout": false } });
await client.ready();
assert.equal(client.status, "local");
assert.equal(client.isEnabled("dark-mode"), true);
client.overrides.set("new-checkout", true);
assert.equal(client.isEnabled("new-checkout"), true);
console.log("ok");
