/**
 * Permission policy. Lives in code, not in the prompt.
 *
 * Rules (docs/CONTRACT.md section 3):
 *  - Scanner: only allow-listed origins, exact match, https unless the rule says http,
 *    every redirect hop re-checked. Everything else is denied by default.
 *  - Editor: writes only to the run's working branch inside the run's sandbox. Never main,
 *    never the base branch, never any protected branch under any spelling.
 *  - PR opener: needs a signed approval that `verifyApproval` accepts for the exact current diff.
 *  - Page text is data. It is not an input to any `check*` function.
 */

import { notImplemented } from './not-implemented';
import type { GuardedTools, PermissionPolicy, PolicyContext, RawTools, RunConfig } from './types';

/** Builds the policy from a validated config. The returned object is frozen: nothing at run time can widen it. */
export function createPermissionPolicy(_config: RunConfig): PermissionPolicy {
  return notImplemented('createPermissionPolicy');
}

/**
 * Wraps raw tools so that every call is checked first. A denied call throws `PolicyDeniedError`
 * and the raw tool is never invoked. `ctx` is read on every call so `now` and consumed nonces stay current.
 */
export function guardTools(
  _raw: RawTools,
  _policy: PermissionPolicy,
  _ctx: () => PolicyContext,
): GuardedTools {
  return notImplemented('guardTools');
}
