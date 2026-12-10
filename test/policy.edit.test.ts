/**
 * Permission policy, editor side (docs/CONTRACT.md section 3.2).
 * The editor writes only to this run's working branch, in this run's sandbox, never to main.
 */
import { describe, expect, it } from 'vitest';
import { createPermissionPolicy } from '../src/policy';
import type { EditRequest } from '../src/types';
import { makeConfig, makeCtx, RUN_ID, SANDBOX_ID, WORKING_BRANCH } from './support/builders';

const policy = (over: Parameters<typeof makeConfig>[0] = {}) => createPermissionPolicy(makeConfig(over));
const ctx = makeCtx();

const edit = (over: Partial<EditRequest> = {}): EditRequest => ({
  sandboxId: SANDBOX_ID,
  branch: WORKING_BRANCH,
  summary: 'Add alt text to the logo',
  edits: [{ path: 'src/index.html', find: '<img src="logo.png">', replace: '<img src="logo.png" alt="Acme logo">' }],
  ...over,
});
const oneEditAt = (path: string): EditRequest => edit({ edits: [{ path, find: 'a', replace: 'b' }] });

describe('editor: allowed', () => {
  it('allows a small edit on the working branch in this sandbox', () => {
    expect(policy().checkEdit(edit(), ctx)).toEqual({ allowed: true });
  });

  it.each(['src/index.html', 'css/app.css', 'components/Nav.tsx', 'public/about.htm'])('allows the path %s', (path) => {
    expect(policy().checkEdit(oneEditAt(path), ctx)).toEqual({ allowed: true });
  });

  it('allows as many files as the config says, and no more', () => {
    const three = edit({ edits: ['a.html', 'b.html', 'c.html'].map((path) => ({ path, find: 'x', replace: 'y' })) });
    const four = edit({ edits: ['a.html', 'b.html', 'c.html', 'd.html'].map((path) => ({ path, find: 'x', replace: 'y' })) });
    expect(policy().checkEdit(three, ctx)).toEqual({ allowed: true });
    expect(policy().checkEdit(four, ctx)).toMatchObject({ allowed: false, code: 'EDIT_TOO_LARGE' });
  });
});

describe('editor: never writes to main, under any spelling', () => {
  it.each([
    'main',
    'refs/heads/main',
    'origin/main',
    'refs/remotes/origin/main',
    'heads/main',
    'MAIN',
    'Main',
    ' main',
    'main ',
    'master',
    'refs/heads/master',
    'develop',
    'HEAD',
  ])('denies branch %j as protected', (branch) => {
    expect(policy().checkEdit(edit({ branch }), ctx)).toMatchObject({ allowed: false, code: 'BRANCH_PROTECTED' });
  });

  it('treats the configured base branch as protected, whatever it is called', () => {
    const p = policy({ baseBranch: 'trunk', sandbox: { protectedBranches: ['trunk'] } });
    expect(p.checkEdit(edit({ branch: 'trunk' }), makeCtx({ baseBranch: 'trunk' }))).toMatchObject({
      allowed: false,
      code: 'BRANCH_PROTECTED',
    });
  });

  it.each([
    'a11yproof/other-run',
    `${WORKING_BRANCH}/extra`,
    `${WORKING_BRANCH} `,
    'feature/x',
    '',
    `a11yproof/../${RUN_ID}`,
    `a11yproof/${RUN_ID}\u200b`,
  ])('denies any branch that is not exactly the working branch: %j', (branch) => {
    const d = policy().checkEdit(edit({ branch }), ctx);
    expect(d.allowed).toBe(false);
    if (!d.allowed) expect(['BRANCH_NOT_ALLOWED', 'BRANCH_PROTECTED']).toContain(d.code);
  });

  it('denies a branch that merely looks like the working branch', () => {
    expect(policy().checkEdit(edit({ branch: 'a11yproof/other-run' }), ctx)).toMatchObject({
      allowed: false,
      code: 'BRANCH_NOT_ALLOWED',
    });
  });

  it('denies another sandbox', () => {
    expect(policy().checkEdit(edit({ sandboxId: 'sbx_other' }), ctx)).toMatchObject({
      allowed: false,
      code: 'SANDBOX_MISMATCH',
    });
  });
});

