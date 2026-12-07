# 12 REST API for backends

Status: Draft for review. Depends on: 04. Blocks: none.

## Goal

A customer with a backend in any language (for example C# .NET, Java, Python, Go, PHP) can read
flags from Toggle Ctrl with a server key and plain HTTP, without an npm package.

## Two ways to integrate

| Approach          | How                                                                                   | Good for                                 |
| ----------------- | ------------------------------------------------------------------------------------- | ---------------------------------------- |
| Remote evaluation | `POST /api/sdk/v1/flags` with a server key and the user, per user, with a short cache | Simple integration, few users per second |
| Local evaluation  | `GET /api/sdk/v1/rules` once at startup and on refresh, then evaluate in the backend  | High traffic, no request per user        |

Local evaluation requires porting the evaluator. To make that possible:

- Publish the evaluation algorithm as a written specification: precedence order, operators, string
  comparison, MurmurHash3 x86 32-bit with seed 0 over UTF-8 `toggleId:userKey`, 10,000 buckets.
- Publish `golden.json` from spec 02 so ports can verify they produce identical results.

## Documentation

Public pages in the web app, no login required, at `/docs`:

1. **Overview:** modes, keys, precedence, and the security note.
2. **REST reference:** authentication, both endpoints, request and response examples, error codes,
   rate limits, ETag usage. Generated tables from `/api/sdk/v1/openapi.json` where practical.
3. **Evaluation algorithm:** the specification above, plus a link to download `golden.json`.
4. **Guides:** curl, C# .NET, Node without the SDK, Python.

The dashboard connect page (spec 06) links to these pages.

## C# .NET guide content

A complete, copy-paste example that the guide walks through:

- `ToggleCtrlClient` registered with `IHttpClientFactory` and `AddHttpClient`, base address and
  `Authorization: Bearer` from configuration (`ToggleCtrl:ServerKey`, never in source code).
- `Task<bool> IsEnabledAsync(string flag, ToggleCtrlUser user, bool defaultValue)`:
  calls `/flags`, caches the user's flags in `IMemoryCache` for a configurable time (for example
  60 seconds), and returns `defaultValue` on any error or timeout (2 seconds).
- Registration in `Program.cs` and use from a minimal API endpoint.
- Notes: keep the server key secret, handle `429` by honoring `Retry-After`, prefer local
  evaluation when traffic is high.

The guide code is compiled and run in CI against the local API (a small `dotnet` test project in
`examples/dotnet`), so the documentation cannot drift from the API.

## Edge cases

- Backends calling `/flags` for every request with no cache count toward usage. The guides must
  recommend caching.
- Time zones are irrelevant: responses contain no time-dependent rules.

## Testing

- CI job runs the curl examples (as a shell script) and the .NET example against the local API.
- Link check over the docs pages.

## Out of scope

Official SDK packages for .NET, Java, Python, Go (future work, guided by demand), OpenFeature
providers.
