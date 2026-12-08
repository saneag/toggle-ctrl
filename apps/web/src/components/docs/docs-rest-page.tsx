import { Link } from "react-router-dom";

import { useQuery } from "@tanstack/react-query";

import { getSdkOpenApi, listSdkEndpoints, sdkBaseUrl } from "../../utils/get-sdk-openapi.js";
import { DocsCodeBlock } from "./docs-code-block.js";
import { DocsSection } from "./docs-section.js";

const flagsRequest = `curl -X POST "$BASE/flags?reasons=true" \\
  -H "Authorization: Bearer $KEY" \\
  -H "Content-Type: application/json" \\
  -d '{"user":{"key":"user-123","attributes":{"country":"US","plan":"pro"}}}'`;

const flagsResponse = `{
  "environment": { "id": "Dev3kP9xQ2aL", "name": "Production" },
  "flags": { "new-checkout": true, "dark-mode": false },
  "reasons": { "new-checkout": { "kind": "RULE_MATCH", "ruleIndex": 0, "bucket": 1234 } },
  "evaluatedAt": "2026-12-07T19:00:00.000Z"
}`;

const rulesResponse = `{
  "environment": { "id": "Dev3kP9xQ2aL", "name": "Production" },
  "version": 42,
  "toggles": [
    {
      "id": "0d3f2f0e-6c8e-4c53-9a3b-5f0a0f6f9c11",
      "name": "new-checkout",
      "enabled": true,
      "targeting": {
        "allowKeys": [],
        "denyKeys": [],
        "rules": [
          {
            "conditions": [{ "attribute": "country", "operator": "in", "values": ["US", "CA"] }],
            "outcome": { "type": "rollout", "percentage": 25 }
          }
        ],
        "defaultRollout": 0
      }
    }
  ]
}`;

const errorResponse = `{ "error": { "code": "INVALID_KEY", "message": "The SDK key is not valid." } }`;

const errors = [
  ["400", "INVALID_REQUEST", "Bad body, missing user key, or too many attributes."],
  ["401", "MISSING_KEY", "No Authorization header."],
  ["401", "INVALID_KEY", "Unknown, revoked, or expired key."],
  ["403", "KEY_TYPE_NOT_ALLOWED", "A client key was used on /rules."],
  ["403", "ORIGIN_NOT_ALLOWED", "The request origin is not in the client key's list."],
  ["405", "", "A method the endpoint does not support. The body uses the same error shape."],
  [
    "429",
    "RATE_LIMITED",
    "Reserved for rate limiting, which is not enforced yet. Wait for the seconds in Retry-After.",
  ],
  [
    "429",
    "QUOTA_EXCEEDED",
    "Reserved for the monthly quota, which is not enforced yet. Retry-After says when it resets.",
  ],
  ["500", "INTERNAL", "Unexpected error. Never includes a stack trace."],
];

