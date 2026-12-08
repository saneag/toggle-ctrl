import { svelte } from "@sveltejs/vite-plugin-svelte";
import { svelteTesting } from "@testing-library/svelte/vite";
import { defineConfig } from "vitest/config";

// The SSR test compiles components for the server, so it runs without the browser conditions.
export default defineConfig({
  test: {
    projects: [
      {
        plugins: [svelte(), svelteTesting()],
        test: { name: "dom", include: ["test/stores.spec.ts"], environment: "jsdom" },
      },
      {
        plugins: [svelte()],
        test: { name: "ssr", include: ["test/ssr.spec.ts"], environment: "node" },
      },
    ],
  },
});
