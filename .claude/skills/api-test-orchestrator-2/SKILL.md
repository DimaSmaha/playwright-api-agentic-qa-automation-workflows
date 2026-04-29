---
name: api-test-orchestrator-2
description: >-
  EXPLICIT-INVOCATION ONLY. Coordinate the full API test generation pipeline
  end-to-end from an OpenAPI/Swagger JSON schema: scaffold test files
  (api-test-generator), generate scenario documents for every endpoint
  (api-test-scenario-generator), produce scenario-driven spec files
  (api-test-from-scenario-generator), then enhance and validate the specs
  (Phase 4, inline). Use only when the user wants the complete 4-phase pipeline
  in one flow. For any single phase, invoke the individual skill directly.
argument-hint: "<schema-path> [tag]"
---

# api-test-orchestrator-2

EXPLICIT-INVOCATION ONLY.

Coordinate `api-test-generator` → `api-test-scenario-generator` (per endpoint) →
`api-test-from-scenario-generator` → enhance and validate as four sequential phases.
Stops on the first critical failure. Reports phase status after each step.

## When this skill fits

Use for requests like:

- `/api-test-orchestrator-2 openApiSchemas/petstore_schema_store.json store`
- `/api-test-orchestrator-2 openApiSchemas/my-api.json`
- "run the full test generation pipeline on this schema"
- "generate everything end-to-end from this OpenAPI spec"

Do **not** use it for:

- Running a single phase — use `api-test-generator`, `api-test-scenario-generator`,
  or `api-test-from-scenario-generator` directly
- Non-JSON specs (YAML, Postman collections)
- Schemas already fully processed (use individual skills to re-run specific phases)
- Extending or editing already-generated tests by hand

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
Usage: /api-test-orchestrator-2 <schema-path> [tag]
Example: /api-test-orchestrator-2 openApiSchemas/petstore_schema_store.json store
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

After completion, print:

```
Phase 1 complete — scaffold files written to tests/<titleLower>/<tag>/.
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

Always overwrite existing scenario files — the orchestrator invocation already expresses intent to regenerate. The only exception: if an existing file begins with the header `<!-- handcrafted -->`, stop and ask the user before overwriting that specific file.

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

Per-endpoint failure (write error, unhandled exception) → log as a skipped warning, continue with remaining endpoints. Do **not** halt the pipeline.

After all endpoints are processed, print:

```
Phase 2 complete — <N> scenario documents written to requirements/<tag>/.
Skipped: <none | list of METHOD PATH>
```

---

## Phase 3 — Generate scenario-driven spec files (api-test-from-scenario-generator)

**Do not start Phase 3 if Phase 2 produced zero scenario documents.** Stop with:

```
PIPELINE HALTED at Phase 3.
Phase 2 produced no scenario documents — nothing to generate from.
```

Otherwise, invoke the full `api-test-from-scenario-generator` skill:

```
/api-test-from-scenario-generator requirements/<tag> [tag]
```

Execute every step of that skill's workflow:

1. Run `npx tsx scripts/generate-tests-from-scenarios.ts requirements/<tag> [tag]`
2. Run `npx tsc --noEmit` and auto-fix errors (max 3 rounds)
3. Check `playwright.config.ts` registration and report

**Note on directories:** Phase 1 writes to `tests/<titleLower>/<tag>/`. Phase 3 writes to `tests/<tag>/<tag>/`. These are separate directories.

**Critical failure:** generator script exits non-zero → stop and print:

```
PIPELINE HALTED at Phase 3.
The scenario-to-spec script failed.
Fix the error above and re-run Phase 3 manually:
  /api-test-from-scenario-generator requirements/<tag> [tag]
