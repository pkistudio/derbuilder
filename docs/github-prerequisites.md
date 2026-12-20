# GitHub Prerequisites

## Repository settings

- Keep `main` as the default branch.
- Set GitHub Pages to use **GitHub Actions**.
- Permit workflows to read repository contents.
- Create protected `github-pages` and `npm` environments.
- Keep Actions and reusable workflows restricted to trusted sources according
  to the organization policy.

Allow the GitHub-owned actions and the commit-pinned `pkistudio/managedrules`
workflow `.github/workflows/pages-release.yml` and actions `stage-pages`,
`stage-npm` and `publish-npm`. Review and update all pins together.
Pull requests can only validate and package. The Pages job uses `pages: write`
and OIDC. Only the GitHub Release job uses `contents: write`. The npm job has
`contents: read` and `id-token: write`, runs in the `npm` environment, and
uses Trusted Publishing. The automatic path needs no personal access token.

## Branch rules

Protect `main` with pull requests and required status checks. Require the CI
validation job, prevent force pushes and deletion, and require branches to be
up to date when the repository policy calls for it. Administrators should use
the same reviewed path for version metadata changes.

## Pages environment

The `github-pages` environment is used by GitHub's deployment action. Its URL
is the DER Builder Pages site. The deployment job needs `contents: read`,
`pages: write`, and `id-token: write`.

## npm environment

Limit the `npm` environment to the branch `main` with no tag rules or manual
gates. Configure the existing package's [Trusted Publisher](npm-publishing.md)
for `pkistudio/derbuilder`, `npm-publish.yml` and environment `npm`.

## Manual workflow access

Limit release recovery and npm workflow dispatch to trusted maintainers. Both workflows
require typed confirmation values and validate package identity, versions, and
release state; GitHub permissions remain the final authorization boundary.
