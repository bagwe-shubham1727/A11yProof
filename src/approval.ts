/**
 * Human gate: approval bound to a hash of the exact diff.
 *
 * Hash:      sha256 over the diff's UTF-8 bytes, no normalisation at all (a CRLF, a trailing
 *            space or a reordered hunk is a different diff). Format "sha256:<64 hex>".
 * Signature: Ed25519 over `approvalSigningPayload(decision)`, base64. The agent holds public keys only.
 */

import { notImplemented } from './not-implemented';
import type { DiffHash, SignedDecision, ApprovalVerification, VerifyApprovalContext } from './types';

export const APPROVAL_SCHEMA = 'a11yproof.decision.v1' as const;

export function hashDiff(_diff: string): DiffHash {
  return notImplemented('hashDiff');
}

/**
 * The exact string that is signed: JSON.stringify of this array, in this order.
 *
 *   [ "a11yproof.decision.v1", decision, runId, proposalId, repo.owner, repo.name,
 *     headBranch, baseBranch, diffHash, decidedAt, expiresAt, approverId, nonce ]
 *
 * A fixed-order array, not an object, so there is no key-ordering ambiguity.
 * `keyId` and `signature` are not part of it.
 */
export function approvalSigningPayload(_decision: Omit<SignedDecision, 'keyId' | 'signature'>): string {
  return notImplemented('approvalSigningPayload');
}

/**
 * Check order (first failure wins, so a forged message cannot probe later checks):
 *  1 MALFORMED  2 UNKNOWN_KEY  3 BAD_SIGNATURE  4 NOT_AN_APPROVAL  5 CONTEXT_MISMATCH
 *  6 EMPTY_DIFF  7 DIFF_MISMATCH  8 NOT_YET_VALID  9 EXPIRED  10 NONCE_REPLAYED
 * `ctx.diff` is hashed here and compared to the signed `diffHash`. Never throws on bad input.
 */
export function verifyApproval(_decision: unknown, _ctx: VerifyApprovalContext): ApprovalVerification {
  return notImplemented('verifyApproval');
}
