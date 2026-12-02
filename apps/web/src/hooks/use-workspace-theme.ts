import { useEffect } from "react";

import { workspaceColorThemes } from "../components/workspace-appearance.js";
import type { Organization, WorkspaceColor } from "../types.js";

export function useWorkspaceTheme(
  activeId: string,
  organization: Organization | undefined,
  color: WorkspaceColor,
) {
  useEffect(() => {
    if (!activeId || !organization) return;

    const theme = workspaceColorThemes[color];
    const variables = {
      "--primary": theme.primary,
      "--primary-foreground": "#ffffff",
      "--secondary": theme.tint,
      "--secondary-foreground": "#181930",
      "--accent": theme.tint,
      "--accent-foreground": "#181930",
      "--border": theme.border,
      "--input": theme.border,
      "--ring": theme.primary,
    };
    const previous = Object.entries(variables).map(
      ([name]) => [name, document.body.style.getPropertyValue(name)] as const,
    );

    for (const [name, value] of Object.entries(variables)) {
      document.body.style.setProperty(name, value);
    }

    return () => {
      for (const [name, value] of previous) {
        if (value) document.body.style.setProperty(name, value);
        else document.body.style.removeProperty(name);
      }
    };
  }, [activeId, organization, color]);
}
