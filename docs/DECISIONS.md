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

TypeScript (strict, ESM) on Node 22 or later. Vitest for tests. zod for the runtime schemas that must exist as data (ledger entries, run config, signed decisions, the evaluation manifest), with the static types derived from them where the shape is shared. `node:crypto` for hashing and signatures. Playwright and axe-core arrived in step 2 behind the `ScannerTool` and `RescannerTool` ports, so the contract tests never need a browser.

Versions are pinned to what was current when step 1 was written: Vitest 5, zod 4, TypeScript 5.9. TypeScript 5.9 was chosen over the newer 7.x for stability; it stayed at 5.9 in step 2.

### Consequences

- Every port in `src/types.ts` is an interface. Tests use in-memory fakes, so the whole suite is pure logic and runs in about a second with no network.
- The "enforced in code" claim can be tested as call counts on the raw tools: a denied call must leave them at zero.
- `VerifiedApproval` and `VerifiedOpenPrRequest` are types the compiler will not let a caller build without going through `verifyApproval`. This is a second line of defence next to the tests.
- Some of the contract is already real and green in step 1 (zod schemas). In step 1 the behaviour was stubbed and red on purpose; step 2 implemented it and the stubs are gone. See [STEP-1.md](STEP-1.md) and [STEP-2.md](STEP-2.md).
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

---

## ADR-0004: The ledger is one JSON Lines file with a lock

**Status:** accepted, 2026-12-10 (build step 2)

### Context

The ledger is the run record and the agent's memory of what a person refused. Two runs can share it (the memory is per repo, across runs). It must stay append-only and must never lose or reorder a refusal. CONTRACT section 9 left the format and the interleaving question open.

### Options considered

| Option | For | Against |
|---|---|---|
| **JSON Lines file, lock file, strict reads** | Readable with `cat` and `jq`. Matches the schema (one object per line). No dependency. Easy to audit. | Local filesystem only. A crash mid-write needs a human to repair the tail. |
| SQLite | Real transactions | A dependency, a binary file, and a database that supports UPDATE and DELETE sits behind an interface that must not. |
| One file per run | No sharing problem | The cross-run memory (`findRefusal`) would have to merge many files, and `seq` could not be strictly increasing across runs. |

### Decision