export function DocsRestPage() {
  const { data, isError, isPending } = useQuery({
    queryKey: ["sdk-openapi"],
    queryFn: getSdkOpenApi,
    retry: false,
  });
  const baseUrl = sdkBaseUrl();

  return (
    <>
      <div className="flex flex-col gap-3">
        <h1 className="text-3xl font-semibold">REST reference</h1>
        <p className="text-muted-foreground">
          Version 1 of the SDK API. A breaking change will use a new <code>/sdk/v2</code> path.
        </p>
      </div>

      <DocsSection id="endpoints" title="Endpoints">
        <p>
          Base URL: <code>{baseUrl}</code>
        </p>
        {isPending && <p className="text-muted-foreground text-sm">Loading endpoints...</p>}
        {isError && (
          <p className="text-muted-foreground text-sm" role="alert">
            Could not load the endpoint list. The sections below still describe every endpoint.
          </p>
        )}
        {data && (
          <div className="overflow-x-auto rounded-xl border">
            <table className="w-full text-left text-sm">
              <thead className="bg-muted">
                <tr>
                  <th className="p-3">Method</th>
                  <th className="p-3">Path</th>
                  <th className="p-3">Summary</th>
                </tr>
              </thead>
              <tbody>
                {listSdkEndpoints(data).map((endpoint) => (
                  <tr key={`${endpoint.method} ${endpoint.path}`} className="border-t">
                    <td className="p-3 font-mono">{endpoint.method}</td>
                    <td className="p-3 font-mono">{endpoint.path}</td>
                    <td className="p-3">{endpoint.summary}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <p className="text-muted-foreground text-sm">
          The machine-readable description is at <code>{baseUrl}/openapi.json</code>.
        </p>
      </DocsSection>

      <DocsSection id="authentication" title="Authentication">
        <p>
          Send the key in the <code>Authorization</code> header. <code>/health</code> needs no key.
        </p>
        <DocsCodeBlock label="Authorization header" code="Authorization: Bearer <key>" />
      </DocsSection>

      <DocsSection id="flags" title="POST /flags">
        <p>
          Client or server key. Evaluates every active flag in the key's environment for one user.
          The user needs a <code>key</code>. Attributes are optional strings, numbers, or booleans.
          Add <code>?reasons=true</code> to see why each flag has its value.
        </p>
        <DocsCodeBlock label="flags request" code={flagsRequest} />
        <DocsCodeBlock label="flags response" code={flagsResponse} />
        <p>
          <code>environment.id</code> identifies the environment. A flag that was deleted does not
          appear. An environment without flags returns <code>{`"flags": {}`}</code>.
        </p>
      </DocsSection>

      <DocsSection id="rules" title="GET /rules">
        <p>
          Server key only. Returns everything you need to evaluate locally. See the{" "}
          <Link className="underline" to="/docs/evaluation">
            evaluation algorithm
          </Link>
          .
        </p>
        <DocsCodeBlock label="rules response" code={rulesResponse} />
        <p>
          The response has an <code>ETag</code> header such as <code>"env-Dev3kP9xQ2aL-v42"</code>{" "}
          and <code>Cache-Control: no-cache</code>. Store the ETag and send it back in{" "}
          <code>If-None-Match</code>. When the rules did not change you get <code>304</code> with no
          body, so refreshing every few seconds is cheap.
        </p>
      </DocsSection>

      <DocsSection id="health" title="GET /health">
        <p>
          No key. Returns <code>{`{ "status": "ok" }`}</code>. Use it for uptime checks.
        </p>
      </DocsSection>

      <DocsSection id="errors" title="Errors">
        <p>Every error uses the same shape:</p>
        <DocsCodeBlock label="error response" code={errorResponse} />
        <div className="overflow-x-auto rounded-xl border">
          <table className="w-full text-left text-sm">
            <thead className="bg-muted">
              <tr>
                <th className="p-3">HTTP</th>
                <th className="p-3">Code</th>
                <th className="p-3">When</th>
              </tr>
            </thead>
            <tbody>
              {errors.map(([status, code, when]) => (
                <tr key={`${status} ${code}`} className="border-t">
                  <td className="p-3">{status}</td>
                  <td className="p-3 font-mono">{code}</td>
                  <td className="p-3">{when}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p>
          On any error, use your cached flags, then your default values. Do not let an error reach
          your users.
        </p>
      </DocsSection>

      <DocsSection id="rate-limits" title="Rate limits">
        <p>
          Rate limits per key are planned but not enforced yet. When they arrive, the API will
          answer <code>429</code> with a <code>Retry-After</code> header in whole seconds. Write
          your client to stop calling until that time has passed, and cache flags for each user to
          stay far below any limit.
        </p>
      </DocsSection>

      <DocsSection id="cors" title="Browsers">
        <p>
          The SDK API allows requests from any origin, so a client key works in a browser on any
          domain. Never use a server key in a browser.
        </p>
      </DocsSection>
    </>
  );
}
