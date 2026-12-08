# Changesets

Run `pnpm changeset` to describe a change to a published package. The release workflow opens a
version PR and publishes when it is merged. See `.github/workflows/release.yml`.

The workflow only runs when started by hand (Actions, Release, Run workflow). Before running it, or
before switching its trigger back to `push` on `main`:

1. Create the `toggle-ctrl` organization on npm and add an automation token as the `NPM_TOKEN`
   repository secret.
2. In the repository settings, allow GitHub Actions to create pull requests.
3. Let the workflow push its `changeset-release/main` branch: add `changeset-release/**` to the
   exclusions of the "Restrict branch creation" ruleset.
