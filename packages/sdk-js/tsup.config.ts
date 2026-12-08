import { defineConfig } from "tsup";

export default defineConfig({
  entry: ["src/index.ts", "src/devtools/index.ts"],
  format: ["esm", "cjs"],
  dts: { compilerOptions: { ignoreDeprecations: "6.0" } },
  target: "es2019",
  clean: true,
  minify: true,
  noExternal: ["@toggle-ctrl/evaluator"],
});
