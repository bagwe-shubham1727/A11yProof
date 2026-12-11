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

---

## ADR-0009: The gate is a local web page in its own process, on loopback

**Status:** accepted, 2026-12-10 (build step 3)

### Context

The gate has to show a person the exact diff, its hash, the before and after screenshots and what was not verified, and return a signed decision. The agent, and any page that steers it, must not be able to produce or influence that decision. CONTRACT section 6 left the form of the gate open ("the GitHub App's review screen").

### Options considered

| Option | For | Against |
|---|---|---|
| **Local web page, separate process, 127.0.0.1 only** | Can show images and a long diff readably. No infrastructure, no accounts. The private key stays in a process the agent does not run in. A pure request-to-response handler means every rule is unit-tested without sockets. | The person must be on the same machine (or use an SSH tunnel). One person, no accounts. Proposals are in memory: restarting the gate loses them, and the agent then times out (which is never an approval). |
| Terminal prompt (CLI) | Smallest thing | Cannot show screenshots, which the contract says the person sees. A long diff in a terminal is easy to skim past. |
| Hosted service | Works for a team | Needs hosting, TLS, accounts and a threat model of its own. Out of proportion for a course project with one approver. |
| GitHub's own PR review as the approval | No new UI | A GitHub review is not bound to the hash of a diff the agent proposed, and the PR would have to exist before the approval, which reverses the contract ("nothing leaves the sandbox before an approval"). |

### Decision

`src/gate/` holds the logic and `src/adapters/gate-server.ts` binds it to `127.0.0.1` (never `0.0.0.0`). The agent talks to it through `RemoteHumanGate`, which implements the `HumanGate` port.

- **Two secrets, two jobs.** The *submit token* lets the agent send a review package and poll for the decision. The *UI token* is printed in the gate's own terminal for the person; it is needed to view a proposal and to decide. The agent never has it, so even a fully compromised agent process cannot decide. (It also cannot sign: it has no private key, ADR-0010.)
- **The gate signs only what it showed.** `GateService.present()` renders the page, checks that the whole escaped diff and its hash are in the page, and only then marks the proposal displayed. `decide()` refuses without that mark, recomputes the hash from the displayed diff, and requires the person to send back the same hash. A diff too large to display whole is refused at submit, so it can never be signed.
- **Approve needs evidence.** CONTRACT 6.3 noted that the signature does not bind screenshots. The gate therefore switches approve off, and refuses it in code, unless at least one before and one after screenshot are present and every screenshot's bytes match the SHA-256 in its reference. Refuse and defer stay available.
- **One decision per proposal**, signed with a fresh random nonce and a short expiry. The approver id comes from the gate's configuration, never from a request.
- **Local web hygiene.** Host header must be the gate's own loopback address (against DNS rebinding), a POST's Origin must be the gate, the cookie is `HttpOnly; SameSite=Strict`, the form carries a per-proposal CSRF token, and a strict Content-Security-Policy forbids scripts and outside resources. The page contains no script at all.
- **The agent side never throws on gate trouble.** If the gate is unreachable, refuses the package, or nobody answers in time, `RemoteHumanGate` returns `timeout`. That is recorded as `gate_timeout` and is never an approval.

### Consequences

- A person and the agent must be able to reach the same loopback port and the same artifact directory (the gate reads screenshots from it and checks their hashes).
- The gate is a second process the owner starts by hand. That is intended: it is the human's tool.
- Loopback is not a security boundary against another user on the same machine, or against the agent process itself running as the same OS user. See ADR-0010 for what that means for the private key.

---

## ADR-0010: Gate keys: generation, key id, custody, rotation, revocation, nonce and expiry

**Status:** accepted, 2026-12-10 (build step 3)

### Decision

