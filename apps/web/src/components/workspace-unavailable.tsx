import { Link } from "react-router-dom";

import type { WorkspaceUnavailableProps } from "./dashboard.types.js";
import { Button } from "./ui/button.js";

export function WorkspaceUnavailable({ message }: WorkspaceUnavailableProps) {
  return (
    <div className="border-border bg-card mt-5 rounded-lg border p-6 sm:p-8" role="alert">
      <h2 className="font-semibold">Workspace unavailable</h2>
      <p className="text-muted-foreground mt-2 max-w-lg text-sm">{message}</p>
      <Button asChild className="mt-5">
        <Link to="/">Back to your workspaces</Link>
      </Button>
    </div>
  );
}
