# Contributing to TapTrail

Thanks for helping! TapTrail aims to stay small, private and easy for non-technical people to use.

Everyone taking part is expected to follow the [code of conduct](CODE_OF_CONDUCT.md).

## Reporting problems and proposing changes

- **Bugs, confusing wording, accessibility problems, translation fixes, ideas:** open an issue at
  <https://github.com/zuhairhalawa/TapTrail/issues>. Say which browser and device you used, what you did and what
  happened. Use only made-up screenshots; never attach a real guide that contains private information.
- **Security problems:** do not open an issue. Follow [SECURITY.md](SECURITY.md).
- **Changes:** this project uses GitHub pull requests against `main`. For anything larger than a small fix, open an
  issue first so the approach can be agreed before you write code. CI must pass (see below); it runs the same checks
  on every pull request.

## Ground rules

- **No backend, accounts, analytics or paid APIs.** Everything runs in the browser.
- **User content is untrusted.** Never inject it as HTML; never relax validation or the exported file's CSP to make something easier.
- Keep the exported guide **self-contained and offline**: no external scripts, styles, fonts or images.
- Use plain language in the UI. Every new string needs **both English and Arabic** (`src/i18n/en.ts`, `src/i18n/ar.ts`; the compiler enforces completeness).
- Prefer logical CSS (`ms-*`, `ps-*`, `text-start`) so right-to-left layouts keep working.

## Setup

You need git and Node.js 22.22.2+, 24.15.0+ or 26+ (see `engines` in `package.json`).

```bash
npm install
npx playwright install chromium firefox webkit   # only needed for browser tests
npm run dev                       # http://localhost:5173/TapTrail/
```

## Before you open a pull request

```bash
npm run typecheck
npm run lint
npm test              # unit + component tests (Vitest)
npm run coverage      # optional: the same tests with v8 coverage (reported, no threshold)
npm run test:workflows  # only if you change .github/workflows: no second path can publish or deploy the site
npm run build
npm run test:e2e      # builds, serves the production bundle, runs Playwright on Chromium, Firefox, WebKit and a phone profile
```

Add tests for behaviour you change. Security-relevant changes (import validation, export, redaction) need tests that try to break them. Do not weaken or delete a test to make it pass.

## Project layout

| Path | What lives there |
| --- | --- |
| `src/viewer/` | The viewer runtime (plain JS) and CSS, used by the app **and inlined into exported files** |
| `src/lib/` | Geometry, validation, image processing, storage (IndexedDB), export |
| `src/pages/`, `src/components/` | React UI |
| `src/i18n/` | English and Arabic strings |
| `e2e/` | Playwright tests (Chromium, Firefox, WebKit, mobile) and the README screenshot script |

## Changelog and releases

- Add a line under `Unreleased` in [CHANGELOG.md](CHANGELOG.md) for every change a user or contributor would notice.
- A release bumps the version in `package.json`, `APP_VERSION` in `src/lib/exportHtml.ts`, the `app` string in
  `stringifyProject` (`src/lib/validate.ts`), the version line in the README and `version` and `date-released` in
  `CITATION.cff`, and moves the `Unreleased` entries to a dated section. `src/lib/version.test.ts` fails if one of the
  first four is missed. Then tag `v<version>` on `main` and create the GitHub release with the changelog section as
  its notes.

## Commit style

Short imperative subject line, e.g. `Fix hotspot resize near image edge`.