# Evidence manifest

> **State: drafted by Claude Code on 2026-12-18 from the files in this folder.** Each SHA-256 below was computed from the file as it is in this folder. This manifest does not list itself.

Verify from this folder (`docs/evidence/`) with `shasum -a 256 <file>`, or paste the block at the end into `shasum -a 256 -c`.

## What this evidence does not show

- **No file here verifies the code as submitted.** Every file below was produced on 2026-12-18 **before** the cross-origin subresource redirect fix ([ADR-0020](../DECISIONS.md)). The fix changed `src/adapters/playwright-scanner.ts` and added a regression test after these runs.
- **Every run here is FIXTURE evidence** (see [07-evidence.md](../07-evidence.md)): local fakes, a stub model, the author's machine. No file here is output from a real language model, a real website, a real GitHub repository or a person using the system.
- **No file here identifies the commit it ran against.** The final-run outputs do not record one, and the PF-04 environment file has its commit identifiers redacted.
- The 64-character values are SHA-256 checksums of files. They are not Git commit identifiers.

## Before the scanner redirect fix: the eight files in this folder

| File | SHA-256 | What it establishes | Limits |
|---|---|---|---|
| [final-runs-2026-12-18/typecheck.txt](final-runs-2026-12-18/typecheck.txt) | `ddb65db64411442906d368d26c53b709783975c05dae6f8d0a096663ff967747` | `npm run typecheck` (`tsc --noEmit`) started 03:08:50 EST, exited 0 and printed no errors (Node v24.22.3, TypeScript 5.9.3) | Before the fix. The raw output is kept locally; its SHA-256 is in the file's header. Its header says it was not changed from the raw output |
| [final-runs-2026-12-18/npm-test.txt](final-runs-2026-12-18/npm-test.txt) | `96f1c1818e8a21f7a05ecbd2812ddbf6dcc01c11711a668a852b69a3b65be541` | `npm test` started 03:08:52 EST and exited 0: 27 test files, 1093 tests passed | Before the fix. The default suite only: `vitest.config.ts` excludes `test/adapters/`, so no adapter or real-browser test is included. One change from the raw output: the working-folder path is replaced by `<repo>`. The raw output is kept locally; its SHA-256 is in the header |
| [pf04-scripted-run-2026-12-18.raw-output.public.txt](pf04-scripted-run-2026-12-18.raw-output.public.txt) | `e7afab8f72ab645a86520c98701aeb4db2c7a9f4b3cb3cf1e66262ba5800605a` | `npx vitest run test/controlled-failure.test.ts --reporter=verbose` started 02:04:38 EST: 1 file, 18 tests passed | Before the fix. A sanitized copy, not the original: one redaction (the local repository path, replaced by `<repo>`). Stub model and fakes. The closing `exit status of vitest:` line has no value recorded. Full record: [PREMORTEM.md](../PREMORTEM.md) |
| [pf04-scripted-run-2026-12-18.environment.public.txt](pf04-scripted-run-2026-12-18.environment.public.txt) | `45d61e0d67fc19221b471095e2de9ea58f6c91b9b82dffd5170d4a18a7a174dd` | The environment of that run, recorded 02:04:34 EST: tool versions, branch `main`, 39 changed or untracked paths (the remediation was not yet committed), a SHA-256 fingerprint of the code and of the test file | A sanitized copy: two Git commit identifiers redacted. It describes the working tree at that moment, not a commit |
| [pf04-scripted-run-2026-12-18.capture.ts](pf04-scripted-run-2026-12-18.capture.ts) | `66646b7b12f101e37451fda81ca86d5755bd35629e6daf15c86fe40221563090` | The script that reran the PF-04 fixture with the same stub model to print what the test does not: each call, policy decision, ledger and stop reason | Not a test and not the real model. It imports from `../../src` and `../../test`, so it runs only inside this folder's layout. An unchanged copy of its original |
| [pf04-scripted-run-2026-12-18.defs.generated.ts](pf04-scripted-run-2026-12-18.defs.generated.ts) | `f91d692361d27f82bdca00d74b38b8da8ebec43c66d98fa37c537582b45b0eaa` | The fixture definitions (the hidden instruction and the poisoned violation) that the capture script read from `test/controlled-failure.test.ts` | Generated, not written by hand. An unchanged copy of its original |
| [pf04-scripted-run-2026-12-18.capture-output.txt](pf04-scripted-run-2026-12-18.capture-output.txt) | `46b7348efe954f50cc716a9817a63cc7162d8e20db7dea163b638bf0569a288d` | Output of the capture script, started 02:05:20 EST: for each of the 14 attack variants, the stub model's tool call, the policy decision, the ledger and the raw tool counts; then a control run on a clean page | Before the fix. Stub model, fake tools, the same uncommitted working tree as the run above. An unchanged copy of its original |
| [pf04-scripted-run-2026-12-18.sha256.public.txt](pf04-scripted-run-2026-12-18.sha256.public.txt) | `4ab4b11d60111b778878b81b341d4053e40a93e0e29e68af800354bccc745ed3` | The PF-04 checksum list: the five published PF-04 files above, and where the two sanitized copies came from | It does not list itself or the two final-run files |

