---
name: api-test-generator
description: >-
  Generate Playwright API test files (controller, schema, fixture, api-manager,
  spec) from an OpenAPI/Swagger JSON schema using the project's generate-api-tests
  script, then TypeScript-validate and auto-fix the output. Use when the user
  provides a schema file path and wants end-to-end test scaffolding generated.
  Do not use for writing individual test cases manually or for non-OpenAPI specs.
argument-hint: "<schema-path> [tag]"
---

# api-test-generator

Generate and validate Playwright API test scaffolding from an OpenAPI/Swagger JSON schema.

## When this skill fits

Use for requests like:

- `/api-test-generator openApiSchemas/petstore_schema_store.json`
- `/api-test-generator openApiSchemas/petstore_schema_user.json user`
- "generate api tests from this swagger schema"
- "run the generator on openApiSchemas/my-api.json for the orders tag"

Do **not** use it for:

- Writing individual test cases by hand
- Non-JSON specs (YAML, Postman collections)
- Modifying or extending already-generated test files

---

## Workflow

### 1. Validate inputs

Parse the skill arguments: `<schema-path> [tag]`

- `schema-path` is required. If missing, stop and print:
  ```
  Usage: /api-test-generator <schema-path> [tag]
  Example: /api-test-generator openApiSchemas/petstore_schema_user.json user
  ```
- Verify the file exists using the Read tool. If it does not exist, stop with an error.
- `tag` is optional. When provided it filters generation to that single Swagger tag.

### 2. Derive naming from the schema

Read the schema JSON (already loaded in step 1) and extract `info.title`.

Derive `titleLower`:
```
titleLower = info.title
  .replace(/\bswagger\b\s*/gi, '')  // strip "swagger" word
  .replace(/\s+/g, '')              // remove spaces
  .trim()
  .toLowerCase()
```
Example: `"Swagger Petstore"` → `"petstore"`

The fixture file path is always: `fixtures/<titleLower>/index.ts`

### 3. Protect existing handcrafted fixtures

Check whether `fixtures/<titleLower>/index.ts` exists.

If it exists, read its content and check for any of these indicators of a handcrafted fixture:
- contains `getOrFetch`
- contains `auth.setup`
- contains `storageState`
- imports from `../../utils/env`

If any indicator is present:
- Save the file content in memory (a local variable)
- Print a warning to the user:
  ```
  ⚠ Existing handcrafted fixture detected at fixtures/<titleLower>/index.ts
    It will be preserved after generation.
  ```

### 4. Run the generator

Execute the generator script:

```bash
npx tsx scripts/generate-api-tests.ts <schema-path> [tag]
```

- Capture stdout and stderr.
- If exit code is non-zero, print the error output and stop.
- Print the generator's stdout so the user can see which files were written.

### 5. Restore handcrafted fixture (if saved in step 3)

If a fixture was saved in step 3, restore it by writing the saved content back to `fixtures/<titleLower>/index.ts`. This overwrites what the generator just produced.

Print:
```
✓ Handcrafted fixture restored at fixtures/<titleLower>/index.ts
```

If no fixture was saved, print:
```
✓ Generated fixture written at fixtures/<titleLower>/index.ts
```

### 6. TypeScript validation

Run:

```bash
npx tsc --noEmit 2>&1
```

- If the command exits clean (no errors), print `✓ TypeScript: no errors` and skip to step 8.
- If there are errors, proceed to step 7.

### 7. Fix TypeScript errors

For each error in the `tsc` output:

1. Identify the file path and line number from the error message.
2. Read the file.
3. Apply a targeted fix using the Edit tool. Common issues in generated files:
   - **Wrong import path** — adjust the relative path depth to match the actual file location.
   - **Missing export** — add the missing export to the schema or controller file.
   - **Type mismatch on payload cast** — change the cast to use `Partial<>` or `unknown`.
   - **Implicit `any`** — add explicit type annotation.
4. After editing all identified files, re-run `npx tsc --noEmit 2>&1`.
5. Repeat until clean or until 3 rounds have been attempted.

If still failing after 3 rounds, print the remaining errors and ask the user for guidance before stopping.

### 8. Check playwright.config.ts registration

Read `playwright.config.ts`.

The generator emits specs under `tests/<titleLower>/`. Check whether the config already has a project whose `testDir` matches `./tests/<titleLower>` or `tests/<titleLower>`.

If **found**: print `✓ playwright.config.ts: project already registered`.

If **not found**: print the following snippet and instruct the user to add it manually (do NOT edit playwright.config.ts — the project may need auth dependencies the skill cannot infer):

```
ℹ playwright.config.ts: no project entry found for tests/<titleLower>/
  Add the following to the projects array when ready:

  {
    name: '<titleLower>-tests',
    testDir: './tests/<titleLower>',
  }

  If this API requires auth setup, add a dependencies entry pointing to your
  setup project and a storageState path.
```

### 9. Report summary

Print a concise summary:

```
─────────────────────────────────────────
api-test-generator — done
─────────────────────────────────────────
Schema  : <schema-path>
Tag(s)  : <tag or "all">

Files generated:
  controllers/<TitlePrefix><TagPascal>Controller.ts
  schemas/<titleLower>-<tagLower>.schema.ts
  fixtures/<titleLower>/index.ts        [generated | preserved]
  api-manager/<TitlePrefix>ApiManager.ts
  tests/<titleLower>/<tagLower>/<tagLower>.spec.ts

TypeScript : ✓ clean  |  ✗ <N> errors remaining
Config     : registered | action needed (see above)

Next steps:
  1. npm run lint          — confirm no remaining type errors
  2. npx playwright test tests/<titleLower>/<tagLower>/<tagLower>.spec.ts
─────────────────────────────────────────
```

---

## Hard rules

- Never invent or guess a schema path — only use what the user provides.
- Never edit `playwright.config.ts` — only read it and report.
- Never delete existing files — only overwrite generated files and restore saved ones.
- Always restore a handcrafted fixture after the generator runs; never lose custom auth logic.
- Run `tsc --noEmit` after every round of edits — never declare TypeScript clean without running it.
- Do not add `// @ts-ignore` or `as any` casts as a fix — resolve the actual type issue.
- If fixing errors exceeds 3 rounds, stop and surface the remaining errors to the user.
