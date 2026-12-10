/**
 * Stop conditions. The only reasons a run ends:
 *   refusal, clean_rescan, budget_exhausted.
 * "The model said it's done" is not one of them: `agentClaim` is accepted as input
 * only so that tests can prove it is ignored.
 */

import { notImplemented } from './not-implemented';
import type { StopInputs, StopReason } from './types';

/**
 * Precedence: refusal, then clean_rescan, then budget_exhausted. Returns null to keep going.
 *  - clean_rescan needs `latestScan` (tool output) with zero violations. Null scan is never clean.
 *  - budget_exhausted names the dimension via `exhaustedDimension`.
 *  - `agentClaim` never changes the result.
 */
export function evaluateStop(_inputs: StopInputs): StopReason | null {
  return notImplemented('evaluateStop');
}
