# Deployment

DER Builder is deployed as static files to the project site at
`https://pkistudio.github.io/derbuilder/`. Vite uses a relative production base
so hashed assets remain valid below the repository path.

## One-time setup

1. In GitHub, open **Settings → Pages**.
2. Set **Build and deployment → Source** to **GitHub Actions**.
3. Confirm that workflow permissions permit GitHub Actions to create Pages
   deployments.
4. Apply the repository rules described in
   [GitHub prerequisites](github-prerequisites.md).

No server, secret, or runtime configuration is required for the application.

## Automatic deployment

`npm-publish.yml` calls `pages.yml` to validate pull requests without deploying. A push
to `main` or a manual Pages run on `main` follows these steps.

1. installs the exact lockfile with Node.js 24;
2. audits dependencies;
3. runs unit, type, build, browser, and package checks;
4. verifies the local-only CSP and transport boundary;
5. rejects generated source changes;
6. uploads `dist` as the Pages artifact;
7. deploys to the `github-pages` environment; and
8. downloads every published file and compares it byte-for-byte with the
   retained build artifact.

Deployments are serialized. A stale commit cannot replace the current site.
On a version increase, the same run then publishes the GitHub Release,
verifies public downloads and publishes the tested npm package. See the [release process](release-process.md).

## Local production check

```sh
npm ci
npm run verify:browser
npm run pack:dry-run
npm run preview
```

Open the preview URL, build a NamedObject, and confirm that a new editable
DerEditor tab displays the generated DER. Browser developer tools should show
no external requests.

## Failure handling

Do not create a release if Pages did not successfully deploy the exact `main`
commit. Fix the failing validation or deployment in a pull request and allow a
new deployment to finish. See the
[recovery instructions](release-process.md#recovery) for an interrupted run.
