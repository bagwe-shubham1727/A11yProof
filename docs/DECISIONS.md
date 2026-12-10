# DECISIONS

Short architecture decision records for A11yProof. One per decision that would be expensive to reverse later. Newest last.

---

## ADR-0001: TypeScript on Node, tested with Vitest

**Status:** accepted, 2026-12-10 (build step 1)

### Context

The agent has to drive a real browser, run axe-core on the page, patch source files, compare screenshots, call the Claude API, and talk to GitHub as an App. The permission policy and the approval check are security code that must be easy to test without a browser, a network or an API key. Step 1 writes the contract and the tests before any implementation, so the language also has to give typed interfaces that the tests can compile against.

### Options considered

| Option | For | Against |
|---|---|---|
| **TypeScript + Node + Vitest** | axe-core and Playwright are JavaScript-first, so the scanner runs in the language it was built for with no bridge. Octokit (GitHub App) and the Anthropic SDK are first-class in TypeScript. Interfaces, discriminated unions (the ledger entries, the stop reasons) and branded types (`VerifiedApproval`) are native, and the compiler checks the tests too. Ed25519 and SHA-256 come from `node:crypto`, so the approval gate needs no dependency. Vitest runs TypeScript with no build step and starts fast. | Node is not the course's usual language. Types vanish at run time, so shapes that cross a file boundary (the ledger) need a runtime schema. |
| Python + pytest, Playwright for Python, axe-core injected as a script | Familiar from the course. Strong for evaluation scripts. | axe-core is injected as JavaScript anyway, so the scanner is JavaScript inside Python. Discriminated unions and "this value was verified" types are weaker, and the type checker is optional. |
| Deno or Bun | Built-in TypeScript and test runner | A smaller ecosystem for Playwright and the GitHub App tooling. Another thing to get wrong in a project whose point is safety. |

### Decision

TypeScript (strict, ESM) on Node 22 or later. Vitest for tests. zod for the runtime schemas that must exist as data (ledger entries, run config, signed decisions, the evaluation manifest), with the static types derived from them where the shape is shared. `node:crypto` for hashing and signatures. Playwright and axe-core are **not** installed yet: they arrive in step 2 behind the `ScannerTool` and `RescannerTool` ports, so the tests never need a browser.

Versions are pinned to what was current when step 1 was written: Vitest 5, zod 4, TypeScript 5.9. TypeScript 5.9 was chosen over the newer 7.x for stability; revisit when step 2 starts.

### Consequences

- Every port in `src/types.ts` is an interface. Tests use in-memory fakes, so the whole suite is pure logic and runs in about a second with no network.
- The "enforced in code" claim can be tested as call counts on the raw tools: a denied call must leave them at zero.
- `VerifiedApproval` and `VerifiedOpenPrRequest` are types the compiler will not let a caller build without going through `verifyApproval`. This is a second line of defence next to the tests.
- Some of the contract is already real and green in step 1 (zod schemas). Behaviour is stubbed with `notImplemented()` and red on purpose. See [STEP-1.md](STEP-1.md).
- Anyone running the project needs Node 22 or later.

---

## ADR-0002: One run, one working branch, one gated pull request

**Status:** accepted, 2026-12-10

### Context

The loop fixes violations one at a time and stops on a clean re-scan, so the re-scan has to see all earlier fixes. The brief also says a person approves **the exact diff**, bound to a hash.

### Decision

A run works on a single branch `a11yproof/<runId>` in a sandbox. Each verified fix is one commit, and the branch head is always a verified state (a failed fix is reset away). After the loop the person reviews **one diff**, the whole branch against base, and one signed approval for that diff's hash opens at most one pull request.

### Consequences

- What the person approves is exactly what the last re-scan proved.
- A refusal of the diff blocks every violation in it (the refused list is in the ledger entry). That is coarser than per-fix refusal. If it proves annoying in the pilot, the fix is to review smaller diffs, not to weaken the binding.
- Per-fix pull requests would need stacked branches, which break the "the re-scan proved this exact state" property. Not chosen.

---

## ADR-0003: Approvals are Ed25519 signatures the agent can verify but not make

**Status:** accepted, 2026-12-10

### Context

"Approval is bound to a hash of the exact diff" is only worth something if the agent, or a page that steers it, cannot create an approval.

### Decision

The gate service signs decisions with an Ed25519 private key. The agent is configured with the matching **public** keys only. The signed message is a fixed-order JSON array that includes the run, repo, branches, diff hash, expiry and a single-use nonce. A symmetric MAC (HMAC) was rejected because verifying it would require the agent to hold the signing secret.

### Consequences

- Key custody is a step 3 concern (the GitHub App side). Step 1 fixes the message format, the verification order and the failure codes, and tests them with throwaway keys.
- An approval is valid for one diff, one run, one repo, one branch pair, one use, until it expires.
