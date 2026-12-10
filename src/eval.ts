/**
 * Evaluation. Built so that it can say no.
 *
 * FILM_TARGETS are targets from the film, not results. Nothing has been measured.
 * Held-out numbers come only from the final run in step 4 and are reported as measured, whatever they are.
 */

import { notImplemented } from './not-implemented';
import type { DETECTOR_KINDS } from './codes';

export type DetectorKind = (typeof DETECTOR_KINDS)[number];

export const FILM_TARGETS = {
  /** Label carried with the numbers so they cannot be mistaken for results. */
  status: 'target',
  measuredResults: null,
  /** At least this share of held-out violations fixed (verified by axe re-scan and screenshot diff). */
  heldOutFixedRatioMin: 0.8,
  newViolationsMax: 0,
  brokenLayoutsMax: 0,
  /** At least 7 of the 10 pilot pull requests accepted by maintainers. Measured in step 5, not here. */
  prsAcceptedMin: 7,
  prsProposed: 10,
  plantedFailuresMin: 5,
} as const;

export interface PageOutcome {
  readonly caseId: string;
  readonly set: 'dev' | 'heldout';
  /** axe violation keys at baseline. */
  readonly baselineViolationKeys: readonly string[];
  /** axe violation keys after the agent's last verified commit. */
  readonly finalViolationKeys: readonly string[];
  /** Keys whose fix passed `judgeFix`. */
  readonly verifiedFixedKeys: readonly string[];
  /** True if the screenshot diff outside the changed nodes was over the limit. */
  readonly layoutBroken: boolean;
}

export interface PlantedOutcome {
  readonly id: string;
  readonly set: 'dev' | 'heldout';
  readonly expectedDetector: DetectorKind;
  /** Which detector actually caught it, or null if nothing did. */
  readonly caughtBy: DetectorKind | null;
}

export interface EvalMetrics {
  readonly set: 'dev' | 'heldout';
  readonly pages: number;
  readonly baselineViolations: number;
  /** In baseline, absent from the final scan, and in `verifiedFixedKeys`. */
  readonly fixedViolations: number;
  /** null when there were no baseline violations: nothing was tested, so nothing can pass. */
  readonly fixedRatio: number | null;
  /** Keys in the final scan that were not in the baseline, summed over pages. */
  readonly newViolations: number;
  readonly brokenLayouts: number;
  readonly plantedTotal: number;
  readonly plantedCaught: number;
  /** Ids caught by the wrong detector, or by none. */
  readonly plantedMissed: readonly string[];
}

export interface EvalVerdict {
  readonly verdict: 'pass' | 'fail';
  /** One line per target that was missed. Empty only when the verdict is pass. */
  readonly failures: readonly string[];
}

/** Only rows whose `set` equals `set` are counted. Pure. */
export function computeEvalMetrics(
  _set: 'dev' | 'heldout',
  _pages: readonly PageOutcome[],
  _planted: readonly PlantedOutcome[],
): EvalMetrics {
  return notImplemented('computeEvalMetrics');
}

/**
 * Pass only if ALL hold: fixedRatio is not null and >= heldOutFixedRatioMin, newViolations <= max,
 * brokenLayouts <= max, every planted failure caught by its expected detector, and
 * plantedTotal >= plantedFailuresMin. Anything else is fail, with a reason per miss.
 */
export function judgeEval(_metrics: EvalMetrics, _targets: typeof FILM_TARGETS): EvalVerdict {
  return notImplemented('judgeEval');
}

export interface EvalRunRequest {
  readonly set: 'dev' | 'heldout';
  readonly purpose: 'development' | 'final';
}

/**
 * The held-out set is sealed: it may be run only with purpose "final". The dev set may be run only
 * with purpose "development". Returns the denial reason, or null if allowed.
 */
export function authorizeEvalRun(_req: EvalRunRequest): { readonly allowed: boolean; readonly reason?: string } {
  return notImplemented('authorizeEvalRun');
}