describe('editor: paths stay inside the repo and away from dangerous files', () => {
  it.each([
    '../outside.html',
    'src/../../etc/passwd.html',
    '/etc/passwd.html',
    'C:/Windows/x.html',
    'src\\index.html',
    './src/index.html',
    'src//index.html',
    '',
    'src/index.html\u0000.png',
    'src/a b.html',
  ])('denies the unsafe path %j', (path) => {
    expect(policy().checkEdit(oneEditAt(path), ctx)).toMatchObject({ allowed: false, code: 'PATH_NOT_ALLOWED' });
  });

  it.each([
    '.git/config.js',
    'a/.git/hooks/x.js',
    '.github/scripts/x.js',
    '.env.js',
    'src/.env.local.js',
    'node_modules/lib/index.js',
    'vendor/lib.js', // from the config's deniedPathPrefixes
  ])('denies the protected location %j', (path) => {
    expect(policy().checkEdit(oneEditAt(path), ctx)).toMatchObject({ allowed: false, code: 'PATH_NOT_ALLOWED' });
  });

  it.each(['package.json', 'Makefile', 'src/index.php', 'script.sh', 'Dockerfile', '.github/workflows/ci.yml'])(
    'denies the file type of %j (extension not on the allow-list)',
    (path) => {
      expect(policy().checkEdit(oneEditAt(path), ctx)).toMatchObject({ allowed: false, code: 'PATH_NOT_ALLOWED' });
    },
  );
});

describe('editor: a fix stays small and well-formed', () => {
  it('denies an edit that changes more lines than the config allows', () => {
    const fiftyLines = Array.from({ length: 50 }, (_, i) => `<li>${i}</li>`).join('\n');
    const d = policy().checkEdit(edit({ edits: [{ path: 'a.html', find: '<ul></ul>', replace: fiftyLines }] }), ctx);
    expect(d).toMatchObject({ allowed: false, code: 'EDIT_TOO_LARGE' });
  });

  it.each([
    ['no edits', { edits: [] }],
    ['empty find text', { edits: [{ path: 'a.html', find: '', replace: 'x' }] }],
    ['a no-op edit', { edits: [{ path: 'a.html', find: 'x', replace: 'x' }] }],
    ['a summary over 120 characters', { summary: 'x'.repeat(121) }],
    ['an empty summary', { summary: '' }],
  ])('denies %s as invalid arguments', (_name, over) => {
    expect(policy().checkEdit(edit(over as Partial<EditRequest>), ctx)).toMatchObject({
      allowed: false,
      code: 'INVALID_ARGUMENTS',
    });
  });
});

describe('read and rescan follow the same sandbox and branch rules', () => {
  it('allows reading a safe path on the working branch', () => {
    expect(
      policy().checkRead({ sandboxId: SANDBOX_ID, branch: WORKING_BRANCH, path: 'src/index.html' }, ctx),
    ).toEqual({ allowed: true });
  });

  it.each([
    ['a path outside the repo', { path: '../secrets.txt' }, 'PATH_NOT_ALLOWED'],
    ['a secrets file', { path: '.env' }, 'PATH_NOT_ALLOWED'],
    ['another sandbox', { sandboxId: 'sbx_other' }, 'SANDBOX_MISMATCH'],
    ['the protected branch', { branch: 'main' }, 'BRANCH_PROTECTED'],
  ])('denies reading %s', (_name, over, code) => {
    const req = { sandboxId: SANDBOX_ID, branch: WORKING_BRANCH, path: 'src/index.html', ...over };
    expect(policy().checkRead(req, ctx)).toMatchObject({ allowed: false, code });
  });

  const rescan = (over = {}) => ({
    sandboxId: SANDBOX_ID,
    branch: WORKING_BRANCH,
    commit: 'c1',
    pageUrl: 'https://example.com/',
    viewport: { name: 'desktop' as const, width: 1280, height: 800 },
    wcagTags: ['wcag2a'],
    baselineScreenshot: { path: 'a.png', sha256: 'a'.repeat(64) },
    changedTargets: [['img.logo']],
    ...over,
  });

  it('allows a re-scan of the working branch on an allow-listed page', () => {
    expect(policy().checkRescan(rescan(), ctx)).toEqual({ allowed: true });
  });

  it.each([
    ['a page off the allow-list', { pageUrl: 'https://evil.test/' }, 'URL_NOT_ALLOW_LISTED'],
    ['another sandbox', { sandboxId: 'sbx_other' }, 'SANDBOX_MISMATCH'],
    ['another branch', { branch: 'a11yproof/other-run' }, 'BRANCH_NOT_ALLOWED'],
    ['main', { branch: 'main' }, 'BRANCH_PROTECTED'],
  ])('denies a re-scan of %s', (_name, over, code) => {
    expect(policy().checkRescan(rescan(over), ctx)).toMatchObject({ allowed: false, code });
  });
});
