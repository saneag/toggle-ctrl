import { useEffect, useRef, useState } from "react";

import { createClient } from "@toggle-ctrl/js";

import { ToggleCtrlContext } from "./context.js";
import type { ToggleCtrlProviderProps } from "./types.js";

export function ToggleCtrlProvider({ client, options, user, children }: ToggleCtrlProviderProps) {
  const [created] = useState(() =>
    client ? undefined : createClient({ ...options, user: user ?? options?.user }),
  );
  const active = client ?? created!;
  const destroyTimer = useRef<ReturnType<typeof setTimeout>>(undefined);

  // Destroy is delayed so React Strict Mode's extra mount does not break the client.
  useEffect(() => {
    clearTimeout(destroyTimer.current);
    return () => {
      if (created) destroyTimer.current = setTimeout(() => created.destroy(), 0);
    };
  }, [created]);

  const userJson = JSON.stringify(user ?? null);
  const lastUserJson = useRef(userJson);
  useEffect(() => {
    if (userJson === lastUserJson.current) return;
    lastUserJson.current = userJson;
    if (user) void active.identify(user);
  }, [active, user, userJson]);

  return <ToggleCtrlContext.Provider value={active}>{children}</ToggleCtrlContext.Provider>;
}
