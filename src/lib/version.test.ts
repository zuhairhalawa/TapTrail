import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { APP_VERSION, buildStandaloneHtml } from './exportHtml';
import { stringifyProject, type ProjectGuideData } from './validate';
import { fakeImageDataUrl, sampleViewerData } from '../test/fixtures';

// The version is written by hand in several places. A release bumps package.json; these tests make sure the copies
// that users see (exported files, project files, README) were bumped with it.
const read = (file: string) => readFileSync(resolve(process.cwd(), file), 'utf8');
const pkgVersion = (JSON.parse(read('package.json')) as { version: string }).version;

describe('version strings match package.json', () => {
  it('APP_VERSION and the generator tag of exported guides', async () => {
    expect(APP_VERSION).toBe(pkgVersion);
    const html = await buildStandaloneHtml(sampleViewerData());
    expect(html).toContain(`<meta name="generator" content="TapTrail ${pkgVersion}">`);
  });

  it('the app field of exported project files', () => {
    const guide: ProjectGuideData = {
      title: 'Version check',
      description: '',
      lang: 'en',
      steps: [{ instruction: 'Tap', image: fakeImageDataUrl('png'), width: 10, height: 10, hotspot: null }],
    };
    expect(JSON.parse(stringifyProject(guide)).app).toBe(`TapTrail ${pkgVersion}`);
  });

  it('the version line in the README', () => {
    // Escape every regular-expression character, not only the dots, so the version is matched literally.
    const literal = pkgVersion.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    expect(read('README.md')).toMatch(new RegExp(`^Version ${literal} · `, 'm'));
  });
});
