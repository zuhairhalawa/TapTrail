# Changelog

All notable changes to TapTrail are documented here. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project uses
[Semantic Versioning](https://semver.org/). TapTrail is a web application: a release is a Git tag and a GitHub
release, and the site at <https://zuhairhalawa.github.io/TapTrail/> is deployed from `main`. Nothing is published to npm.

## [Unreleased]

### Fixed

- CI's `npm audit` step failed on 9 advisories in development tools (cross-spawn, semver, minimatch and the
  typescript-eslint packages), which would have blocked the next deployment. The lockfile was updated within the
  existing version ranges; no runtime package changed.
- The README said Node.js 20 or later, but the test tools need `^22.22.2 || ^24.15.0 || >=26.0.0`. That range is now
  in `engines` in `package.json` and in the README and CONTRIBUTING.md.
- The browser test for Ctrl/Cmd-clicks on Preview failed on macOS, because its event log recorded only the Ctrl key.

### Added

- CodeQL analysis of the code and the workflows, and the OpenSSF Scorecard workflow.
- Dependabot updates for npm packages and GitHub Actions.
- `npm run coverage` (Vitest with v8 coverage, no threshold); CI writes the totals to the run summary.
- A CI job that type-checks, tests and builds on Node.js 24 and 26. The site is still built on Node.js 22.
- Tests that the version in exported guides, project files and the README matches `package.json`.
- `CHANGELOG.md`, `CITATION.cff`, `CODE_OF_CONDUCT.md`, and a section in CONTRIBUTING.md on reporting problems and
  proposing changes.

### Changed

- Every GitHub Action is pinned to a full commit SHA, and checkouts no longer persist the token.
  `validate-workflows.mjs` checks both. It now also allows analysis workflows next to `ci.yml`, while checking that
  none of them can publish to GitHub Pages or change `main`: they must declare their permissions, may write only
  code-scanning results and an OIDC token, use no Pages action and have no `pull_request_target` or `workflow_run`
  trigger. Security regression tests for these rules (`npm run test:workflows`) run in CI.

## [0.1.1] - 2026-10-29

A maintenance release with fixes only.

### Fixed

- Studio thumbnails paint pending redactions into the image instead of showing the uncovered pixels.
- Project import is atomic: a failed import no longer leaves orphaned image records behind.
- Preview opens only after the latest edit is saved.
- Leaving the editor through any internal link or the browser's Back and Forward buttons saves pending edits first.
  If saving fails, the editor stays open with retry, backup and an explicit "Leave without saving".
- A race between fast Back navigation and a pending save is fixed, and dialog fields are reset when a dialog opens
  instead of in a later effect, so they no longer show stale values. Guide creation no longer depends on retyping input that was lost.

### Changed

- GitHub Pages is deployed by the CI workflow only after typecheck, lint, unit tests, the build, `npm audit` and all
  four browser test legs have passed for the same commit. The separate `pages.yml` workflow, which could publish
  before the browser tests finished, was removed. See `docs/release-workflow-risk.md`.

## [0.1.0] - 2026-10-28

First public release.

### Added

- Creator studio: add screenshots (choose, drag and drop, or paste), draw, move and resize one rectangular tap area per
  step with mouse, touch or keyboard, write an instruction, and reorder, duplicate or delete steps.
- Interactive viewer with progress, Back and Next, keyboard navigation, a completion screen and reduced-motion support.
- Export of one self-contained HTML guide that works offline under a strict Content-Security-Policy, and of an
  editable `.taptrail.json` project file that can be imported again.
- Manual redaction painted into the exported pixels; every upload is re-encoded, which drops embedded metadata.
- Local drafts in IndexedDB, print layout, English and Arabic (right-to-left) interface, light and dark appearance.
- A built-in sample guide for a fictional app.

### Fixed

- Fixed during final QA before the release: the mobile editor could be wider than the screen, resize handles hid
  small tap areas on touch screens, the storage note showed sizes in an unhelpful unit, and the privacy page
  overstated offline use.

[Unreleased]: https://github.com/zuhairhalawa/TapTrail/compare/v0.1.1...HEAD
[0.1.1]: https://github.com/zuhairhalawa/TapTrail/compare/v0.1.0...v0.1.1
[0.1.0]: https://github.com/zuhairhalawa/TapTrail/releases/tag/v0.1.0
