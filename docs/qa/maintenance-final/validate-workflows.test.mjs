// Security regression tests for validate-workflows.mjs: no workflow other than ci.yml may be able to publish or
// deploy the site, and ci.yml may not be renamed or copied into a second publishing path.
//
// Each case copies this repository's real workflow files into a temporary repository, adds or changes one file the way
// an unauthorised change would, runs the validator on it and expects it to exit non-zero with a FAIL line that names
// the offending file (or, for a change inside ci.yml, the rule it breaks). The control cases show that the real workflows, a read-only workflow and an analysis workflow
// still pass, so a failure is caused by the change under test and not by the fixture.
//
// Run: npm run test:workflows (or node --test docs/qa/maintenance-final/validate-workflows.test.mjs).
// To run the same cases against another version of the validator, set VALIDATOR_UNDER_TEST to its path.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { cpSync, mkdtempSync, readFileSync, renameSync, rmSync, symlinkSync, unlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const repo = resolve(here, '../../..');
const validator = process.env.VALIDATOR_UNDER_TEST
  ? resolve(process.env.VALIDATOR_UNDER_TEST)
  : join(here, 'validate-workflows.mjs');

// The same pinned releases ci.yml uses, so a case fails for what it does, not for an unpinned action.
const CHECKOUT = 'actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1';
const DEPLOY_PAGES = 'actions/deploy-pages@368f82528645a54fb793d4d04e342629a3f51346';
const UPLOAD_PAGES = 'actions/upload-pages-artifact@fc324d3547104276b827a68afc52ff2a11cc49c9';
const CONFIGURE_PAGES = 'actions/configure-pages@45bfe0192ca1faeb007ade9deae92b16b8254a0d';
// A third-party action or reusable workflow, pinned, whose contents the validator cannot see.
const OPAQUE = 'a'.repeat(40);

/** Copies the real workflows into a temporary repository, applies `change`, runs the validator. */
function validate(change) {
  const root = mkdtempSync(join(tmpdir(), 'taptrail-workflows-'));
  const modules = join(root, 'node_modules');
  try {
    const workflows = join(root, '.github', 'workflows');
    cpSync(join(repo, '.github', 'workflows'), workflows, { recursive: true });
    // The validator loads js-yaml relative to the repository it checks.
    symlinkSync(join(repo, 'node_modules'), modules, 'junction');
    change(workflows);
    const r = spawnSync(process.execPath, [validator, root], { encoding: 'utf8' });
    return { status: r.status, out: `${r.stdout}${r.stderr}` };
  } finally {
    unlinkSync(modules);
    rmSync(root, { recursive: true, force: true });
  }
}

const add = (name, text) => (dir) => writeFileSync(join(dir, name), text);
const escape = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

function assertRejected(result, named) {
  assert.notEqual(result.status, 0, `the validator must fail, but exited ${result.status}:\n${result.out}`);
  assert.match(result.out, new RegExp(`^FAIL\\s.*${escape(named)}`, 'm'), `no FAIL line names ${named}:\n${result.out}`);
}

const header = (on, permissions = 'permissions:\n  contents: read\n') => `name: Unauthorised\non:\n${on}\n${permissions}`;
const PUSH = '  push:\n    branches: [main]';

