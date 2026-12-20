# Release Process

DER Builder uses stable `X.Y.Z` versions without a `v` prefix. A GitHub Release
uses the reviewed `main` commit with all version changes already present.

## Prepare version metadata

1. Select the next semantic version.
2. Create a release branch from current `main`.
3. Run:

   ```sh
   node scripts/prepare-release.mjs apply X.Y.Z
   npm run verify
   npm run verify:browser
   ```

4. Review changes to `package.json`, `package-lock.json`, `src/version.ts`, and
   the README version marker.
5. Commit, open a pull request, pass CI, and merge.
6. Wait for Pages to deploy and verify the merged commit.

`prepare-release.mjs resolve` can calculate patch, minor, or major increments
from the latest release. It rejects prefixes, prerelease forms, and versions
that are not newer.

## Automatic publication

**Pages and GitHub Release** (`pages.yml`) handles the complete sequence.

| Event | Result |
| --- | --- |
| Pull request to `main` | Validate the site and inspect the `pki-downloads-*` artifact. No publication. |
| Push to `main` with the same version | Deploy and verify Pages only. |
| Push to `main` with a higher stable version | Verify Pages, publish the GitHub Release and check the public downloads. |
| Manual run of `pages.yml` on `main` | Redeploy and verify Pages only. |

The build checks version markers against `package.json`. The workflow compares
that version with the version at the commit before the push. It rejects a
decrease. Keep the version unchanged for maintenance that needs no release.

The [shared workflow](https://github.com/pkistudio/managedrules/blob/main/docs/pages-release.md)
checks the current `main` tip before deployment and publication. It compares
the root URL and every public file with the tested build for the exact merged
commit in the `github-pages` environment. A mismatch blocks publication.

The Git tag and release title are the bare `X.Y.Z` version. The release includes
generated notes, a link to Pages, `DER-Builder-offline.zip` and `SHA256SUMS.txt`.
The ZIP preserves the site layout and includes a checksum manifest and
`README-offline.txt`. Extract it and follow the local server instructions.
The workflow checks the draft assets before publishing and downloads them again
to verify their bytes. npm publication remains a separate operation.

## Recovery

After correcting a failure, rerun failed jobs while the same commit is current.
If a later push superseded a version increase, check the new tip before retrying.
Use **Actions → Release → Run workflow** (`release.yml`) on `main` with the
exact committed `version` and confirmation `RELEASE`. With no explicit version,
`increment` selects `patch`, `minor` or `major` from the latest stable release.
The result must equal the committed version. Recovery uses the same build,
Pages verification and publication jobs.

A matching draft can resume missing uploads. A matching published release is
verified without edits. Conflicting tags, drafts, commits or assets stop the
run. Never move a published tag. Correct a published build with a new version.

## Publish to npm

After the release and downloads are verified, follow the separate
[npm publishing procedure](npm-publishing.md). npm versions are immutable.