- **Generation.** `gate keygen --dir <dir>` makes an Ed25519 pair with the system CSPRNG (`node:crypto`). The private key is written once, with `O_EXCL` (never overwrites a key) and mode `0600`, to `<keyId>.key.pem`. The public key is written to `<keyId>.pub.json` as a `TrustedKey`, which is what goes in the run config. The command prints the public key and never the private key. The directory must be outside any git work tree (checked), so a key cannot be committed by accident, and `.gitignore` also excludes `*.pem`.
- **Key id.** `gk_` + the first 16 hex characters of the SHA-256 of the public key's SPKI DER. The id is derived from the key, so it cannot be attached to another key. The entry point refuses to start if a trusted key's id does not match its public key (`assertKeyIdsMatch`). (The contract tests still use the readable ids `gate-key-1` and `rogue-key-1` with `verifyApproval`; that function does not require the derived form. Only the entry point does.)
- **Custody.** The private key exists only in the gate process: loaded from the file (which must be owner-only, a regular file and outside git, or loading fails) into a `#private` field of `Ed25519Signer`, which prints as its key id only. The agent is configured with `TrustedKey` values, which are public by construction. No code path puts a private key in the ledger, the review package, the PR text or a log; tests assert that on a full run.
- **What this does not give you.** If the agent and the gate run as the same operating-system user on one machine, the agent *process* could read the key file. "The agent holds public keys only" is a property of the code; separating the two processes at the OS level (a different user, a container, or another machine) is the owner's job and is listed in STEP-3. A compromised gate machine is a compromised gate. There is no HSM or hardware key.
- **Rotation.** (1) `gate keygen` a new key. (2) Add its public key to `gate.trustedKeys` of new runs, next to the old one. (3) Start the gate with `--key <new>`. (4) After the longest approval lifetime has passed (at most 60 minutes, below), remove the old public key from the config. Approvals signed by either key verify while both are trusted.
- **Revocation.** Removing a key from `gate.trustedKeys` is the effective act: from then on `verifyApproval` answers `UNKNOWN_KEY` for anything it signed, including approvals not yet used. `gate revoke --key <id>` additionally makes this gate refuse to load that key again (a marker file; the private file is left for the owner to destroy). Revocation cannot withdraw a pull request that already opened; the pull request is still a pull request that a maintainer reviews and merges, or does not.
- **Expiry.** Default 10 minutes, hard maximum 60 (the gate's constructor refuses more). Expiry is exclusive, as in CONTRACT 6.1: an approval is expired at its `expiresAt` instant. A proposal that waited an hour without a decision can no longer be signed.
- **Nonce.** 16 random bytes from the CSPRNG, base64url, new for every decision. It is single use. It is recorded in the ledger when a PR opens (`pr_opened.approvalNonce`), and the PR opener also keeps an in-process set that is filled from the ledger at start, and only after the pull request exists.

### Consequences

- Rotation and revocation are config edits plus one command. There is no key server.
- A lost private key is a new key and a config change; nothing else depends on it.

---

## ADR-0011: GitHub App authentication, the PR opener, and branch protection

**Status:** accepted, 2026-12-10 (build step 3). The App itself has not been created: a person has to do that (STEP-3.md).

### Context

The opener must push only `a11yproof/<runId>`, open a pull request, never merge, and must not be able to do more than that even if the code around it has a bug.

### Decision: authentication

A **GitHub App**, installed on the one repository, authenticating as an installation. A personal access token was rejected (long-lived, tied to a person, usually far broader). A deploy key was rejected (it cannot open pull requests). The flow in `src/adapters/github-app.ts`:

1. Sign a 9-minute RS256 JWT with the App's private key (`iss` = the App id).
2. `POST /app/installations/<id>/access_tokens` asking for **one repository** and **only `contents: write` and `pull_requests: write`**. The response is checked: if it grants anything wider (any other permission, a higher level, more than that one repository), the opener revokes it and fails.
3. Use the installation token to look for an existing open PR for the branch, push, and create the PR.
4. Revoke the token (`DELETE /installation/token`). It is never stored or logged, and it is scrubbed from error text.

The client has a fixed allow-list of four (method, path) pairs: the token request, the token revocation, list pulls and create pull. A request to any other path, including every merge, ref, branch, workflow and admin endpoint, throws before anything is sent. Requests use `redirect: "error"`.

**Permissions the App is created with:** Repository: Contents read and write, Pull requests read and write, Metadata read (always added by GitHub). Nothing else: no Administration, no Workflows, no Actions, no Checks, no Issues, no account permissions, no webhooks.

### Decision: what the opener does

`GitHubPrOpener.open` takes a `VerifiedOpenPrRequest` and, in this order: re-runs the permission policy's `checkOpenPr` (so a cast around the `VerifiedApproval` brand does not help); re-derives the diff from the branch through `BranchPublisher.inspect` and compares it, byte for byte and by hash, with the approved diff (`DIFF_MISMATCH` before anything is sent); checks that title and body are exactly the text `pr-text.ts` builds from structured fields (`isCanonicalPrText`: parse the fields, rebuild, require identical text); gets a token; refuses if a PR for the branch is already open (`PR_ALREADY_EXISTS`); pushes; opens the PR; and **only then** marks the approval nonce consumed. The push sends exactly `<commit>:refs/heads/<workingBranch>` to `https://github.com/<owner>/<name>.git`, a URL built from the run's repo and not read from the clone's own config. No force, no tags, no other ref, no deletion. The token reaches git through the environment (an http extra header), not the command line. The class has no merge, close, delete or force method and neither do the ports it uses (tested).

### Decision: branch protection

An installation token with `contents: write` **cannot be restricted to one branch namespace** by GitHub. So the restriction to `a11yproof/<runId>` is enforced in our code (policy, opener, publisher), and **the owner must add a server-side backstop on the target repository**: protect the base branch with a branch ruleset or protection rule that requires a pull request and at least one review, blocks force pushes and deletion, and has **no bypass for the App**. Then even a bug in the opener cannot change `main`, and a merge needs a person. Because the App has no Workflows permission, GitHub also refuses a push that changes workflow files. GitHub's settings screens change names over time; the exact steps in STEP-3 should be checked against GitHub's current documentation, and the protection should be tested once by hand on a throwaway repository before the pilot.

### Decision: commit identity

Open since ADR-0005. The identity stays configurable (`--commit-name`, `--commit-email`); the default is still `A11yProof <a11yproof@invalid>`. For a real pilot the recommended value is the App's bot identity (`<slug>[bot]` with the `users.noreply.github.com` address GitHub shows for the App), so no person's name or address is used. Commits are not signed, so GitHub shows them as unverified.

### Consequences

- The App must be installed on the repository to be fixed. Fork-based pull requests (for maintainers who will not install an App) are not supported. That is a step 5 question.
- Re-running after a failure is safe: pushing the same commit again is a no-op for git, an open PR is reported, and the approval stays usable until it expires because the nonce was not consumed.
- If the PR is created but the process dies before the ledger entry `pr_opened` is written, a retry sees the open PR and stops with `PR_ALREADY_EXISTS`. A person looks at it. That is the safe side of the failure.

---

## ADR-0012: One run id for sandbox, branch and loop; a check-only entry point

**Status:** accepted, 2026-12-10 (build step 3)

### Context

In step 2 the loop took the run id from `ids.next('run')`, and the caller had to provision the sandbox with the same id before the loop ran.

### Options considered

Add an optional `runId` to `LoopDeps` (small, but it changes the contract text that says the loop mints it), or leave the loop alone and mint the id outside.

### Decision

`executeRun` (`src/run.ts`) mints the id once with `reserveRunId(ids)`, provisions the sandbox and builds the tools (including the PR opener, which needs the working branch) with that id, and hands the loop an `IdSource` whose `next('run')` returns the reserved id exactly once and then throws. The loop is unchanged and every contract test is untouched. After the run it checks that the loop really took the reserved id.

The `a11yproof` entry point (`src/cli/a11yproof.ts`):

- **Check only by default.** Without `--run` it validates the config, prints the plan and which environment variables are present (names only), and exits. It makes no network call and spends nothing. `--run` is explicit.
- **Refuses to start** without a config that names the repository, an explicit allow-list and both budget caps (`checkRunConfig`, which names the missing part), if any target is outside the allow-list, or if a trusted key's id does not match its public key. This happens before a sandbox is created.
- Secrets come from the environment or from owner-only files (App key). Nothing is read from the repo.
- `tsx` was added as a development dependency to run the TypeScript entry points. The default test suite does not import the CLI files; `executeRun`, `checkRunConfig` and the composition are tested directly.

### Consequences

- The wiring is tested end to end with fakes (and the real gate service and real opener) in `test/run.test.ts`. Nothing in this step has been run against a real site, repository or model.
