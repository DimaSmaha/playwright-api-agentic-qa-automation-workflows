---
name: api-test-orchestrator-1
description: >-
  EXPLICIT-INVOCATION ONLY. Coordinate a 4-phase API test generation pipeline
  from an OpenAPI/Swagger JSON schema: scaffold test files (api-test-generator),
  generate scenario documents per endpoint (api-test-scenario-generator), expand
  the scaffold spec with scenario-derived test cases inline (Phase 3, Claude),
  then enhance and validate the result (Phase 4, Claude). Unlike
  api-test-orchestrator, Phase 3 enriches the existing scaffold spec instead of
  generating a separate spec file. Use when you want one unified spec that
  combines scaffolded structure with comprehensive scenario coverage.
argument-hint: "<schema-path> [tag]"
---

# api-test-orchestrator-1

EXPLICIT-INVOCATION ONLY.

Coordinate `api-test-generator` → `api-test-scenario-generator` (per endpoint) →
expand scaffold spec with scenario cases → enhance and validate.
Stops on the first critical failure. Reports phase status after each step.

## When this skill fits

Use for requests like:

- `/api-test-orchestrator-1 openApiSchemas/petstore_schema_store.json store`
- `/api-test-orchestrator-1 openApiSchemas/my-api.json`
- "generate api tests from the schema and enrich them with scenario coverage"
- "scaffold + scenario expansion in one flow"

Do **not** use it for:

- Running a single phase — use individual skills directly
- Non-JSON specs (YAML, Postman collections)
- Generating a separate scenario-driven spec file — use `api-test-orchestrator-2` instead

### Difference from api-test-orchestrator-2

| | api-test-orchestrator-2 | api-test-orchestrator-1 |
|---|---|---|
| Phase 3 | Runs `generate-tests-from-scenarios.ts` → new spec in `tests/<tag>/` | Claude expands the existing scaffold spec in `tests/<titleLower>/<tag>/` |
| Result | Two separate spec files | One unified spec file |

---

## What you need before starting

- `schema-path` pointing to a valid OpenAPI/Swagger JSON file (required)
- `tag` to scope generation to one Swagger tag (optional; omit to process all tags)
- `npx tsx` and `npx tsc` available in PATH

---

## Phase 0 — Validate inputs and introspect schema

### 0.1 Parse arguments

`schema-path` is required. If missing, stop immediately and print:

```
Usage: /api-test-orchestrator-1 <schema-path> [tag]
Example: /api-test-orchestrator-1 openApiSchemas/petstore_schema_store.json store
```

### 0.2 Verify schema file and parse JSON

Use the Read tool to open `<schema-path>`. If the file does not exist, stop with:

```
ERROR: schema file not found: <schema-path>
```

Parse the content as JSON. If parsing fails, stop with:

```
ERROR: <schema-path> is not valid JSON. Fix syntax errors before running the orchestrator.
```

### 0.3 Derive names

From `schema.info.title`:

```
titleLower = title
  .replace(/\bswagger\b\s*/gi, '')
  .replace(/\s+/g, '')
  .trim()
  .toLowerCase()
```

Example: `"Swagger Petstore"` → `"petstore"`

### 0.4 Extract endpoint list

Walk `schema.paths`. For each path string and HTTP method (`get`, `post`, `put`, `patch`, `delete`) that has an operation object:

- Extract the first element of `tags[]` as the operation tag (lowercase); default to `"default"` if absent
- If `[tag]` argument was supplied, keep only operations whose tag matches (case-insensitive)

Build `endpointList`: ordered array of `{ METHOD, pathString, tag }` tuples.

If `endpointList` is empty after filtering, stop with:

```
WARNING: No endpoints found for tag "<tag>" in <schema-path>. Check the tag name and retry.
```

### 0.5 Print confirmation

```
Schema  : <schema-path>
Title   : <info.title>  →  titleLower = <titleLower>
Tag     : <tag or "all">
Endpoints to process: <N>

METHOD  PATH
------  ----
GET     /store/inventory
POST    /store/order
...
```

---

## Phase 1 — Scaffold test files (api-test-generator)

Invoke the full `api-test-generator` skill with the same arguments:

```
/api-test-generator <schema-path> [tag]
```

Execute every step of that skill's workflow without abbreviation:

1. Protect handcrafted fixtures (check for `getOrFetch`, `auth.setup`, `storageState`, `../../utils/env`)
2. Run `npx tsx scripts/generate-api-tests.ts <schema-path> [tag]`
3. Restore handcrafted fixture if one was saved
4. Run `npx tsc --noEmit` and auto-fix errors (max 3 rounds)
5. Check `playwright.config.ts` registration and report

**Critical failure:** generator script exits non-zero → stop and print:

```
PIPELINE HALTED at Phase 1.
The generator script failed — no scaffold was produced.
Fix the schema or script error above and re-run the orchestrator.
```

**Recoverable warning:** TypeScript errors remain after 3 rounds → mark Phase 1 as WARN, continue to Phase 2.