```

**Recoverable warning:** TypeScript errors remain after 3 rounds → mark Phase 3 as WARN, continue to Phase 4.

After completion, print:

```
Phase 3 complete — spec files written to tests/<tag>/<tag>/.
```

---

## Phase 4 — Enhance and validate (inline Claude)

Phase 4 is performed directly by Claude with no external script.

### 4.1 Identify files to enhance

Read the spec file written by Phase 3: `tests/<tag>/<tag>/<tag>.spec.ts`

Read the file in full before making any edits.

### 4.2 Flag tests for enhancement

For each `test(...)` block, flag it if **any** of the following is true:

1. **Unresolved TODO** — any line in the block contains `// TODO`
2. **Status-only assertion** — the block has exactly one `expect(...)` call and it checks only `response.status()`, with no body, schema, or header check
3. **Wrong 404 test data** — test expects HTTP 404 but uses a realistic-looking ID (`1`, `42`, `100`, etc.) instead of a clearly nonexistent value (`999999999` for integers, `"00000000-0000-0000-0000-000000000000"` for UUIDs)
4. **Wrong 400 test data** — test expects HTTP 400 but the payload appears well-formed (constraint violation is not evident from the data)
5. **Missing schema validation** — test reads `response.json()` on a 2xx response but does not call `validateSchema(...)`, and a schema import is already present in the file

Tests with none of these issues must not be modified.

### 4.3 Apply enhancements

For each flagged test, apply targeted edits using the Edit tool:

- **Resolve TODO** — replace `// TODO` comments with concrete `expect` assertions. Use the corresponding scenario row from the requirements markdown (already read in Phase 3) to determine the correct expected value or status. Use `expect([X, Y]).toContain(response.status())` when two statuses are equally valid; use `expect(response.status()).toBe(X)` when one is unambiguous.
- **Strengthen assertions** — after the status check, add:
  - `const body = await response.json();` if not already present
  - `validateSchema(<schemaVar>, body);` for all 2xx responses where a schema variable is imported
  - At least one field assertion for POST/PUT 2xx responses: `expect(body.<field>).toBeDefined()` or `expect(body.<field>).toBe(<value>)` when the value is known from the scenario description
- **Fix 404 test data** — replace realistic IDs with `999999999` (integer paths) or `"00000000-0000-0000-0000-000000000000"` (UUID paths)
- **Fix 400 test data** — adjust the payload so the constraint being tested is actually violated (e.g., omit a required field, set a numeric value outside its documented range)

Make changes in the minimum number of Edit calls. Re-read the file after each round to verify edits are correct before continuing.

### 4.4 Final TypeScript validation

After all enhancements are applied, run:

```bash
npx tsc --noEmit 2>&1
```

If errors are found, apply targeted fixes (max 3 rounds). If errors remain after 3 rounds, mark Phase 4 as WARN and surface the errors to the user.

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
api-test-orchestrator-2 — done
─────────────────────────────────────────────────────────────────────────────
Schema   : <schema-path>
Title    : <info.title>
Domain   : <titleLower>
Tag(s)   : <tag or "all">
Endpoints: <N>

| Phase | Step                        | Status  | Notes                                          |
|-------|-----------------------------|---------|------------------------------------------------|
| 1     | api-test-generator          | SUCCESS | scaffold written to tests/<titleLower>/<tag>/  |
| 2     | api-test-scenario-generator | SUCCESS | <N> scenario docs in requirements/<tag>/       |
| 3     | api-test-from-scenario-gen  | SUCCESS | spec written to tests/<tag>/<tag>.spec.ts      |
| 4     | enhance & validate          | SUCCESS | <N> TODOs resolved, <N> assertions added       |

TypeScript : ✓ clean

Next steps:
  1. Review tests/<tag>/<tag>/<tag>.spec.ts
  2. Add playwright.config.ts project entry if not already registered (see Phase 1 output)
  3. npx playwright test tests/<tag>/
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
- Halt the pipeline on Phase 1 or Phase 3 script non-zero exit — these produce no usable output.
- Never halt for a per-endpoint Phase 2 failure — log the skipped endpoint and continue.
- Never invoke Phase 3 if Phase 2 produced zero scenario documents.
- Never edit `playwright.config.ts` — read and report only.
- Never overwrite handcrafted fixtures — Phase 1 fixture-protection logic applies in full.
- In Phase 4, never modify a test that has no flagged criteria — targeted edits only.
- Never add `// @ts-ignore` or `as any` to resolve TypeScript errors — fix the actual type.
- Never start Phase 4 edits before Phase 3's TypeScript pass completes (or hits the 3-round cap).
- Run `npx tsc --noEmit` after every round of edits — never declare TypeScript clean without running it.
- If the user invokes this skill for a single phase, redirect them: "For Phase N alone, use `/<individual-skill>` directly."
- Keep all phase output visible — do not suppress script stdout or stderr.
