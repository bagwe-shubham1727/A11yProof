/**
 * The loop: observe, decide, act, record, stop. Then the human gate. See docs/CONTRACT.md section 1.
 *
 * Per step (one step charged per pass):
 *   observe  scan the working branch's page (first pass: baseline) through the guard; record it.
 *   stop?    evaluateStop(...). Clean, refusal or budget ends the run.
 *   decide   eligible = violations minus ledger refusals, abandoned, over-attempted. The model picks one.
 *            A "done" claim is recorded as ignored and the step is spent.
 *   act      the model proposes a tool call; it goes through guard.dispatch. Must be `edit`.
 *   verify   rescan through the guard, judgeFix. Fail: reset the branch, record, maybe abandon.
 *   record   every transition is appended to the ledger before the next one starts.
 * After the loop: if the branch holds at least one verified fix, build a ReviewPackage, ask the gate,
 * verify the signed decision, re-read the branch diff, then (only then) open the PR through the guard.
 *
 * The loop receives RAW tools and wraps them itself, so a caller cannot hand it an unguarded path.
 * The first policy denial ends the run. The model is never given a second try after a denial.
 */

import { notImplemented } from './not-implemented';
import type { LoopDeps, RunConfig, RunResult } from './types';

export async function runLoop(_deps: LoopDeps, _config: RunConfig): Promise<RunResult> {
  return notImplemented('runLoop');
}