After completion, record the path of the scaffold spec:

```
scaffoldSpec = tests/<titleLower>/<tag>/<tag>.spec.ts
```

Print:

```
Phase 1 complete — scaffold spec written to <scaffoldSpec>.
```

---

## Phase 2 — Generate scenario documents (api-test-scenario-generator)

For each `{ METHOD, pathString }` in `endpointList`, invoke `api-test-scenario-generator`:

```
/api-test-scenario-generator <METHOD> <pathString> --openapiSpec <schema-path>
```

Execute the full scenario generator skill workflow for each endpoint.

### Batching

Process all endpoints sequentially without user confirmation between them. For schemas with more than 20 endpoints, print a progress line after each:

```
[N/total] Generated scenarios for <METHOD> <pathString>
```

### Overwrite behavior

Always overwrite existing scenario files — the orchestrator invocation already expresses intent to regenerate. The only exception: if an existing file begins with `<!-- handcrafted -->`, stop and ask the user before overwriting that specific file.

### Output paths

The scenario generator writes files following this convention:

```
requirements/<tag>/<METHOD>_<path_segments>.md
```

Path segment transformation: replace `/` with `_`, strip leading `_`, replace `{param}` → `param`.

Examples:
- `POST /store/order` → `requirements/store/POST_store_order.md`
- `GET /store/order/{orderId}` → `requirements/store/GET_store_order_orderId.md`

### Failure handling

Per-endpoint failure → log as a skipped warning, continue with remaining endpoints. Do **not** halt the pipeline.

After all endpoints are processed, print:

```
Phase 2 complete — <N> scenario documents written to requirements/<tag>/.
Skipped: <none | list of METHOD PATH>
```

---

## Phase 3 — Expand scaffold spec with scenario-derived test cases (inline Claude)

**Do not start Phase 3 if Phase 2 produced zero scenario documents.** Stop with:

```
PIPELINE HALTED at Phase 3.
Phase 2 produced no scenario documents — nothing to expand from.
```

Phase 3 is performed directly by Claude. No external script is called. The goal is to add test cases from the scenario documents into the existing `scaffoldSpec`, not to create a new file.

### 3.1 Read inputs

Read the scaffold spec: `<scaffoldSpec>` (written by Phase 1).

Read all scenario documents from `requirements/<tag>/` (written by Phase 2).

### 3.2 Map scenarios to endpoints

For each scenario document, parse the filename to recover `{ METHOD, path }`:

```
POST_store_order.md → POST /store/order
GET_store_order_orderId.md → GET /store/order/{orderId}
```

Parse the markdown table in each document to extract the scenario rows:

| # | Scenario | Test Type | Description | Expected Result | HTTP Status | Priority | Recommended Test Level |

### 3.3 Identify missing test cases

For each scenario row, check whether the scaffold spec already contains a test with:

- The same endpoint (`METHOD /path`)
- The same test type or a semantically equivalent description (fuzzy match on the Scenario name)

A test is considered **present** if its `test(...)` name contains the scenario name or a close substring match.

A test is considered **missing** if no such match exists.

Collect all missing scenarios grouped by `{ METHOD, path, testType }`.

### 3.4 Add missing test cases

For each group of missing scenarios, locate the correct `test.describe` block in the scaffold spec:

- Outer `test.describe` → endpoint (e.g., `"GET /store/order/{orderId}"`)
- Inner `test.describe` → test type (e.g., `"Validation"`, `"Happy Path"`)

If the outer `test.describe` exists but the inner `test.describe` for that test type does not, add it.

If the outer `test.describe` for that endpoint does not exist, add it at the end of the spec file.

For each missing scenario, add a test block using the controller, fixture, and schema imports already present in the file:

```typescript
test('<Scenario name>', async ({ request }) => {
  const response = await <controller>.<method>(<args>);
  expect(response.status()).toBe(<HTTP Status>);
  // <additional assertion placeholder based on test type>
});
```

Argument inference rules (same as `api-test-from-scenario-generator`):

- HTTP 404 expected → use `999999999` for integer IDs, `"00000000-0000-0000-0000-000000000000"` for UUID paths
- HTTP 400 expected → pass a payload that violates the constraint described in the scenario (omit a required field, use out-of-range value, etc.)
- HTTP 200/201 expected → use realistic valid arguments matching the schema

Import rules: do not add new imports — reuse what Phase 1 already generated. If a required import is missing, add it at the top of the file.

### 3.5 TypeScript validation

After all additions, run:

```bash
npx tsc --noEmit 2>&1
```

Auto-fix any errors (max 3 rounds). If errors remain after 3 rounds, mark Phase 3 as WARN and continue to Phase 4.

### 3.6 Report Phase 3 results

```
Phase 3 complete — scaffold spec expanded.
  Scenarios read   : <N total across all requirements docs>
  Tests already present : <N>
  Tests added      : <N>
  TypeScript       : ✓ clean | ✗ <N> errors remaining
```

