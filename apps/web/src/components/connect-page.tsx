import { useState } from "react";

import { Link } from "react-router-dom";

import { useQuery } from "@tanstack/react-query";

import { useSelectedEnvironment } from "../hooks/use-selected-environment.js";
import { getEnvironments } from "../utils/environments.js";
import { sdkBaseUrl } from "../utils/get-sdk-openapi.js";
import { getSdkKeys } from "../utils/sdk-keys.js";
import { ConnectFrameworkPanel } from "./connect-framework-panel.js";
import { connectFrameworks } from "./connect-snippets.js";
import type { ConnectPageProps } from "./connect.types.js";
import { EnvironmentSwitcher } from "./environment-switcher.js";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "./ui/tabs.js";

export function ConnectPage({ organizationId }: ConnectPageProps) {
  const [frameworkId, setFrameworkId] = useState(connectFrameworks[0].id);
  const environmentsQuery = useQuery({
    queryKey: ["environments", organizationId],
    queryFn: () => getEnvironments(organizationId),
  });
  const { environment, selectEnvironment } = useSelectedEnvironment(
    organizationId,
    environmentsQuery.data,
  );
  const keysQuery = useQuery({
    queryKey: ["sdk-keys", organizationId, environment?.id],
    queryFn: () => getSdkKeys(organizationId, environment!.id),
    enabled: Boolean(environment),
  });
  const clientKey = keysQuery.data?.find((item) => item.type === "CLIENT")?.key ?? null;

  if (environmentsQuery.isError) {
    return (
      <p className="text-destructive text-sm" role="alert">
        {environmentsQuery.error.message}
      </p>
    );
  }
  if (!environment) {
    return (
      <p className="text-muted-foreground text-sm" role="status">
        Loading environments…
      </p>
    );
  }

  const keysLink = `/workspaces/${organizationId}/feature-toggles?env=${environment.id}&view=keys`;

  return (
    <div className="space-y-5">
      <div className="space-y-2">
        <p className="text-muted-foreground text-sm">
          Pick the environment your app runs in. The snippets use that environment’s client key.
        </p>
        <EnvironmentSwitcher
          environments={environmentsQuery.data ?? []}
          onSelect={selectEnvironment}
          selectedId={environment.id}
        />
      </div>
      <Tabs onValueChange={setFrameworkId} value={frameworkId}>
        <div className="overflow-x-auto">
          <TabsList aria-label="Framework" variant="line">
            {connectFrameworks.map((framework) => (
              <TabsTrigger key={framework.id} value={framework.id}>
                {framework.label}
              </TabsTrigger>
            ))}
          </TabsList>
        </div>
        {connectFrameworks.map((framework) => (
          <TabsContent key={framework.id} value={framework.id}>
            <ConnectFrameworkPanel
              baseUrl={sdkBaseUrl()}
              clientKey={clientKey}
              framework={framework}
              keysLink={keysLink}
            />
          </TabsContent>
        ))}
      </Tabs>
      <p className="text-muted-foreground text-sm">
        Manage keys on the{" "}
        <Link className="text-primary underline" to={keysLink}>
          Keys tab
        </Link>
        . The full REST reference is in the{" "}
        <Link className="text-primary underline" to="/docs/rest">
          docs
        </Link>
        .
      </p>
    </div>
  );
}
