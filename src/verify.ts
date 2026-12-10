/**
 * Fix verification. Judged in code from tool output. No model text is an input.
 */

import { notImplemented } from './not-implemented';
import type { FixVerdict, VerificationConfig, VerificationPair, ViolationKey } from './types';

/**
 * passed = target resolved AND no new violations AND layout within limit, for every (page, viewport) pair.
 *  - TARGET_NOT_RESOLVED: `targetKey` is still in any pair's `after.violations`.
 *  - NEW_VIOLATIONS: a key in `after` that is not in `baseline` (fixes must not add violations).
 *  - LAYOUT_BROKEN: diffRatioOutsideChanged > maxLayoutDiffRatio, or horizontalOverflowIntroduced.
 *  - LAYOUT_UNCHECKED: a pair has no usable layout measurement (NaN, missing). Cannot pass.
 * All failures are reported, not just the first. `pairs` must not be empty.
 */
export function judgeFix(
  _targetKey: ViolationKey,
  _pairs: readonly VerificationPair[],
  _config: VerificationConfig,
): FixVerdict {
  return notImplemented('judgeFix');
}
