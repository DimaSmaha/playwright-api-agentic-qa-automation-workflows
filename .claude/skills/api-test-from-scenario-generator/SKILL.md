---
name: api-test-from-scenario-generator
description: >-
  Generate comprehensive Playwright API test specs from Markdown requirement
  files in the requirements/ folder using the project's generate-tests-from-scenarios
  script, then TypeScript-validate and auto-fix the output. Use when the user
  provides a requirements .md file or directory path and wants scenario-driven
  test specs generated. Do not use for generating from OpenAPI/Swagger schemas
  or for writing individual test cases by hand.
argument-hint: "<requirements-path> [tag]"
---

# api-test-from-scenario-generator

Generate and validate scenario-driven Playwright API test specs from Markdown requirement files.

## When this skill fits

Use for requests like:

- `/api-test-from-scenario-generator requirements/store`
- `/api-test-from-scenario-generator requirements/store/POST_store_order.md`
- "generate tests from the requirements folder"
- "run the scenario generator on requirements/store for the store tag"

Do **not** use it for:

- Generating tests from OpenAPI/Swagger JSON schemas (use `api-test-generator` instead)
- Writing individual test cases by hand
- Modifying or extending already-generated spec files

---

## Workflow

### 1. Validate inputs

Parse the skill arguments: `<requirements-path> [tag]`

- `requirements-path` is required. If missing, stop and print:
  ```
  Usage: /scenario-test-generator <requirements-path> [tag]
  Example: /scenario-test-generator requirements/store
  Example: /scenario-test-generator requirements/store/POST_store_order.md
  ```
- Verify the path exists using the Read tool (for a file) or by listing the directory (for a directory). If it does not exist, stop with an error.
- The path must point to a `.md` file or a directory inside `requirements/`. If neither, stop with an error.
- `tag` is optional. When provided it filters generation to that single tag/domain.

### 2. Derive the domain name

Derive `domain` from the requirements path:
- If a directory: `domain` = the last directory segment (e.g., `requirements/store` → `store`)
- If a single file: `domain` = the directory containing the file (e.g., `requirements/store/POST_store_order.md` → `store`)

The generated spec file path will be: `tests/<domain>/<tag>/<tag>.spec.ts` (when a tag is given) or one spec per endpoint file when generating from a full directory.

### 3. Run the generator

Execute the generator script:

```bash
npx tsx scripts/generate-tests-from-scenarios.ts <requirements-path> [tag]
```

- Capture stdout and stderr.
- If exit code is non-zero, print the error output and stop.
- Print the generator's stdout so the user can see which files were written.

### 4. TypeScript validation

Run:

```bash
npx tsc --noEmit 2>&1
```

- If the command exits clean (no errors), print `✓ TypeScript: no errors` and skip to step 6.
- If there are errors, proceed to step 5.

### 5. Fix TypeScript errors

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

### 6. Check playwright.config.ts registration

Read `playwright.config.ts`.

Check whether the config already has a project whose `testDir` matches `./tests/<domain>` or `tests/<domain>`.

If **found**: print `✓ playwright.config.ts: project already registered`.

If **not found**: print the following snippet and instruct the user to add it manually (do NOT edit playwright.config.ts — the project may need auth dependencies the skill cannot infer):

```
ℹ playwright.config.ts: no project entry found for tests/<domain>/
  Add the following to the projects array when ready:

  {
    name: '<domain>-tests',
    testDir: './tests/<domain>',
  }

  If this API requires auth setup, add a dependencies entry pointing to your
  setup project and a storageState path.
```

### 7. Report summary

Print a concise summary:

```
─────────────────────────────────────────
scenario-test-generator — done
─────────────────────────────────────────
Requirements : <requirements-path>
Tag(s)       : <tag or "all">

Files generated:
  tests/<domain>/<tag>/<tag>.spec.ts

TypeScript : ✓ clean  |  ✗ <N> errors remaining
Config     : registered | action needed (see above)

Next steps:
  1. npm run lint
  2. npx playwright test tests/<domain>/<tag>/<tag>.spec.ts
─────────────────────────────────────────
```

---

## Hard rules

- Never invent or guess a requirements path — only use what the user provides.
- Never edit `playwright.config.ts` — only read it and report.
- Never delete or overwrite controller, fixture, schema, or api-manager files — this script only generates spec files.
- Run `tsc --noEmit` after every round of edits — never declare TypeScript clean without running it.
- Do not add `// @ts-ignore` or `as any` casts as a fix — resolve the actual type issue.
- If fixing errors exceeds 3 rounds, stop and surface the remaining errors to the user.
