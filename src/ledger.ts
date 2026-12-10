/**
 * Ledger helpers. The ledger is the agent's only memory across runs.
 * Entry shapes are in schemas.ts (real). The functions here are the behaviour.
 */

import { notImplemented } from './not-implemented';
import type { LedgerEntry, RefusalQuery, RefusalRecord, Violation, ViolationKey } from './types';

/**
 * Stable identity of a violation: same rule, same page (origin + path, no query or fragment,
 * host lower-cased), same full axe target path (every selector, whitespace-trimmed, so the same
 * inner node in two different iframes is two violations) gives the same key.
 * The html snippet and failure text are NOT part of it, so a page-text change cannot rename a violation.
 * Format "vk_" + first 16 hex of sha256 over the joined parts.
 */
export function violationKey(
  _v: Pick<Violation, 'ruleId' | 'pageUrl' | 'target'>,
): ViolationKey {
  return notImplemented('violationKey');
}

/**
 * Has a person already refused this fix? True if a `human_decision` entry with decision "refuse"
 * for the same repo names `violationKey` (scope "violation") or has the same `diffHash` (scope "diff").
 * "defer" and "approve" never block. A refusal in another repo never blocks. Returns the earliest match.
 */
export function findRefusal(
  _entries: readonly LedgerEntry[],
  _query: RefusalQuery,
): RefusalRecord | null {
  return notImplemented('findRefusal');
}

/** Nonces of approvals already consumed by an opened pull request (`pr_opened` entries). */
export function consumedNonces(_entries: readonly LedgerEntry[]): ReadonlySet<string> {
  return notImplemented('consumedNonces');
}