`FileLedger` (`src/adapters/file-ledger.ts`). Every append: take `<ledger>.lock` (created with `O_EXCL`, retried with jitter, a lock older than 30 s is taken over as a crashed writer's), read the file to learn the next `seq`, validate the full entry with `LedgerEntrySchema`, write exactly one line, fsync, release. Appends inside one process queue in order. Reads are strict: a line that is not JSON, does not match the schema, has the wrong `seq`, or a file that does not end in a newline raises `LedgerCorruptError`, and so does the next append.

### Consequences

- Two runs cannot interleave a line, and `seq` rises strictly across runs (tested with two writers on one file).
- The cost of an append is a read of the whole file. Fine at the scale of this project; an index is the fix if ledgers grow large.
- A torn tail needs a person to repair it. That is deliberate: skipping a damaged line could forget a refusal.
- Network filesystems are not supported (`O_EXCL` is not reliable there).

---

## ADR-0005: One git clone per run; the editor checks the branch itself

**Status:** accepted, 2026-12-10 (build step 2)

### Context

The editor must write only to `a11yproof/<runId>` in a sandbox, never to main, and the repository it edits is untrusted (hooks, symlinks, odd paths).

### Decision

`provisionSandbox` makes a fresh single-branch clone of the repo and cuts the working branch from the base branch. `GitSandboxEditor` serves exactly that sandbox and branch and re-checks both on every call, so a bug in the guard cannot become a write to the base branch. Git runs without a shell, with hooks disabled (`core.hooksPath=/dev/null`), `--no-verify`, no system config and no prompts. Paths are resolved against the real path of the clone and any symlink on the way is refused. An edit is applied in memory to every file first and written only if all of them apply (`find` must occur exactly once), so a failed edit leaves the branch as it was. `diff` is `git diff <base> HEAD` with fixed options and prefixes, so the bytes that are hashed are reproducible. `reset` accepts only a commit that is an ancestor of the branch head. Nothing in this code pushes.

### Consequences

- A sandbox is a full clone: slow for very large repositories. Sparse or shallow clones are a later optimisation.
- Commits carry a configurable identity that defaults to `A11yProof <a11yproof@invalid>`. Deciding whose name the real pull request commits carry is step 3.
- The sandbox is a directory, not a container. It is not isolation from a hostile build step; the agent runs no build or repo scripts, only reads and rewrites files.

---

## ADR-0006: Playwright and axe-core; redirects are checked by hand; the re-scan is hermetic

**Status:** accepted, 2026-12-10 (build step 2)

### Context

The scanner has to obey the URL allow-list on every hop, the re-scanner has to prove a fix against the sandbox branch and not the live site, and "the layout did not break" needs an algorithm. The contract left the screenshot comparison open and said `maxLayoutDiffRatio` is calibrated on the development set only.

### Decision

- **Scanner.** Chromium through Playwright, `@axe-core/playwright` for axe. One browser context per scan, discarded afterwards. Top-level navigations go through `hooks.checkNavigation`. **Playwright does not call a route handler for the hops of an HTTP redirect (the browser follows them itself).** This was found by a test in step 2, before any release: the first version let a redirect off the allow-list through. The scanner now fetches each top-level navigation with `maxRedirects: 0`, checks the `Location` target with the hook, and only then passes the redirect on, so the next hop comes back through the handler. Meta refresh and script `location` changes are new requests and are caught directly. Both are tested against local servers. Subresource requests to loopback, private and link-local literals are refused. The page's CSP is bypassed (`bypassCSP`) so axe can run; this slightly changes how a CSP-strict page behaves during a scan and is accepted.
- **Violation identity.** Keys are computed from the URL that was asked for (`ScanRequest.url` and `RescanRequest.pageUrl`), so the baseline and the re-scan agree even though the re-scan loads a local copy.
- **Re-scanner.** Serves the sandbox working tree from a static server on `127.0.0.1` (ephemeral port, no listings, no `.git`, no symlinks) and aborts every request to any other origin. It first checks that the sandbox is at the commit it was asked to scan.
- **Screenshot comparison.** Full-page PNGs, compared pixel by pixel; a channel differs if it is off by more than 16 of 255; pixels inside the bounding boxes of `changedTargets` (measured on the re-scanned page) are not counted; if the two images differ in size, the larger canvas is compared and pixels that exist in only one image count as different. Ratio = different pixels outside the boxes / compared pixels. Horizontal overflow is "introduced" if the page is wider than the viewport now and the baseline screenshot was not.
- **Threshold.** `maxLayoutDiffRatio` is config. No value is chosen here and none has been measured. It is calibrated on the development set only, in step 4, and the held-out set stays sealed.

### Consequences

- The layout check compares the re-scan (local, offline) with a baseline taken from the live page (online). That is only a fair comparison for pages whose assets are in the repo. A page that loads fonts or images from other hosts will look different offline and may be reported as `LAYOUT_BROKEN`. This fails closed. Pilot targets (step 5) should be static, self-contained sites, or this needs a better baseline (a re-scan of the base commit).
- Boxes are measured on the re-scanned page only. A fix that moves the changed node itself shows up as a difference at its old position.
- Open shadow roots work; closed shadow roots, and elements that need interaction to appear, are not covered. axe covers only part of accessibility; the gate and a person with a screen reader stay necessary.
- Iframes are scanned as part of the page. Pages that load third-party frames from other origins also load them in the re-scan only if they are served from the repo.

---

## ADR-0007: The Claude adapter proposes; cost comes from token counts

**Status:** accepted, 2026-12-10 (build step 2)

### Context

`Agent` must return `usageUsdMicros` so the loop can charge it, and the model must be unable to widen its own permissions.

### Decision

`ClaudeAgent` (`src/adapters/claude-agent.ts`) calls the Messages API through the official SDK. The default model is `claude-opus-5-5`; any model with a price in `src/adapters/pricing.ts` can be named (`claude-fable-5-2`, `claude-sonnet-5-5`, `claude-haiku-5-5`). Request shape: tools offered with `tool_choice: auto` (the current models reject forced tool choice), `strict` tool schemas, `output_config.effort` (default `medium`), no `thinking` setting and no sampling parameters (the current models reject or ignore them). The model's reply is turned into a raw `DecideChoice` or `ActProposal`: a `choose_violation` call becomes a choice, an `edit` call becomes `{tool: "edit", args}` **unvalidated**, any other tool name is passed on as-is so the policy can deny it, and prose, `declare_done` or a refusal becomes a "done" claim, which the loop records and ignores. `act` may let the model call `read_file` (through the guarded `readFile`, results fenced as data) for a few turns before it edits.

Cost: `usageUsdMicros` = input, output, cache-write (1.25x input, an overestimate) and cache-read tokens times a per-model price in micro-USD per token (USD per million tokens is the same number), rounded up. If the reply names a different model than asked, that model's price is used. A model with no known price makes the constructor throw, and a call that cannot be priced is not charged as zero. Prices are a snapshot with a date in the file and must be updated when prices change.

### Consequences

- The loop's dollar cap works on real numbers, and the pre-flight reserve plus the overshoot rule (CONTRACT section 5.1) cover a call that costs more than expected. `maxUsdMicrosPerCall` additionally stops `act` from starting another turn.
- Server-side refusal fallbacks are not enabled: a fallback model may be priced differently inside one reply, and a refusal is already handled safely (it becomes an ignored claim and the step is spent). Revisit if refusals turn out to be common in the pilot.
- No call is made unless a real client is passed in. The adapter tests use a stub; no API key is stored or needed by the repo.

---

## ADR-0008: Prompt wording, and what the loop does with the unexpected

**Status:** accepted, 2026-12-10 (build step 2)

### Decision

- **Prompts.** `src/prompt.ts` holds the wording. The system messages are fixed, say what the data markers mean, and never contain page text; the user message carries the run, the sandbox, the working branch, earlier failure reasons and the fenced data. Identifiers the loop prints (keys, rule ids, branch) are reduced to a harmless character set. The fence id comes from `ids.nonce()`, once per prompt. Text is cleaned of control, bidi, zero-width and Unicode tag characters, runs of `<<<`/`>>>` are replaced, and the marker's own `origin` attribute is cleaned harder than the body.
- **A failed `edit` or `read` counts as an attempt with the reason `EDIT_NOT_APPLICABLE`**, whatever the editor's own code (the attempt-failure type has no other value for it). A failed re-scan counts as an attempt with no reason, because it says nothing about the model's patch.
- **A refused diff is checked by both hashes**: the cumulative diff (what a person is shown) and the single fix diff.
- **`readFile` dies with its step.** A model adapter that keeps a reference and calls it after `act` returned gets an error, so no late tool call can write to the ledger after `run_stopped`.
- **Unexpected exceptions are not hidden.** A bug, a corrupt ledger or a non-`ToolError` from an adapter propagates out of `runLoop` and the ledger ends without `run_stopped` (CONTRACT section 2.6). The alternative, writing a stop reason, would have to be one of the three real reasons, and none would be true.
- **A denial at PR time** (the guard refuses after the loop already verified the approval, for example because the branch changed in between) is recorded as `policy_denied`, ends the run as `refusal`/`policy_denied`, and the gate outcome is `rejected`.

### Consequences

- The wording can change without touching the contract, as long as the fencing tests stay green.
- A run that crashes leaves its ledger without a stop. Readers must treat that as an aborted run, as before.
