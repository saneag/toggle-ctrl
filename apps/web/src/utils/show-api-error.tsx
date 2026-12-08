import { Link } from "react-router-dom";

import { toast } from "sonner";

import { ApiRequestError } from "./api-request.js";

// Plan errors get a link to the plan page so the user can see the limits.
export function showApiError(error: Error) {
  const isPlanError =
    error instanceof ApiRequestError &&
    (error.code === "PLAN_LIMIT" || error.code === "WORKSPACE_READ_ONLY");
  if (!isPlanError) {
    toast.error(error.message);
    return;
  }
  toast.error(
    <span>
      {error.message}{" "}
      <Link className="font-medium underline" to="/settings/plan">
        View plans
      </Link>
    </span>,
  );
}
