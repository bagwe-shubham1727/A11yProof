/**
 * Budget: a cap in steps and a cap in dollars. Both are required. There is no default.
 * Money is integer micro-USD. Functions are pure and never mutate their input.
 */

import { notImplemented } from './not-implemented';
import type { BudgetCharge, BudgetLimits, BudgetState } from './types';

/** Throws RangeError for a non-positive, non-integer or NaN cap, or a reserve larger than the cap. */
export function createBudget(_limits: BudgetLimits): BudgetState {
  return notImplemented('createBudget');
}

/** Returns a new state. Throws RangeError for a negative, fractional, NaN or infinite charge. */
export function chargeBudget(_state: BudgetState, _charge: BudgetCharge): BudgetState {
  return notImplemented('chargeBudget');
}

/** A new step may start only while stepsUsed < maxSteps. */
export function canStartStep(_state: BudgetState): boolean {
  return notImplemented('canStartStep');
}

/** True only if usdMicrosUsed + amount <= maxUsdMicros. Used before each model call, with the reserve. */
export function canAfford(_state: BudgetState, _usdMicros: number): boolean {
  return notImplemented('canAfford');
}

/** Which cap is spent, or null. Steps are checked first. Spent means used >= cap. */
export function exhaustedDimension(_state: BudgetState): 'steps' | 'dollars' | null {
  return notImplemented('exhaustedDimension');
}
