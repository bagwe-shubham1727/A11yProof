# 08 · Artifact

> **State: drafted by Claude Code on 2026-12-18.** The artifact is the working system in this folder. It is a TypeScript codebase with three command-line entry points (`a11yproof` and `gate` have npm scripts; `release` runs with `npx tsx`) and a test suite. It is not published as a package and not a deployed service. The saved type-check and default-suite outputs ([evidence manifest](evidence/MANIFEST.md)) come from runs made before the final scanner redirect fix, so they do not verify the code as submitted. No run from a clean copy of this folder is saved, so none is claimed, and no stranger run has happened ([STRANGER-RUN.md](../STRANGER-RUN.md)).

## What it is

TypeScript. `package.json` declares Node 22.12 or later (`engines`); every recorded run used Node 24.22.3, and Node 22 was not tried. 48 source files under `src/`. 36 test files under `test/`: 27 in the default suite and 9 opt-in adapter files in `test/adapters/` (plus 7 helper files). Entry points under `src/cli/`: `a11yproof` (a run), `gate` (the human gate: key generation, the review page, revocation) and `release` (lift the block on a violation).

## Run it

From the folder that holds `package.json`:

```bash
npm ci
```

```bash
npm run typecheck
```

```bash
npm test
```

Expected: the type check prints nothing after `tsc --noEmit`; the suite ends with `Test Files  27 passed` and `Tests  1093 passed` (the counts in the saved run).

Opt-in adapter tests (9 files in `test/adapters/`: the git sandbox and publisher, the file ledger, key files, the gate end to end, the Claude adapter on a stub client, and browser tests against servers on 127.0.0.1). Without `A11YPROOF_ADAPTER_BROWSER=1` the browser tests are skipped; with it they drive a real Chromium, which is installed first:

```bash
npx playwright install chromium
```

```bash
A11YPROOF_ADAPTER_BROWSER=1 npm run test:adapters
```

Expected counts are not given: no output of this suite is retained in this folder.

## What you can and cannot run

- **Can:** the whole test suite; the check-only mode of the entry point (reads a run configuration, prints the plan and which environment variables are set, makes no network call, spends nothing): `npm run a11yproof -- --config run.json` (the configuration format is in [STEP-3.md](STEP-3.md)); the gate locally with a throwaway key ([STEP-3.md](STEP-3.md)); the release command against a ledger file (`npx tsx src/cli/release.ts --ledger .a11yproof/ledger.jsonl --repo owner/name --proposal <proposal id> --by "Your Name" --reason "<why>"`; see [STEP-3.md](STEP-3.md)).
- **Cannot, without setup that has not been done:** a real run (`--run`). It needs a GitHub App installed on a target repository, a gate signing key, an Anthropic API key and a target, plus a running gate service (`npm run gate -- serve …`, see [STEP-3.md](STEP-3.md)) and five environment variables: `A11YPROOF_GATE_SUBMIT_TOKEN`, `A11YPROOF_GITHUB_APP_ID`, `A11YPROOF_GITHUB_INSTALLATION_ID`, `A11YPROOF_GITHUB_APP_KEY_FILE` and `ANTHROPIC_API_KEY` (the entry point refuses `--run` if one is missing). The code refuses to start without a repository, an allow-list and both budget caps.

## Toolchain recorded for the runs

macOS on arm64, Node 24.22.3, npm 11.19.1, TypeScript 5.9.3, Vitest 5.1.2, Playwright with Chromium headless shell 153 (the opt-in tests only; the version is read from the installed `playwright` package's `browsers.json`, revision 1243 = 153.0.8010.12, and no saved run records the browser version), git. The dependency list and licences are in [SOURCES.md](../SOURCES.md). Windows and Linux were not tried.

## Where things are

| Path | What |
|---|---|
| `src/loop.ts`, `src/budget.ts`, `src/stop.ts`, `src/verify.ts` | the loop, the budget, the stop reasons, the fix judge |
| `src/policy.ts`, `src/content-lint.ts`, `src/adapters/network-policy.ts` | the permission policy and its helpers |
| `src/ledger.ts`, `src/release.ts`, `src/adapters/file-ledger.ts` | memory |
| `src/approval.ts`, `src/gate/`, `src/adapters/gate-server.ts`, `src/adapters/key-files.ts` | the human gate and keys |
| `src/github/`, `src/adapters/git-publisher.ts`, `src/adapters/github-app.ts` | the PR opener |
| `src/adapters/playwright-*.ts`, `git-sandbox.ts`, `claude-agent.ts` | scanner, re-scanner, editor, model adapter |
| `src/adapters/page-content.ts` | decides whether a scanned page is worth scanning (a blank or error page must not read as a clean scan) |
| `src/run.ts`, `src/adapters/compose.ts`, `src/cli/` | one run end to end (config check, one run id, sandbox, loop), the real adapters assembled into the run's ports, and the three entry points |
| `test/` | the contract tests, the policy and loop tests, and `test/adapters/` (opt-in) |
| `eval/manifest.json` | the evaluation plan (nine planted failures; the pages are not built) |
