/**
 * Red-check support. Runs before every test.
 * If a test fails, record which stubs it reached. `scripts/check-red.mjs` reads this log and
 * insists that every failing test reached at least one `notImplemented()` stub, i.e. that it is
 * red because nothing is built yet and not because of a typo, a bad fake or a wrong assertion.
 */
import { appendFileSync } from 'node:fs';
import { beforeEach, onTestFailed } from 'vitest';
import { resetStubsReached, stubsReached } from '../src/not-implemented';

beforeEach((ctx) => {
  resetStubsReached();
  onTestFailed(() => {
    const log = process.env['RED_CHECK_LOG'];
    if (!log) return;
    const row = {
      file: ctx.task.file?.name ?? 'unknown',
      test: ctx.task.name,
      stubs: [...stubsReached()],
    };
    appendFileSync(log, JSON.stringify(row) + '\n');
  });
});
