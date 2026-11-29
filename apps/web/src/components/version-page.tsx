import { useQuery } from "@tanstack/react-query";

import { formatBuiltAt } from "../utils/format-built-at.js";
import { getVersion } from "../utils/get-version.js";
import type { VersionCardProps, VersionInfo } from "./version-page.types.js";

const frontendVersion: VersionInfo = {
  commit: __APP_COMMIT__ || "unknown",
  builtAt: __APP_BUILT_AT__ || null,
  environment: import.meta.env.MODE,
};

function VersionCard({ title, version }: VersionCardProps) {
  const rows = [
    ["Commit", version.commit || "unknown"],
    ["Built", formatBuiltAt(version.builtAt)],
    ...(version.environment ? [["Environment", version.environment]] : []),
  ];

  return (
    <section className="bg-card rounded-2xl border p-6">
      <h2 className="mb-4 text-lg font-semibold">{title}</h2>
      <dl className="flex flex-col gap-2">
        {rows.map(([label, value]) => (
          <div key={label} className="flex justify-between gap-4 text-sm">
            <dt className="text-muted-foreground">{label}</dt>
            <dd className="font-mono">{value}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

export function VersionPage() {
  const { data, isError } = useQuery({ queryKey: ["version"], queryFn: getVersion, retry: false });

  return (
    <main className="app-page-surface bg-app-background text-foreground min-h-svh px-6 py-16">
      <div className="mx-auto flex w-full max-w-3xl flex-col gap-4">
        <h1 className="text-2xl font-semibold">Version</h1>
        <div className="grid gap-4 sm:grid-cols-2">
          <VersionCard title="Frontend" version={frontendVersion} />
          {data ? (
            <VersionCard title="Backend" version={data} />
          ) : (
            <section className="text-muted-foreground bg-card rounded-2xl border p-6 text-sm">
              {isError ? "Could not load the backend version." : "Loading..."}
            </section>
          )}
        </div>
      </div>
    </main>
  );
}
