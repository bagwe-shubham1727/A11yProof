/**
 * Pull request title and body, built in code from structured fields only (counts, rule ids, scan ids,
 * the diff hash). Page text is never interpolated into them.
 */

import type { DiffHash } from './types';

const safeId = (s: string): string => s.replace(/[^A-Za-z0-9._-]/g, '_').slice(0, 60);

export function buildPrTitle(fixedCount: number): string {
  return `Fix ${fixedCount} accessibility ${fixedCount === 1 ? 'violation' : 'violations'} (A11yProof)`;
}

export interface PrBodyFields {
  readonly fixedCount: number;
  readonly remainingCount: number;
  readonly ruleIds: readonly string[];
  readonly scanIds: readonly string[];
  readonly diffHash: DiffHash;
  readonly stepsUsed: number;
}

export function buildPrBody(f: PrBodyFields): string {
  const rules = [...new Set(f.ruleIds.map(safeId))].sort();
  return [
    `This change fixes ${f.fixedCount} axe-core ${f.fixedCount === 1 ? 'violation' : 'violations'}. ${f.remainingCount} detected ${f.remainingCount === 1 ? 'violation remains' : 'violations remain'} on the scanned pages.`,
    '',
    `Rules: ${rules.length > 0 ? rules.join(', ') : 'none'}`,
    `Re-scan ids: ${f.scanIds.map(safeId).join(', ') || 'none'}`,
    `Diff hash: ${f.diffHash}`,
    `Steps used: ${f.stepsUsed}`,
    '',
    'A person approved exactly this diff. The approval is bound to the diff hash above.',
    '',
    'Automated checks see only part of the problem: axe-core cannot judge whether alt text is meaningful, and a clean re-scan is not a claim of legal compliance. Please review the change as you would any other.',
  ].join('\n');
}
