/**
 * Step 1 scaffolding. Every behaviour in the contract is a stub that calls
 * `notImplemented(name)`. The tests are red for exactly this reason, and
 * `scripts/check-red.mjs` verifies that no test fails for any other reason.
 *
 * Step 2 deletes this file as the last stub disappears.
 */

export class NotImplementedError extends Error {
  readonly code = 'NOT_IMPLEMENTED' as const;
  constructor(readonly fn: string) {
    super(`NOT_IMPLEMENTED: ${fn} (step 1 ships the contract and tests only)`);
    this.name = 'NotImplementedError';
  }
}

const hits: string[] = [];

/** Names of the stubs reached since the last reset. Used by the red check. */
export function stubsReached(): readonly string[] {
  return hits;
}

export function resetStubsReached(): void {
  hits.length = 0;
}

export function notImplemented(fn: string): never {
  hits.push(fn);
  throw new NotImplementedError(fn);
}
