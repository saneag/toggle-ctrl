import { Link } from "react-router-dom";

import { DocsSection } from "./docs-section.js";

export function DocsOverviewPage() {
  return (
    <>
      <div className="flex flex-col gap-3">
        <h1 className="text-3xl font-semibold">Use Toggle Ctrl from any backend</h1>
        <p className="text-muted-foreground">
          Read feature flags from a backend written in C# .NET, Java, Python, Go, PHP, or any other
          language. You need a server key and plain HTTP. No package is required.
        </p>
      </div>

      <DocsSection id="modes" title="Two ways to integrate">
        <div className="overflow-x-auto rounded-xl border">
          <table className="w-full text-left text-sm">
            <thead className="bg-muted">
              <tr>
                <th className="p-3">Approach</th>
                <th className="p-3">How</th>
                <th className="p-3">Good for</th>
              </tr>
            </thead>
            <tbody>
              <tr className="border-t">
                <td className="p-3 font-medium">Remote evaluation</td>
                <td className="p-3">
                  <code>POST /flags</code> with a server key and the user, once per user, with a
                  short cache.
                </td>
                <td className="p-3">Simple integration, few users per second.</td>
              </tr>
              <tr className="border-t">
                <td className="p-3 font-medium">Local evaluation</td>
                <td className="p-3">
                  <code>GET /rules</code> at startup and on refresh, then evaluate in your backend.
                </td>
                <td className="p-3">High traffic, no request per user.</td>
              </tr>
            </tbody>
          </table>
        </div>
        <p>
          Local evaluation means porting the evaluator to your language. The{" "}
          <Link className="underline" to="/docs/evaluation">
            evaluation algorithm
          </Link>{" "}
          page describes every step and offers test vectors so your port gives the same answers as
          Toggle Ctrl.
        </p>
      </DocsSection>

      <DocsSection id="keys" title="Keys">
        <p>
          Every environment of a workspace has its own keys. Create them in the SDK keys section of
          the workspace.
        </p>
        <ul className="list-disc pl-6">
          <li>
            A <strong>server key</strong> can call <code>/flags</code> and <code>/rules</code>. It
            is secret.
          </li>
          <li>
            A <strong>client key</strong> can only call <code>/flags</code>. It is meant for
            browsers and mobile apps, so it can only return flag values and never your rules.
          </li>
        </ul>
        <p>
          Send the key as <code>Authorization: Bearer &lt;key&gt;</code>. The key decides which
          environment you read.
        </p>
      </DocsSection>

      <DocsSection id="precedence" title="Precedence">
        <p>For one user and one flag, the first matching step decides:</p>
        <ol className="list-decimal pl-6">
          <li>The flag is off in the environment: off.</li>
          <li>The flag has no targeting: on.</li>
          <li>The user key is in the deny list: off.</li>
          <li>The user key is in the allow list: on.</li>
          <li>The first targeting rule whose conditions all match decides.</li>
          <li>Otherwise the default rollout percentage decides.</li>
        </ol>
      </DocsSection>

      <DocsSection id="security" title="Security note">
        <p>
          Keep server keys in configuration or a secret store. Never put one in source code, a web
          page, or a mobile app. If a server key leaks, revoke it in the dashboard and create a new
          one. Do not send personal data as user attributes unless a targeting rule needs it: Toggle
          Ctrl does not store attributes, but they travel with every request.
        </p>
      </DocsSection>

      <DocsSection id="caching" title="Cache the answers">
        <p>
          Every call to <code>/flags</code> and <code>/rules</code> counts toward usage. Cache the
          flags for each user for a short time (for example 60 seconds) and use the default value
          when a request fails. The{" "}
          <Link className="underline" to="/docs/guides">
            guides
          </Link>{" "}
          show how.
        </p>
      </DocsSection>
    </>
  );
}
