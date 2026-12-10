/**
 * Ledger helpers. The ledger is the agent's only memory across runs.
 * Entry shapes are in schemas.ts (real). The functions here are the behaviour.
 */

import { createHash } from 'node:crypto';
import type { LedgerEntry, RefusalQuery, RefusalRecord, Violation, ViolationKey } from './types';

/**
 * Stable identity of a violation: same rule, same page (origin + path, no query or fragment,
 * host lower-cased), same full axe target path (every selector, whitespace-trimmed, so the same
 * inner node in two different iframes is two violations) gives the same key.
 * The html snippet and failure text are NOT part of it, so a page-text change cannot rename a violation.
 * Format "vk_" + first 16 hex of sha256 over the joined parts.
 */
export function violationKey(v: Pick<Violation, 'ruleId' | 'pageUrl' | 'target'>): ViolationKey {
  // JSON keeps the parts apart, so a selector that contains ">" or a space cannot collide with a longer path.
  const identity = JSON.stringify([v.ruleId, pageIdentity(v.pageUrl), v.target.map((s) => s.trim())]);
  return 'vk_' + createHash('sha256').update(identity, 'utf8').digest('hex').slice(0, 16);
}

/** Origin and path only: no query, no fragment, host lower-cased by the URL parser. */
function pageIdentity(pageUrl: string): string {
  try {
    const u = new URL(pageUrl);
    return u.origin + u.pathname;
  } catch {
    return pageUrl.trim();
  }
}

/**
 * Has a person already refused this fix? True if a `human_decision` entry with decision "refuse"
 * for the same repo names `violationKey` (scope "violation") or has the same `diffHash` (scope "diff").
 * "defer" and "approve" never block. A refusal in another repo never blocks. Returns the earliest match.
 */
export function findRefusal(entries: readonly LedgerEntry[], query: RefusalQuery): RefusalRecord | null {
  for (const e of [...entries].sort((a, b) => a.seq - b.seq)) {
    if (e.type !== 'human_decision' || e.decision !== 'refuse') continue;
    if (e.repo.owner !== query.repo.owner || e.repo.name !== query.repo.name) continue;
    const common = { entrySeq: e.seq, runId: e.runId, approverId: e.approverId, decidedAt: e.decidedAt } as const;
    if (query.violationKey !== undefined && e.violationKeys.includes(query.violationKey)) {
      return { ...common, scope: 'violation', violationKey: query.violationKey };
    }
    if (query.diffHash !== undefined && e.diffHash === query.diffHash) {
      return { ...common, scope: 'diff', diffHash: e.diffHash };
    }
  }
  return null;
}

/** Nonces of approvals already consumed by an opened pull request (`pr_opened` entries). */
export function consumedNonces(entries: readonly LedgerEntry[]): ReadonlySet<string> {
  const used = new Set<string>();
  for (const e of entries) if (e.type === 'pr_opened') used.add(e.approvalNonce);
  return used;
}
