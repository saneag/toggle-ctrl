import { Link } from "react-router-dom";

import { clientKeyPlaceholder, fillSnippet } from "./connect-snippets.js";
import type { ConnectFrameworkPanelProps } from "./connect.types.js";
import { DocsCodeBlock } from "./docs/docs-code-block.js";

export function ConnectFrameworkPanel({
  framework,
  clientKey,
  baseUrl,
  keysLink,
}: ConnectFrameworkPanelProps) {
  const key = clientKey ?? clientKeyPlaceholder;

  return (
    <div className="space-y-4">
      {framework.keyType === "server" && (
        <p className="text-muted-foreground text-sm">
          This needs a secret server key. Keep it out of browser code.{" "}
          <Link className="text-primary underline" to={keysLink}>
            Create a server key
          </Link>
        </p>
      )}
      {framework.keyType === "client" && !clientKey && (
        <p className="text-muted-foreground text-sm">
          This environment has no client key yet. An admin can{" "}
          <Link className="text-primary underline" to={keysLink}>
            create one
          </Link>
          .
        </p>
      )}
      {framework.keyType === "none" && (
        <p className="text-muted-foreground text-sm">
          Without a key the SDK never calls the service. Flags come from the defaults in your code
          and from overrides stored on this device.
        </p>
      )}
      {framework.install && (
        <div className="space-y-2">
          <h3 className="text-sm font-semibold">Install</h3>
          <DocsCodeBlock code={framework.install} label="install command" />
        </div>
      )}
      {framework.snippets.map((snippet) => (
        <div className="space-y-2" key={snippet.title}>
          <h3 className="text-sm font-semibold">{snippet.title}</h3>
          <DocsCodeBlock
            code={fillSnippet(snippet.code, key, baseUrl)}
            label={`${framework.label} snippet`}
          />
        </div>
      ))}
    </div>
  );
}
