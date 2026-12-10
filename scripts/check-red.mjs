#!/usr/bin/env node
/**
 * Step 1 gate: "the tests run, and fail only because nothing is implemented".
 *
 * Runs `tsc --noEmit` (so type-level assertions are enforced), then the whole suite once and checks:
 *   1. every suite loads (no import or syntax error hiding tests),
 *   2. no test is skipped or todo (skipped tests hide gaps),
 *   3. every failing test reached at least one `notImplemented()` stub
 *      (test/setup.ts logs this), so it is red because the code is missing and
 *      not because of a typo, a broken fake or a wrong assertion.
 *
 * Exit 0 = the suite is in its intended step-1 state (or fully green).
 * Exit 1 = something is red for another reason. Print the culprits.
 *
 *   npm run test:step1
 */
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, rmSync } from 'node:fs';
import { basename } from 'node:path';

const dir = '.red-check';
const resultPath = `${dir}/result.json`;
const logPath = `${dir}/failures.jsonl`;

// Type checks are part of the gate: expectTypeOf assertions are no-ops under plain vitest.
const tsc = spawnSync(process.execPath, ['node_modules/typescript/bin/tsc', '--noEmit'], { encoding: 'utf8' });
if (tsc.status !== 0) {
  console.error('tsc --noEmit failed. The contract types or the tests do not type-check:\n');
  console.error(tsc.stdout, tsc.stderr);
  process.exit(1);
}

rmSync(dir, { recursive: true, force: true });
mkdirSync(dir, { recursive: true });

const vitest = spawnSync(
  process.execPath,
  ['node_modules/vitest/vitest.mjs', 'run', '--reporter=json', `--outputFile=${resultPath}`],
  { env: { ...process.env, RED_CHECK_LOG: logPath }, encoding: 'utf8' },
);

if (!existsSync(resultPath)) {
  console.error('vitest produced no result file. Output follows.\n');
  console.error(vitest.stdout, vitest.stderr);
  process.exit(1);
}

const result = JSON.parse(readFileSync(resultPath, 'utf8'));
const log = existsSync(logPath)
  ? readFileSync(logPath, 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l))
  : [];

const problems = [];
const perFile = [];

for (const file of result.testResults) {
  const tests = file.assertionResults ?? [];
  const failed = tests.filter((t) => t.status === 'failed').length;
  const passed = tests.filter((t) => t.status === 'passed').length;
  perFile.push({ file: basename(file.name), passed, failed });
  if (tests.length === 0 && file.status === 'failed') {
    problems.push(`${basename(file.name)}: the suite did not load (${(file.message ?? '').split('\n')[0]})`);
  }
}

if (result.numPendingTests > 0 || result.numTodoTests > 0) {
  problems.push(`${result.numPendingTests} skipped and ${result.numTodoTests} todo tests: none are allowed`);
}

if (log.length !== result.numFailedTests) {
  problems.push(`vitest reports ${result.numFailedTests} failures but ${log.length} were logged by test/setup.ts`);
}

const unexplained = log.filter((r) => r.stubs.length === 0);
for (const r of unexplained) {
  problems.push(`red for another reason (no stub reached): ${basename(r.file)} > ${r.test}`);
}

const stubCounts = new Map();
for (const r of log) for (const s of new Set(r.stubs)) stubCounts.set(s, (stubCounts.get(s) ?? 0) + 1);

const pad = (s, n) => String(s).padEnd(n);
console.log('\nA11yProof step 1: contract and tests\n');
console.log(`${pad('file', 34)}${pad('green', 8)}red`);
for (const f of perFile.sort((a, b) => a.file.localeCompare(b.file))) {
  console.log(`${pad(f.file, 34)}${pad(f.passed, 8)}${f.failed}`);
}
console.log(`${pad('TOTAL', 34)}${pad(result.numPassedTests, 8)}${result.numFailedTests}\n`);

if (stubCounts.size > 0) {
  console.log('Red tests, by the unimplemented function they reach:');
  for (const [name, n] of [...stubCounts].sort((a, b) => b[1] - a[1])) console.log(`  ${pad(name, 28)}${n}`);
  console.log('');
}

if (problems.length > 0) {
  console.error('PROBLEMS:');
  for (const p of problems) console.error(`  - ${p}`);
  process.exit(1);
}

console.log(
  result.numFailedTests === 0
    ? 'All tests are green: nothing is left unimplemented.'
    : `OK: all ${result.numFailedTests} red tests are red only because the code is not written yet.`,
);
