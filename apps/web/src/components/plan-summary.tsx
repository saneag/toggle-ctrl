import type { PlanSummaryProps } from "./plan.types.js";

function formatLimit(max: number | null) {
  return max === null ? "Unlimited" : max.toLocaleString("en-US");
}

export function PlanSummary({ report }: PlanSummaryProps) {
  const { limits, workspaces } = report;
  const limitRows = [
    ["Owned workspaces", `${workspaces.length} of ${formatLimit(limits.workspaces.max)}`],
    ["Environments per workspace", formatLimit(limits.environments.max)],
    ["Members per workspace (with pending invitations)", formatLimit(limits.members.max)],
    ["SDK requests per month per workspace", formatLimit(report.monthlySdkRequests)],
  ];

  return (
    <>
      <section className="border-border bg-card/75 rounded-2xl border p-6">
        <h2 className="text-lg font-semibold">Your limits</h2>
        {report.planSource === "MANUAL" && (
          <p className="text-muted-foreground mt-1 text-sm">
            Your plan was set by an administrator.
          </p>
        )}
        <dl className="divide-border mt-4 divide-y text-sm">
          {limitRows.map(([label, value]) => (
            <div className="flex justify-between gap-4 py-2" key={label}>
              <dt className="text-muted-foreground">{label}</dt>
              <dd className="font-medium">{value}</dd>
            </div>
          ))}
        </dl>
      </section>
      <section className="border-border bg-card/75 rounded-2xl border p-6">
        <h2 className="text-lg font-semibold">Usage per workspace</h2>
        {workspaces.length === 0 ? (
          <p className="text-muted-foreground mt-2 text-sm">You do not own a workspace yet.</p>
        ) : (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="text-muted-foreground text-xs uppercase">
                <tr>
                  <th className="py-2 pr-4 font-medium">Workspace</th>
                  <th className="py-2 pr-4 font-medium">Environments</th>
                  <th className="py-2 pr-4 font-medium">Members</th>
                  <th className="py-2 pr-4 font-medium">SDK requests this month</th>
                  <th className="py-2 font-medium">Status</th>
                </tr>
              </thead>
              <tbody className="divide-border divide-y">
                {workspaces.map((workspace) => (
                  <tr key={workspace.id}>
                    <td className="py-2 pr-4 font-medium">{workspace.name}</td>
                    <td className="py-2 pr-4">
                      {workspace.environments} of {formatLimit(limits.environments.max)}
                    </td>
                    <td className="py-2 pr-4">
                      {workspace.members} of {formatLimit(limits.members.max)}
                    </td>
                    <td className="py-2 pr-4">
                      {workspace.sdkRequests.toLocaleString("en-US")} of{" "}
                      {formatLimit(report.monthlySdkRequests)}
                    </td>
                    <td className="py-2">{workspace.readOnly ? "Read-only" : "Editable"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </>
  );
}
