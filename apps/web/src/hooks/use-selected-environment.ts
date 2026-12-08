import { useCallback, useEffect } from "react";

import { useSearchParams } from "react-router-dom";

import type { Environment, EnvironmentSelection } from "../types.js";

const storageKey = (organizationId: string) => `toggle-ctrl:environment:${organizationId}`;

function readStored(organizationId: string): string | null {
  try {
    return window.localStorage.getItem(storageKey(organizationId));
  } catch {
    return null;
  }
}

function pickDefault(environments: Environment[]): Environment | null {
  return (
    environments.find((item) => item.name.toLowerCase() === "production") ??
    environments.at(-1) ??
    null
  );
}

export function useSelectedEnvironment(
  organizationId: string,
  environments: Environment[] | undefined,
): EnvironmentSelection {
  const [searchParams, setSearchParams] = useSearchParams();
  const requested = searchParams.get("env") ?? readStored(organizationId);
  const environment = environments
    ? (environments.find((item) => item.id === requested) ?? pickDefault(environments))
    : null;

  const selectEnvironment = useCallback(
    (environmentId: string) => {
      try {
        window.localStorage.setItem(storageKey(organizationId), environmentId);
      } catch {
        // Storage can be unavailable; the URL still carries the choice.
      }
      setSearchParams(
        (current) => {
          const next = new URLSearchParams(current);
          next.set("env", environmentId);
          return next;
        },
        { replace: true },
      );
    },
    [organizationId, setSearchParams],
  );

  useEffect(() => {
    if (environment && searchParams.get("env") !== environment.id) {
      selectEnvironment(environment.id);
    }
  }, [environment, searchParams, selectEnvironment]);

  return { environment, selectEnvironment };
}
