# 10 · Transfer reflection

> **State: NOT WRITTEN. This document is yours.** Chapter 15 and the assignment say an AI should not write personal reflection or make the ship, narrow, defer or stop decision, and that "the thin-sentence test" applies: a sentence you could have written without knowing anything the project record does not state does not count. Claude Code prepared only the structure and the pointers below. Everything under a heading marked **[AUTHOR]** is empty on purpose.

## 1. What I will hand to an agent more readily

**[AUTHOR]** Say what, with a pointer to evidence (a transcript line, a diff, a test, an edit you made). Places in the record where the work was delegated and what came back: the contract-first tests and the loop ([STEP-1.md](STEP-1.md) to [STEP-3.md](STEP-3.md)); the remediation fixes, each written test-first ([07-evidence.md](07-evidence.md)); the review of the remediation ([09-audit-note.md](09-audit-note.md)).

## 2. What I will keep practising

**[AUTHOR]** Say what must stay yours, with a pointer. Places in the record where the decision was yours: the PF-04 prediction sentence ([PREMORTEM.md](PREMORTEM.md)); refusing to make every review gap an "accepted risk" and separating defects from limitations; the choice of what to publish and what to hold back; approvals of each commit.

## 3. What stayed human, and why

**[AUTHOR]** The decisions no score settles: who the pilot may touch, whether a maintainer's consent exists, whether the approver actually reads a diff, what the system must never do ([03-action-surface-map.md](03-action-surface-map.md), [01-brief.md](01-brief.md)).

## 4. Ship, narrow, defer or stop

Compare the four options against the same criteria first, then choose. The evidence to cite is in [07-evidence.md](07-evidence.md) and [09-audit-note.md](09-audit-note.md). Claude Code can draft the comparison; **it cannot supply the weights or the choice**, because the criteria express values and someone has to own them.

| Criterion | Ship | Narrow | Defer | Stop |
|---|---|---|---|---|
| Benefit | **[AUTHOR]** | | | |
| Data exposure | | | | |
| Action consequence | | | | |
| Evidence strength | | | | |
| Reversibility | | | | |
| Review labour | | | | |
| Consent | | | | |
| Maintenance | | | | |
| Unresolved harm | | | | |

Facts that bear on the choice (from the record, not a recommendation):

- Nothing has been run against a real site, repository or model. The film's figures are targets.
- Consent from any maintainer does not exist; the pilot and the GitHub App are not set up.
- Ten review findings are open ([09-audit-note.md](09-audit-note.md)); two of them (A-R01 and A-R03) are Medium.
- The agent cannot merge and cannot open a pull request without a signed approval; a refusal is permanent.
- A "narrower" system the record already supports: scanning and fixing synthetic local pages only, with the gate, and no pull request opened anywhere.

**The decision: [AUTHOR]** choose one of ship, narrow, defer or stop, in your words, with: the rejected alternatives and why; the condition and the owner if you defer; who may revisit it; what evidence would change it; the review date; and one sentence on what this packet does **not** establish.

## 5. Which part is Claude's and which is mine

**[AUTHOR]** Write the recommendation in labelled parts, so the judgments are separable: what Claude produced; what you add that the packet could not show; why the evidence should be trusted (cite rows of [07-evidence.md](07-evidence.md), not confidence); why this is the right action for these people; the recommendation you sign.

## 6. The controlled recovery, cited

The controlled failure the assignment asks you to recover from is PF-04. The scripted execution is recorded in [PREMORTEM.md](PREMORTEM.md); the recovery that was reviewed is the fixes in [DECISIONS.md](DECISIONS.md) ADR-0013 to ADR-0019. **[AUTHOR]** Say what you decided after the failures the reviews found, and whether any of them reopened an earlier decision.
