import { useState } from "react";

function storageKey(userId: string, organizationId: string) {
  return `toggle-ctrl:checklist-dismissed:${userId}:${organizationId}`;
}

function readDismissed(key: string): boolean {
  try {
    return window.localStorage.getItem(key) === "true";
  } catch {
    return false;
  }
}

export function useChecklistDismissal(userId: string, organizationId: string) {
  const key = storageKey(userId, organizationId);
  const [isDismissed, setIsDismissed] = useState(() => readDismissed(key));

  function dismiss() {
    try {
      window.localStorage.setItem(key, "true");
    } catch {
      // The checklist simply returns next time when storage is unavailable.
    }
    setIsDismissed(true);
  }

  return { isDismissed, dismiss };
}
