import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import test from 'node:test';

const root = new URL('../', import.meta.url);

test('allows only the published DerEditor package from the PkiStudio scope', async () => {
  const packageJson = JSON.parse(await readFile(new URL('package.json', root), 'utf8')) as {
    dependencies: Record<string, string>;
  };
  const pkistudioDependencies = Object.entries(packageJson.dependencies)
    .filter(([name]) => name.startsWith('@pkistudio/'));
  assert.deepEqual(pkistudioDependencies, [['@pkistudio/dereditor', '0.1.4']]);
});

test('uses no forbidden PkiStudio imports or repository coupling', async () => {
  const files = await sourceFiles(new URL('src', root));
  const source = (await Promise.all(files.map((file) => readFile(file, 'utf8')))).join('\n');
  assert.doesNotMatch(source, /@pkistudio\/(?:asn1instancebuilder|certgadgets|pkistudiojs|x509gadgets)/);
  assert.doesNotMatch(source, /github\.com\/pkistudio|raw\.githubusercontent\.com\/pkistudio/);
  assert.doesNotMatch(source, /from ['"]@pkistudio\/dereditor\/(?:app|static|docs|manuals)/);
});

test('uses only published DerEditor icon exports with no internal path', async () => {
  const mainSource = await readFile(new URL('src/main.ts', root), 'utf8');
  const appSource = await readFile(new URL('src/internal/app/main.ts', root), 'utf8');
  assert.match(mainSource, /@pkistudio\/dereditor\/pkistudio\.ico/);
  assert.match(appSource, /@pkistudio\/dereditor\/dereditor\.ico/);
  assert.doesNotMatch(`${mainSource}\n${appSource}`, /@pkistudio\/dereditor\/app\/static/);
});

test('application source has no remote transport and production CSP denies connections', async () => {
  const files = await sourceFiles(new URL('src', root));
  const source = (await Promise.all(files.map((file) => readFile(file, 'utf8')))).join('\n');
  assert.doesNotMatch(source, /\bfetch\s*\(|XMLHttpRequest|WebSocket|EventSource|sendBeacon/);
  const adapterSource = await readFile(new URL('src/dereditor-adapter.ts', root), 'utf8');
  assert.match(adapterSource, /oidResolver:\s*DerEditorOidResolver/);
  const html = await readFile(new URL('index.html', root), 'utf8');
  assert.match(html, /connect-src 'none'/);
});

test('lockfile contains no additional PkiStudio package', async () => {
  const lockfile = JSON.parse(await readFile(new URL('package-lock.json', root), 'utf8')) as {
    packages: Record<string, unknown>;
  };
  const installed = Object.keys(lockfile.packages)
    .filter((path) => path.startsWith('node_modules/@pkistudio/'));
  assert.deepEqual(installed, ['node_modules/@pkistudio/dereditor']);
});

test('package exposes only controlled public entry points', async () => {
  const packageJson = JSON.parse(await readFile(new URL('package.json', root), 'utf8')) as {
    exports: Record<string, unknown>;
    files: string[];
  };
  assert.deepEqual(Object.keys(packageJson.exports), ['.', './core', './validation', './app', './styles.css']);
  assert.deepEqual(packageJson.files, ['dist', 'docs', 'README.md', 'LICENSE']);
});

test('CI runs browser coverage without checking out another PkiStudio repository', async () => {
  const workflow = await readFile(new URL('.github/workflows/ci.yml', root), 'utf8');
  assert.match(workflow, /actions\/checkout@v6/);
  assert.match(workflow, /playwright install --with-deps chromium/);
  assert.match(workflow, /npm run test:e2e/);
  assert.doesNotMatch(workflow, /pkistudio\/(?:asn1instancebuilder|dereditor|x509gadgets)/i);
});

test('stages the checked site and delegates publication to one pinned workflow', async () => {
  const workflow = await readFile(new URL('.github/workflows/pages.yml', root), 'utf8');
  const [build, publish] = workflow.split('\n  publish:\n');
  assert.ok(build && publish, 'The build and publish jobs must be separate');
  assert.doesNotMatch(build, /^  (push|pull_request):/m);
  assert.match(build, /value: \$\{\{ jobs\.publish\.outputs\.release-url \}\}/);
  assert.match(build, /npm-id: \$\{\{ steps\.npm\.outputs\.artifact-id \}\}/);
  assert.match(build, /integrity: \$\{\{ steps\.npm\.outputs\.integrity \}\}/);
  assert.match(build, /commit: \$\{\{ steps\.npm\.outputs\.commit \}\}/);
  assert.match(build, /if: github\.event_name == 'push' \|\| github\.event_name == 'pull_request'/);
  assert.match(build, /^  workflow_dispatch:$/m);
  assert.match(build, /^  workflow_call:$/m);
  assert.match(build, /github\.event\.repository\.default_branch/);
  assert.match(build, /contents: read/);
  assert.doesNotMatch(build, /: write/);
  assert.match(build, /fetch-depth: 0/);
  assert.match(build, /persist-credentials: false/);
  assert.match(build, /github\.event\.before \|\| github\.event\.pull_request\.base\.sha/);
  const stage = build.match(/uses: pkistudio\/managedrules\/actions\/stage-pages@([a-f0-9]{40})$/m);
  assert.ok(stage && stage[1]);
  assert.ok(build.includes('site: dist\n'));
  for (const command of [
    'node scripts/prepare-release.mjs apply "$version"', 'npm ci', 'npm test', 'npm run check',
    'npm audit --audit-level=high', 'npm run build', 'npm run test:e2e', 'npm run pack:dry-run',
    "connect-src 'none'", 'git diff --check', 'git diff --exit-code'
  ]) {
    assert.ok(build.slice(0, build.indexOf(stage[0])).includes(command), command);
  }
  assert.match(publish, /needs: build/);
  assert.match(publish, /contents: write/);
  assert.match(publish, /pages: write/);
  assert.match(publish, /id-token: write/);
  assert.ok(publish.includes('uses: pkistudio/managedrules/.github/workflows/pages-release.yml@' + stage[1] + '\n'));
  assert.match(publish, /product: DER-Builder$/m);
  assert.match(publish, /tag-prefix: ''$/m);
  assert.match(publish, /standalone: false/);
  assert.match(publish, /version: \$\{\{ needs\.build\.outputs\.version \}\}/);
  assert.match(publish, /previous-version: \$\{\{ needs\.build\.outputs\.previous \}\}/);
  assert.match(publish, /requested-version: \$\{\{ inputs\.release_version \|\| '' \}\}/);
  assert.match(publish, /index-sha256: \$\{\{ needs\.build\.outputs\.sha \}\}/);
  assert.match(publish, /artifact-id: \$\{\{ needs\.build\.outputs\.id \}\}/);
  assert.doesNotMatch(workflow, /gh release create|git (tag|push)|npm publish|secrets\.|pull_request_target/);
  assert.doesNotMatch(workflow, /pkistudio\/(?:asn1instancebuilder|dereditor|x509gadgets)/i);
});

test('repository Markdown documentation is English-only', async () => {
  const markdownFiles = [
    new URL('README.md', root),
    new URL('AGENTS.md', root),
    ...await markdownFilesUnder(new URL('docs', root))
  ];
  for (const file of markdownFiles) {
    const source = await readFile(file, 'utf8');
    assert.doesNotMatch(source, /[\u3040-\u30ff\u3400-\u9fff]/, `${file.pathname} contains non-English prose`);
    if (!file.pathname.includes('/docs/refs/')) {
      assert.doesNotMatch(source, /\basn1ib\b/i, `${file.pathname} contains the retired public prefix`);
    }
  }
});

async function sourceFiles(directory: URL): Promise<URL[]> {
  const entries = await readdir(directory, { withFileTypes: true });
  const files: URL[] = [];
  for (const entry of entries) {
    const path = new URL(`${entry.name}${entry.isDirectory() ? '/' : ''}`, directory.href.endsWith('/') ? directory : new URL(`${directory.href}/`));
    if (entry.isDirectory()) files.push(...await sourceFiles(path));
    else if (entry.isFile() && entry.name.endsWith('.ts')) files.push(path);
  }
  return files;
}

async function markdownFilesUnder(directory: URL): Promise<URL[]> {
  const entries = await readdir(directory, { withFileTypes: true });
  const files: URL[] = [];
  for (const entry of entries) {
    const path = new URL(`${entry.name}${entry.isDirectory() ? '/' : ''}`, directory.href.endsWith('/') ? directory : new URL(`${directory.href}/`));
    if (entry.isDirectory()) files.push(...await markdownFilesUnder(path));
    else if (entry.isFile() && entry.name.endsWith('.md')) files.push(path);
  }
  return files;
}