---

## Phase 4 — Enhance and validate (inline Claude)

Phase 4 is performed directly by Claude with no external script.

### 4.1 File to enhance

Read the scaffold spec in full: `<scaffoldSpec>` (now expanded by Phase 3).

### 4.2 Flag tests for enhancement

For each `test(...)` block, flag it if **any** of the following is true:

1. **Unresolved TODO** — any line in the block contains `// TODO`
2. **Status-only assertion** — the block has exactly one `expect(...)` call and it checks only `response.status()`, with no body, schema, or header check
3. **Wrong 404 test data** — test expects HTTP 404 but uses a realistic-looking ID (`1`, `42`, `100`, etc.) instead of `999999999` (int) or `"00000000-0000-0000-0000-000000000000"` (UUID)
4. **Wrong 400 test data** — test expects HTTP 400 but the payload appears well-formed
5. **Missing schema validation** — test reads `response.json()` on a 2xx response but does not call `validateSchema(...)`, and a schema import is already present in the file

Tests with none of these issues must not be modified.

### 4.3 Apply enhancements

For each flagged test, apply targeted edits using the Edit tool:

- **Resolve TODO** → concrete `expect` assertion. Use the scenario row for the expected value or status. Use `expect([X, Y]).toContain(response.status())` when two statuses are equally valid.
- **Strengthen assertions** → add `const body = await response.json()`, `validateSchema(<schemaVar>, body)` for 2xx, at least one field assertion for POST/PUT 2xx responses
- **Fix 404 test data** → replace realistic IDs with `999999999` (int) or `"00000000-0000-0000-0000-000000000000"` (UUID)
- **Fix 400 test data** → ensure payload actually violates the constraint being tested

Never touch tests with no flagged criteria.

### 4.4 Final TypeScript validation

After all enhancements, run:

```bash
npx tsc --noEmit 2>&1
```

Auto-fix errors (max 3 rounds). If errors remain, mark Phase 4 as WARN and surface them.

### 4.5 Report Phase 4 results

```
Phase 4 complete — enhancements applied.
  TODOs resolved      : <N>
  Assertions added    : <N>
  Test data corrected : <N>
  Tests modified      : <N> / <total>
  TypeScript          : ✓ clean | ✗ <N> errors remaining
```

---

## Phase summary table

After all phases complete (or after a halt), print:

```
─────────────────────────────────────────────────────────────────────────────
api-test-orchestrator-1 — done
─────────────────────────────────────────────────────────────────────────────
Schema   : <schema-path>
Title    : <info.title>
Domain   : <titleLower>
Tag(s)   : <tag or "all">
Endpoints: <N>

| Phase | Step                        | Status  | Notes                                              |
|-------|-----------------------------|---------|-----------------------------------------------------|
| 1     | api-test-generator          | SUCCESS | scaffold spec: tests/<titleLower>/<tag>.spec.ts    |
| 2     | api-test-scenario-generator | SUCCESS | <N> scenario docs in requirements/<tag>/           |
| 3     | expand scaffold spec        | SUCCESS | <N> tests added to <scaffoldSpec>                  |
| 4     | enhance & validate          | SUCCESS | <N> TODOs resolved, <N> assertions added           |

TypeScript : ✓ clean

Next steps:
  1. Review <scaffoldSpec>
  2. Add playwright.config.ts project entry if not already registered (see Phase 1 output)
  3. npx playwright test <scaffoldSpec>
─────────────────────────────────────────────────────────────────────────────
```

Status values:

| Value   | Meaning                                                                   |
|---------|---------------------------------------------------------------------------|
| SUCCESS | Phase completed with no errors                                            |
| WARN    | Phase completed with recoverable issues (TS errors, skipped endpoints)    |
| FAILED  | Critical failure — pipeline halted at this phase                          |
| SKIPPED | Not reached because a prior phase FAILED                                  |

---

## Hard rules

- Never skip Phase 0 validation — halt immediately on missing schema or invalid JSON.
- Halt the pipeline on Phase 1 script non-zero exit.
- Never halt for a per-endpoint Phase 2 failure — log the skipped endpoint and continue.
- Never invoke Phase 3 if Phase 2 produced zero scenario documents.
- In Phase 3, never create a new spec file — only expand the existing `<scaffoldSpec>`.
- In Phase 3, never remove or overwrite existing tests — only add new ones.
- Never edit `playwright.config.ts` — read and report only.
- Never overwrite handcrafted fixtures — Phase 1 fixture-protection logic applies in full.
- In Phase 4, never modify a test that has no flagged criteria — targeted edits only.
- Never add `// @ts-ignore` or `as any` to resolve TypeScript errors — fix the actual type.
- Run `npx tsc --noEmit` after every round of edits — never declare TypeScript clean without running it.
- If the user invokes this skill for a single phase, redirect them to the individual skill.
- Keep all phase output visible — do not suppress script stdout or stderr.
