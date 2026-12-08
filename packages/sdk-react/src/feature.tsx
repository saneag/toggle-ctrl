import { useFlag } from "./hooks.js";
import type { FeatureProps } from "./types.js";

export function Feature({ name, fallback = null, children }: FeatureProps) {
  return <>{useFlag(name) ? children : fallback}</>;
}
