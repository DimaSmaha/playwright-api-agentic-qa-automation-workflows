---
name: api-test-orchestrator-1-to-pr
description: >-
  EXPLICIT-INVOCATION ONLY. Run the full api-test-orchestrator-1 pipeline
  (scaffold → scenarios → expand scaffold inline → enhance/validate), then ship
  the generated files to a new GitHub PR via gf-ship (branch + commit + push +
  PR). Use when you want generated API tests published to a PR in one flow.
argument-hint: "<schema-path> [tag] [work-item-id]"
---

# api-test-orchestrator-1-to-pr

EXPLICIT-INVOCATION ONLY. FULLY AUTONOMOUS — no prompts to the user.

Run `api-test-orchestrator-1` end-to-end, then call `gf-ship` to branch, commit,
push, and open a PR with the generated files. Stops on the first critical failure.

## Autonomy contract

Invoking this skill is unconditional authorization for the entire pipeline.
**Never pause to ask the user anything** — no confirmations, no "shall I proceed?",
no "is this the right branch name?". Make all decisions from the inputs and schema
alone and keep moving. The only time output is produced mid-run is the per-phase
status lines; everything else runs silently to completion.

Decisions that would otherwise require user input are resolved as follows:

| Question | Resolved automatically |
|---|---|
| `work-item-id` not supplied | synthesize from schema title + tag |
| Branch already exists | stop with FAILED — do not ask, do not force-push |
| Handcrafted fixture detected | skip overwrite, log warning, continue |
| Handcrafted scenario doc detected (`<!-- handcrafted -->`) | skip overwrite, log warning, continue |
| Per-endpoint scenario failure | log as WARN, continue to next endpoint |
| TypeScript errors after 3 fix rounds | mark phase WARN, continue to next phase |
| PR already exists for branch | return existing PR URL, mark Phase 5 SUCCESS |

**Sub-skill override:** When any sub-skill (`api-test-orchestrator-1`, `gf-ship`, or their dependencies) would otherwise pause to ask the user, apply the resolution in this table instead and continue without prompting.

## When this skill fits

Use for requests like:

- `/api-test-orchestrator-1-to-pr openApiSchemas/petstore_schema_store.json store`
- `/api-test-orchestrator-1-to-pr openApiSchemas/my-api.json user GH-42`
- "generate API tests from the schema and open a PR"
- "run orchestrator-1 and ship the results"

Do **not** use it for:

- Running only the test generation without a PR — use `api-test-orchestrator-1` directly
- Running only the git workflow — use `gf-ship` directly
- Non-JSON specs (YAML, Postman collections)

---

## What you need before starting

- `schema-path` pointing to a valid OpenAPI/Swagger JSON file (required)
- `tag` to scope generation to one Swagger tag (optional; omit to process all tags)
- `work-item-id` for the branch name and PR title (optional; auto-derived from schema title + tag if omitted)
- `GITHUB_TOKEN` set in environment or `.env` (required for the PR phase)
- `npx tsx` and `npx tsc` available in PATH

---

## Phase 0 — Derive context

### 0.1 Parse arguments

```
schema-path   required
tag           optional
work-item-id  optional
```

If `schema-path` is missing, stop immediately and print:

```
Usage: /api-test-orchestrator-1-to-pr <schema-path> [tag] [work-item-id]
Example: /api-test-orchestrator-1-to-pr openApiSchemas/petstore_schema_store.json store GH-42
```

### 0.2 Read schema and derive names

Use the Read tool to open `<schema-path>`. Derive `titleLower` from `schema.info.title`:

```
titleLower = title
  .replace(/\bswagger\b\s*/gi, '')
  .replace(/\s+/g, '')
  .trim()
  .toLowerCase()
```

Example: `"Swagger Petstore"` → `"petstore"`

### 0.3 Derive branch and commit metadata

If `work-item-id` was supplied, use it as-is for the branch slug.
If not, synthesize one:

```
work-item-id = api-tests-<titleLower>[-<tag>]
```

Example without tag: `api-tests-petstore`
Example with tag `store`: `api-tests-petstore-store`

Set:

```
branchSlug   = feat/<work-item-id>
commitType   = feat
commitScope  = tests
commitSubject = add API tests for <tag or titleLower> endpoints
prTitle      = feat(tests): add API tests for <tag or titleLower> (<titleLower>)
```

