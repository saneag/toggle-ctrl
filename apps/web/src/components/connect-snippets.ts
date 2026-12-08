import type { ConnectFramework } from "./connect.types.js";

// Keep these in sync with the SDK READMEs in packages/. __KEY__ and __BASE_URL__ are filled in
// by fillSnippet. Server snippets read the key from an environment variable instead.
export const clientKeyPlaceholder = "tc_client_YOUR_KEY";
export const connectFrameworks: ConnectFramework[] = [
  {
    id: "javascript",
    label: "JavaScript",
    keyType: "client",
    install: "npm install @toggle-ctrl/js",
    snippets: [
      {
        title: "Create the client",
        code: `import { createClient } from "@toggle-ctrl/js";

const client = createClient({
  key: "__KEY__",
  user: { key: "user-123", attributes: { country: "US" } },
  defaults: { "new-checkout": false },
});
await client.ready();
client.isEnabled("new-checkout");`,
      },
    ],
  },
  {
    id: "react",
    label: "React",
    keyType: "client",
    install: "npm install @toggle-ctrl/js @toggle-ctrl/react",
    snippets: [
      {
        title: "Add the provider",
        code: `import { createClient } from "@toggle-ctrl/js";
import { ToggleCtrlProvider } from "@toggle-ctrl/react";

const client = createClient({
  key: "__KEY__",
  defaults: { "new-checkout": false },
});

<ToggleCtrlProvider client={client}>
  <App />
</ToggleCtrlProvider>;`,
      },
      {
        title: "Read a flag",
        code: `import { Feature, useFlag } from "@toggle-ctrl/react";

const isNew = useFlag("new-checkout");

<Feature name="new-checkout" fallback={<OldCheckout />}>
  <NewCheckout />
</Feature>;`,
      },
    ],
  },
  {
    id: "react-native",
    label: "React Native",
    keyType: "client",
    install: "npm install @toggle-ctrl/react-native @react-native-async-storage/async-storage",
    snippets: [
      {
        title: "Create the client",
        code: `import AsyncStorage from "@react-native-async-storage/async-storage";
import { ToggleCtrlProvider, createNativeClient, useFlag } from "@toggle-ctrl/react-native";

const client = createNativeClient({
  key: "__KEY__",
  storage: AsyncStorage,
  defaults: { "new-onboarding": false },
});

<ToggleCtrlProvider client={client}>
  <App />
</ToggleCtrlProvider>;`,
      },
    ],
  },
  {
    id: "vue",
    label: "Vue",
    keyType: "client",
    install: "npm install @toggle-ctrl/js @toggle-ctrl/vue",
    snippets: [
      {
        title: "Install the plugin",
        code: `import { createClient } from "@toggle-ctrl/js";
import { ToggleCtrlPlugin } from "@toggle-ctrl/vue";

const client = createClient({
  key: "__KEY__",
  defaults: { "new-checkout": false },
});

app.use(ToggleCtrlPlugin, { client });`,
      },
      {
        title: "Read a flag",
        code: `<script setup lang="ts">
import { useFlag } from "@toggle-ctrl/vue";
const isNew = useFlag("new-checkout");
</script>
<template><NewCheckout v-if="isNew" /></template>`,
      },
    ],
  },
  {
    id: "angular",
    label: "Angular",
    keyType: "client",
    install: "npm install @toggle-ctrl/js @toggle-ctrl/angular",
    snippets: [
      {
        title: "Provide the client",
        code: `import { createClient } from "@toggle-ctrl/js";
import { provideToggleCtrl } from "@toggle-ctrl/angular";

const client = createClient({
  key: "__KEY__",
  defaults: { "new-checkout": false },
});

bootstrapApplication(AppComponent, { providers: [provideToggleCtrl(client)] });`,
      },
      {
        title: "Read a flag",
        code: `export class CheckoutComponent {
  private readonly flags = inject(ToggleCtrlService);
  readonly isNew = this.flags.flag("new-checkout");
}`,
      },
    ],
  },
  {
    id: "svelte",
    label: "Svelte",
    keyType: "client",
    install: "npm install @toggle-ctrl/js @toggle-ctrl/svelte",
    snippets: [
      {
        title: "Set the client in your root layout",
        code: `<script lang="ts">
  import { createClient } from "@toggle-ctrl/js";
  import { setToggleCtrl } from "@toggle-ctrl/svelte";

  setToggleCtrl(
    createClient({ key: "__KEY__", defaults: { "new-checkout": false } }),
  );
</script>`,
      },
      {
        title: "Read a flag",
        code: `<script lang="ts">
  import { flag } from "@toggle-ctrl/svelte";
  const isNew = flag("new-checkout");
</script>
{#if $isNew}<NewCheckout />{/if}`,
      },
    ],
  },
  {
    id: "node",
    label: "Node (server key)",
    keyType: "server",
    install: "npm install @toggle-ctrl/js",
    snippets: [
      {
        title: "Create the client with a server key",
        code: `import { createClient } from "@toggle-ctrl/js";

const client = createClient({ key: process.env.TOGGLE_CTRL_SERVER_KEY });
await client.ready();
client.isEnabled("new-checkout", { key: user.id, attributes: { plan: user.plan } });`,
      },
    ],
  },
  {
    id: "rest",
    label: ".NET or other backends (REST)",
    keyType: "server",
    install: null,
    snippets: [
      {
        title: "curl",
        code: `curl -X POST "__BASE_URL__/flags" \\
  -H "Authorization: Bearer $TOGGLE_CTRL_SERVER_KEY" \\
  -H "Content-Type: application/json" \\
  -d '{"user":{"key":"user-123"}}'`,
      },
      {
        title: "C# (.NET)",
        code: `var http = new HttpClient { BaseAddress = new Uri("__BASE_URL__/") };
http.DefaultRequestHeaders.Authorization = new("Bearer", serverKey);

var response = await http.PostAsJsonAsync("flags", new { user = new { key = "user-123" } });
Console.WriteLine(await response.Content.ReadAsStringAsync());`,
      },
    ],
  },
  {
    id: "local",
    label: "Local mode",
    keyType: "none",
    install: "npm install @toggle-ctrl/js",
    snippets: [
      {
        title: "Try the SDK with no key and no network",
        code: `import { createClient } from "@toggle-ctrl/js";

const client = createClient({ defaults: { "new-checkout": false } });
await client.ready();
client.isEnabled("new-checkout"); // false
client.overrides.set("new-checkout", true); // this device only`,
      },
    ],
  },
];

export function fillSnippet(code: string, key: string, baseUrl: string): string {
  return code.replaceAll("__KEY__", key).replaceAll("__BASE_URL__", baseUrl);
}