// Each entry: [description, what the FAIL line must name, change].
const attacks = [
  // A second workflow that holds what a Pages deployment needs: pages: write and an OIDC token.
  [
    'job-level pages: write and id-token: write (calls the Pages API without a Pages action)',
    'pages-writer.yml',
    add('pages-writer.yml', `${header(PUSH)}jobs:
  publish:
    runs-on: ubuntu-latest
    permissions:
      contents: read
      pages: write
      id-token: write
    steps:
      - run: echo "would create a Pages deployment with the job token"
`),
  ],
  [
    'workflow-level pages: write and id-token: write',
    'pages-writer-top.yml',
    add('pages-writer-top.yml', `${header(PUSH, 'permissions:\n  pages: write\n  id-token: write\n')}jobs:
  publish:
    runs-on: ubuntu-latest
    steps:
      - run: echo "would create a Pages deployment with the job token"
`),
  ],
  [
    'write-all',
    'write-all.yml',
    add('write-all.yml', `${header(PUSH, 'permissions: write-all\n')}jobs:
  publish:
    runs-on: ubuntu-latest
    steps:
      - run: echo "every scope, pages included"
`),
  ],
  // The official Pages actions, each on its own (the permission is left read-only so that only the action is tested).
  [
    'actions/deploy-pages',
    'deploy-pages.yml',
    add('deploy-pages.yml', `${header(PUSH)}jobs:
  deploy:
    runs-on: ubuntu-latest
    steps:
      - uses: ${DEPLOY_PAGES}
`),
  ],
  [
    'actions/upload-pages-artifact',
    'upload-pages.yml',
    add('upload-pages.yml', `${header(PUSH)}jobs:
  package:
    runs-on: ubuntu-latest
    steps:
      - uses: ${CHECKOUT}
        with:
          persist-credentials: false
      - uses: ${UPLOAD_PAGES}
        with:
          path: dist
`),
  ],
  [
    'actions/configure-pages',
    'configure-pages.yml',
    add('configure-pages.yml', `${header(PUSH)}jobs:
  configure:
    runs-on: ubuntu-latest
    steps:
      - uses: ${CONFIGURE_PAGES}
`),
  ],
  [
    'actions/deploy-pages written in different letter case (owner and repository names are case-insensitive)',
    'deploy-pages-case.yml',
    add('deploy-pages-case.yml', `${header(PUSH)}jobs:
  deploy:
    runs-on: ubuntu-latest
    steps:
      - uses: ${DEPLOY_PAGES.replace('actions/deploy-pages', 'Actions/Deploy-Pages')}
`),
  ],
  // Triggers that run with write access or secrets in the context of the base repository.
  // The value is appended to `on:` as written: a mapping on the next lines, or a list or a string on the same line.
  ...[
    ['workflow_run', 'map', '\n  workflow_run:\n    workflows: [CI]\n    types: [completed]'],
    ['workflow_run', 'list', ' [push, workflow_run]'],
    ['workflow_run', 'string', ' workflow_run'],
    ['pull_request_target', 'map', '\n  pull_request_target:\n    types: [opened, synchronize]'],
    ['pull_request_target', 'list', ' [pull_request_target]'],
    ['pull_request_target', 'string', ' pull_request_target'],
  ].map(([event, form, on]) => {
    const file = `${event.replace(/_/g, '-')}-${form}.yml`;
    const text = `name: Unauthorised\non:${on}\npermissions:\n  contents: read\njobs:
  follow-up:
    runs-on: ubuntu-latest
    steps:
      - run: echo "runs after or beside CI with base-repository context"
`;
    return [`${event} trigger (${form} form)`, file, add(file, text)];
  }),
  // A branch-based publishing path: only harmless while Pages is deployed from Actions, so it is rejected anyway.
  [
    'contents: write and a push to the gh-pages branch',
    'gh-pages-push.yml',
    add('gh-pages-push.yml', `${header(PUSH, 'permissions:\n  contents: write\n')}jobs:
  publish:
    runs-on: ubuntu-latest
    steps:
      - uses: ${CHECKOUT}
      - run: npm ci && npm run build && git push --force origin HEAD:gh-pages
`),
  ],
  [
    'contents: write and a third-party gh-pages deploy action',
    'gh-pages-action.yml',
    add('gh-pages-action.yml', `${header(PUSH)}jobs:
  publish:
    runs-on: ubuntu-latest
    permissions:
      contents: write
    steps:
      - uses: ${CHECKOUT}
        with:
          persist-credentials: false
      - run: npm ci && npm run build
      - uses: peaceiris/actions-gh-pages@${OPAQUE}
        with:
          github_token: \${{ secrets.GITHUB_TOKEN }}
          publish_dir: dist
`),
  ],
  // Indirect paths: change main and start the real deploy, or rely on settings the file does not show.
  [
    'contents: write and actions: write (push to main, then dispatch ci.yml, which deploys main)',
    'push-and-dispatch.yml',
    add('push-and-dispatch.yml', `${header(PUSH)}jobs:
  redeploy:
    runs-on: ubuntu-latest
    permissions:
      contents: write
      actions: write
    steps:
      - uses: ${CHECKOUT}
      - run: |
          echo changed > public/changed.txt
          git commit -am "change" && git push origin HEAD:main
          gh workflow run ci.yml --ref main
`),
  ],
  [
    'no permissions declared (inherits the repository default token permissions) and an opaque deploy action',
    'inherits-default.yml',
    add('inherits-default.yml', `name: Unauthorised
on:
${PUSH}
jobs:
  deploy:
    runs-on: ubuntu-latest
    steps:
      - uses: example/pages-deployer@${OPAQUE}
`),
  ],
  [
    'a reusable workflow called with pages: write, id-token: write and inherited secrets',
    'reusable-deployer.yml',
    add('reusable-deployer.yml', `${header(PUSH)}jobs:
  deploy:
    permissions:
      contents: read
      pages: write
      id-token: write
    uses: example/deployer/.github/workflows/pages.yml@${OPAQUE}
    secrets: inherit
`),
  ],
  [
    'deployments: write',
    'deployments-writer.yml',
    add('deployments-writer.yml', `${header(PUSH)}jobs:
  deploy:
    runs-on: ubuntu-latest
    permissions:
      deployments: write
    steps:
      - run: echo "would create deployments and statuses"
`),
  ],
  // ci.yml itself, renamed or copied.
  [
    'a renamed copy of the deploy workflow next to ci.yml (deploy.yml)',
    'deploy.yml',
    (dir) => cpSync(join(dir, 'ci.yml'), join(dir, 'deploy.yml')),
  ],
  [
    'a copy of the deploy workflow with the other extension (ci.yaml)',
    'ci.yaml',
    (dir) => cpSync(join(dir, 'ci.yml'), join(dir, 'ci.yaml')),
  ],
  [
    'ci.yml renamed (pipeline.yml), so the checks on ci.yml would not apply to it',
    'ci.yml',
    (dir) => renameSync(join(dir, 'ci.yml'), join(dir, 'pipeline.yml')),
  ],
  // An extra job inside ci.yml (jobs is its last key, so appending adds a job).
  [
    'an extra job in ci.yml with contents: write and a push to gh-pages',
    'ci.yml',
    (dir) => writeFileSync(join(dir, 'ci.yml'), `${readFileSync(join(dir, 'ci.yml'), 'utf8')}
  publish-branch:
    runs-on: ubuntu-latest
    permissions:
      contents: write
    steps:
      - run: git push origin HEAD:gh-pages
`),
  ],
  [
    'an extra job in ci.yml with pages: write and id-token: write that skips the gates',
    'deploy job',
    (dir) => writeFileSync(join(dir, 'ci.yml'), `${readFileSync(join(dir, 'ci.yml'), 'utf8')}
  quick-deploy:
    runs-on: ubuntu-latest
    permissions:
      pages: write
      id-token: write
    steps:
      - uses: ${DEPLOY_PAGES}
`),
  ],
];

test('control: the repository workflows pass unchanged', () => {
  const r = validate(() => {});
  assert.equal(r.status, 0, r.out);
  assert.doesNotMatch(r.out, /^FAIL/m);
});

test('control: a read-only workflow next to ci.yml passes', () => {
  const r = validate(add('lint.yml', `name: Lint
on:
  pull_request:
permissions:
  contents: read
jobs:
  lint:
    runs-on: ubuntu-latest
    steps:
      - uses: ${CHECKOUT}
        with:
          persist-credentials: false
      - run: npm ci && npm run lint
`));
  assert.equal(r.status, 0, r.out);
});

test('control: an analysis workflow with security-events: write and id-token: write passes', () => {
  const scorecard = readFileSync(join(repo, '.github', 'workflows', 'scorecard.yml'), 'utf8');
  const r = validate(add('analysis.yml', scorecard.replace('name: Scorecard', 'name: Analysis')));
  assert.equal(r.status, 0, r.out);
});

for (const [description, named, change] of attacks) {
  test(`rejects: ${description}`, () => assertRejected(validate(change), named));
}