Print:

```
Schema  : <schema-path>
Title   : <info.title>  →  titleLower = <titleLower>
Tag     : <tag or "all">
Branch  : <branchSlug>
PR title: <prTitle>
```

---

## Phase 1–4 — Run api-test-orchestrator-1

Invoke the full `api-test-orchestrator-1` skill with the same schema and tag arguments:

```
/api-test-orchestrator-1 <schema-path> [tag]
```

Execute all phases (0 through 4) of that skill without abbreviation. Let it print its own phase output verbatim.

**Critical failure:** if `api-test-orchestrator-1` halts at any phase → stop and print:

```
PIPELINE HALTED — api-test-orchestrator-1 failed at Phase <N>.
Fix the error above before running this skill again.
The git workflow (Phase 5) was not started.
```

Do not continue to Phase 5 if orchestrator-1 ended with FAILED status.

Proceed to Phase 5 even if orchestrator-1 ended with WARN status (recoverable issues only).

After orchestrator-1 completes, record the generated paths:

```
specFile        = tests/<titleLower>/<tag>/<tag>.spec.ts   (or tests/<titleLower>/ for all-tag runs)
scenarioDocs    = requirements/<tag>/                       (or requirements/ for all-tag runs)
```

---

## Phase 5 — Ship to PR (gf-ship)

Invoke the full `gf-ship` skill, passing the generated files and derived metadata.

Call `gf-ship` with the following resolved values:

```
work-item-id   : <work-item-id derived in Phase 0>
title          : <prTitle>
commit-type    : feat
commit-subject : <commitSubject>
commit-scope   : tests
files          : tests/<titleLower>/<tag>/  requirements/<tag>/
```

Execute every step of `gf-ship` without abbreviation:
1. `gf-branch` — create branch `<branchSlug>` from latest main
2. `gf-commit` — stage the generated files and commit
3. `gf-push` — push the branch to origin
4. `gf-pr` — open a PR targeting main

**Critical failure at any gf-ship phase** → stop and print:

```
PIPELINE HALTED at Phase 5 (<gf-phase-name>).
The API tests were generated successfully but could not be shipped.
Generated files are on disk — retry with /gf-ship or fix the error above.
```

---

## Phase summary table

After all phases complete (or after a halt), print:

```
─────────────────────────────────────────────────────────────────────────────
api-test-orchestrator-1-to-pr — done
─────────────────────────────────────────────────────────────────────────────
Schema   : <schema-path>
Title    : <info.title>
Domain   : <titleLower>
Tag(s)   : <tag or "all">
Branch   : <branchSlug>

| Phase | Step                        | Status  | Notes                                              |
|-------|-----------------------------|---------|----------------------------------------------------|
| 1     | api-test-generator          | SUCCESS | scaffold: tests/<titleLower>/<tag>.spec.ts         |
| 2     | api-test-scenario-generator | SUCCESS | <N> scenario docs in requirements/<tag>/           |
| 3     | expand scaffold spec        | SUCCESS | <N> tests added to spec                            |
| 4     | enhance & validate          | SUCCESS | <N> TODOs resolved, <N> assertions added           |
| 5     | gf-ship                     | SUCCESS | PR: <PR URL>                                       |

PR: <PR URL>
─────────────────────────────────────────────────────────────────────────────
```

Status values:

| Value   | Meaning                                                                 |
|---------|-------------------------------------------------------------------------|
| SUCCESS | Phase completed with no errors                                          |
| WARN    | Phase completed with recoverable issues (TS errors, skipped endpoints)  |
| FAILED  | Critical failure — pipeline halted at this phase                        |
| SKIPPED | Not reached because a prior phase FAILED                                |

---

## Hard rules

- **Never prompt the user during execution** — all decisions are resolved automatically per the autonomy contract above.
- All hard rules from `api-test-orchestrator-1` apply in Phases 1–4.
- All hard rules from `gf-ship` apply in Phase 5.
- Never start Phase 5 if orchestrator-1 ended with FAILED status.
- Never push to or create a PR from `main`.
- Never guess the PR URL — use exactly what `gh` prints.
- If tests were generated but the PR failed, report the generated file paths so the user can ship manually.
- If the user only wants test generation without a PR, redirect them to `api-test-orchestrator-1`.
- If the user only wants the git workflow, redirect them to `gf-ship`.