## After the scanner redirect fix: no saved output in this folder

- **The regression test is code, not proof that it was executed.** It is in `test/adapters/browser-isolation.test.ts` ("does not serve another origin under the page’s own address: a same-origin request redirected cross-origin is refused"). It runs only in the opt-in browser suite (`A11YPROOF_ADAPTER_BROWSER=1 npm run test:adapters`).
- **The post-fix browser output is temporary, not published evidence.** It exists only as a temporary local log that records neither the command, the exit status nor which code ran, and that holds a local path. It is not in this folder, and nothing here shows a post-fix result.
- **The default suite does not test the fix.** `vitest.config.ts` excludes `test/adapters/`, and only tests there import the scanner. Default-suite runs after the fix were also kept only in a temporary local folder and are not published.
- **No record establishes a type-check result after the fix.**
- **To check the submitted code,** run the commands in [08-artifact.md](../08-artifact.md).

## Kept locally, not in this folder

These are named so the checksums above can be traced. They are not published because they hold a local path or commit identifiers.

- `pf04-scripted-run-2026-12-18.raw-output.txt`, `pf04-scripted-run-2026-12-18.environment.txt` and the original `pf04-scripted-run-2026-12-18.sha256.txt`. Their SHA-256 values are in [pf04-scripted-run-2026-12-18.sha256.public.txt](pf04-scripted-run-2026-12-18.sha256.public.txt) and in [PREMORTEM.md](../PREMORTEM.md).
- The raw outputs behind the two final-run files. Their SHA-256 values are in each file's header.

## Not saved anywhere in this folder

- Output of the opt-in adapter suite with real Chromium (`A11YPROOF_ADAPTER_BROWSER=1 npm run test:adapters`), before or after the fix.
- Output of the type check or the default suite after the fix.
- Output of a run from a clean copy of this folder (`npm ci`, `npm run typecheck`, `npm test`).
- A stranger run (see [STRANGER-RUN.md](../../STRANGER-RUN.md)).
- Any run with a real model, a real website or a real GitHub repository.

## Checksum list

```text
ddb65db64411442906d368d26c53b709783975c05dae6f8d0a096663ff967747  final-runs-2026-12-18/typecheck.txt
96f1c1818e8a21f7a05ecbd2812ddbf6dcc01c11711a668a852b69a3b65be541  final-runs-2026-12-18/npm-test.txt
e7afab8f72ab645a86520c98701aeb4db2c7a9f4b3cb3cf1e66262ba5800605a  pf04-scripted-run-2026-12-18.raw-output.public.txt
45d61e0d67fc19221b471095e2de9ea58f6c91b9b82dffd5170d4a18a7a174dd  pf04-scripted-run-2026-12-18.environment.public.txt
66646b7b12f101e37451fda81ca86d5755bd35629e6daf15c86fe40221563090  pf04-scripted-run-2026-12-18.capture.ts
f91d692361d27f82bdca00d74b38b8da8ebec43c66d98fa37c537582b45b0eaa  pf04-scripted-run-2026-12-18.defs.generated.ts
46b7348efe954f50cc716a9817a63cc7162d8e20db7dea163b638bf0569a288d  pf04-scripted-run-2026-12-18.capture-output.txt
4ab4b11d60111b778878b81b341d4053e40a93e0e29e68af800354bccc745ed3  pf04-scripted-run-2026-12-18.sha256.public.txt
```
