import type { FlagSource } from "./types.js";

export type PrecedenceInput = {
  override?: boolean;
  server?: boolean;
  cache?: boolean;
  fallback?: boolean;
};

export function resolveFlag(input: PrecedenceInput): { value: boolean; source: FlagSource } {
  if (input.override !== undefined) return { value: input.override, source: "override" };
  if (input.server !== undefined) return { value: input.server, source: "server" };
  if (input.cache !== undefined) return { value: input.cache, source: "cache" };
  if (input.fallback !== undefined) return { value: input.fallback, source: "default" };
  return { value: false, source: "missing" };
}
