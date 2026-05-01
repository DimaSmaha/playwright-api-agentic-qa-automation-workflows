# Repo Regeneration Plan: Single Bearer-Token Client

## Context

This plan enables a fresh recreation of the `playwright-api-agentic-qa-automation-workflows` project scoped to **one bearer-token authenticated client only** (no ReqRes, no Petstore OAuth2). The original repo supports three clients; this plan strips it down and re-seeds it for a single bearer client. The intent is that another LLM can follow this plan step-by-step, end-to-end, to produce a fully working repository.

The generated repo will:
- Use Playwright Test + TypeScript for API testing
- Authenticate via a single bearer token (POST to auth endpoint → store token → inject as `Authorization: Bearer`)
- Include 6 Claude Code skill files (`api-test-generator`, `api-test-from-scenario-generator`, `api-test-scenario-generator`, `api-test-orchestrator-1`, `api-test-orchestrator-1-to-pr`, `api-test-orchestrator-2`) that drive AI-powered test generation
- Include two generator scripts (`generate-api-tests.ts`, `generate-tests-from-scenarios.ts`) that are invoked by the skills

---

## Prerequisites

- Node.js 18+ (`node --version`)
- npm 9+ (`npm --version`)
- Git (`git --version`)
- Claude Code CLI (`claude --version`) — required to invoke `/api-*` skills

---

## Phase 1: Repository Initialization

```bash
mkdir playwright-api-agentic-qa-automation-workflows
cd playwright-api-agentic-qa-automation-workflows
git init
npm init -y
npm install --save-dev @playwright/test@1.52.0 typescript@5.8.3 tsx@4.19.2 dotenv@16.5.0 ajv@8.17.1 ajv-formats@3.0.1 @types/node
npx playwright install
```

---

## Phase 2: Create Directory Structure

```bash
mkdir -p .claude/skills/api-test-generator
mkdir -p .claude/skills/api-test-from-scenario-generator
mkdir -p .claude/skills/api-test-scenario-generator
mkdir -p .claude/skills/api-test-orchestrator-1
mkdir -p .claude/skills/api-test-orchestrator-1-to-pr
mkdir -p .claude/skills/api-test-orchestrator-2
mkdir -p api-manager
mkdir -p controllers
mkdir -p fixtures/bearer
mkdir -p openApiSchemas
mkdir -p requirements
mkdir -p schemas
mkdir -p storage
mkdir -p tests/bearer
mkdir -p utils
mkdir -p scripts
```

---

## Phase 3: Static (Handcrafted) Files

Create each file below with the exact content shown.

### `package.json`
```json
{
  "name": "playwright-api-agentic-qa-automation-workflows",
  "version": "1.0.0",
  "scripts": {
    "test": "npx playwright test",
    "test:bearer": "npx playwright test --project=bearer-tests",
    "setup:bearer": "npx playwright test --project=bearer-setup",
    "lint": "npx tsc --noEmit",
    "generate": "npx tsx scripts/generate-api-tests.ts",
    "generate:from-scenarios": "npx tsx scripts/generate-tests-from-scenarios.ts"
  },
  "devDependencies": {
    "@playwright/test": "^1.52.0",
    "@types/node": "^20.0.0",
    "ajv": "^8.17.1",
    "ajv-formats": "^3.0.1",
    "dotenv": "^16.5.0",
    "tsx": "^4.19.2",
    "typescript": "^5.8.3"
  }
}
```

### `tsconfig.json`
```json
{
  "compilerOptions": {
    "target": "ES2022",
    "module": "CommonJS",
    "moduleResolution": "node",
    "strict": true,
    "esModuleInterop": true,
    "skipLibCheck": true,
    "outDir": "dist",
    "rootDir": ".",
    "baseUrl": ".",
    "paths": {
      "@controllers/*": ["controllers/*"],
      "@schemas/*":     ["schemas/*"],
      "@utils/*":       ["utils/*"],
      "@fixtures/*":    ["fixtures/*"],
      "@api-manager/*": ["api-manager/*"]
    }
  },
  "include": ["**/*.ts"],
  "exclude": ["node_modules", "dist"]
}
```

### `.gitignore`
```
node_modules/
dist/
.env
storage/
playwright-report/
test-results/
*.local.json
```

### `.env.example`
```
BEARER_BASE_URL=https://your-api-host.com
BEARER_USERNAME=your-test-user@example.com
BEARER_PASSWORD=your-test-password
BEARER_AUTH_ENDPOINT=/auth
```

### `.env`  ← user must fill this before running any tests
```
BEARER_BASE_URL=https://your-api-host.com
BEARER_USERNAME=your-test-user@example.com
BEARER_PASSWORD=your-test-password
BEARER_AUTH_ENDPOINT=/auth
```

| Variable | Purpose | Required |
|---|---|---|
| `BEARER_BASE_URL` | Root URL of the API under test (no trailing slash) | Yes |
| `BEARER_USERNAME` | Login email sent as `email` field in auth POST body | Yes |
| `BEARER_PASSWORD` | Password sent in auth POST body | Yes |
| `BEARER_AUTH_ENDPOINT` | Path returning `{ token }` — defaults to `/auth` | No |

### `playwright.config.ts`
```typescript
import { defineConfig } from '@playwright/test';
import * as path from 'path';
import * as dotenv from 'dotenv';
dotenv.config();

const BEARER_AUTH_STATE_PATH = path.join(__dirname, 'storage', 'bearerAuthState.json');

export default defineConfig({
  testDir: './tests',
  timeout: 30000,
  reporter: 'html',
  use: { ignoreHTTPSErrors: true },
  projects: [
    {
      name: 'bearer-setup',
      testDir: './fixtures/bearer',
      testMatch: /auth\.setup\.ts/,
    },
    {
      name: 'bearer-tests',
      testDir: './tests/bearer',
      dependencies: ['bearer-setup'],
      use: { storageState: BEARER_AUTH_STATE_PATH },
    },
  ],
});
```

### `utils/env.ts`
```typescript
import * as dotenv from 'dotenv';
import * as path from 'path';
dotenv.config({ path: path.join(__dirname, '..', '.env') });

export const REQUEST_TIMEOUT = 10000;
export const BEARER_AUTH_STATE_PATH = path.join(
  __dirname, '..', 'storage', 'bearerAuthState.json'
);

function requireEnv(key: string): string {
  const val = process.env[key];
  if (!val) throw new Error(`Missing required env var: ${key}`);
  return val;
}

function optionalEnv(key: string, fallback: string): string {
  return process.env[key] ?? fallback;
}

export function getBearerConfig() {
  return {
    baseUrl:      requireEnv('BEARER_BASE_URL'),
    username:     requireEnv('BEARER_USERNAME'),
    password:     requireEnv('BEARER_PASSWORD'),
    authEndpoint: optionalEnv('BEARER_AUTH_ENDPOINT', '/auth'),
  };
}
```

### `utils/logger.ts`
```typescript
const RESET  = '\x1b[0m';
const CYAN   = '\x1b[36m';
const GREEN  = '\x1b[32m';
const YELLOW = '\x1b[33m';
const RED    = '\x1b[31m';

function colorForStatus(status: number): string {
  if (status < 300) return GREEN;
  if (status < 500) return YELLOW;
  return RED;
}

export function logRequest(method: string, url: string, body: unknown): void {
  const bodyStr = body !== undefined
    ? '\n    body: ' + JSON.stringify(body).slice(0, 500)
    : '';
  console.log(`${CYAN}→ ${method} ${url}${bodyStr}${RESET}`);
}

export function logResponse(status: number, method: string, url: string, elapsed: number): void {
  const color = colorForStatus(status);
  console.log(`${color}← ${status} ${method} ${url} · ${elapsed}ms${RESET}`);
}
```

### `utils/assertions.ts`
```typescript
import { expect } from '@playwright/test';

export function assertResponseTime(elapsed: number, limitMs = 2000): void {
  expect.soft(elapsed, `Response time ${elapsed}ms exceeded ${limitMs}ms`).toBeLessThan(limitMs);
}
```

### `schemas/ajv.ts`
```typescript
import Ajv from 'ajv';
import addFormats from 'ajv-formats';

const ajv = new Ajv({ allErrors: true, strict: false });
addFormats(ajv);

export function validateSchema(schema: object, data: unknown): void {
  const validate = ajv.compile(schema);
  if (!validate(data)) {
    throw new Error(
      'Schema validation failed:\n' + JSON.stringify(validate.errors, null, 2)
    );
  }
}
```

### `controllers/BaseController.ts`
```typescript
import { APIRequestContext, APIResponse } from '@playwright/test';
import { logRequest, logResponse } from '../utils/logger';

export type ApiResult = { response: APIResponse; elapsed: number };

export abstract class BaseController {
  protected abstract readonly basePath: string;

  constructor(protected readonly request: APIRequestContext) {}

  protected async get(url: string, options?: object): Promise<ApiResult> {
    const start = Date.now();
    const fullUrl = this.basePath + url;
    logRequest('GET', fullUrl, undefined);
    const response = await this.request.get(fullUrl, options);
    const elapsed = Date.now() - start;
    logResponse(response.status(), 'GET', fullUrl, elapsed);
    return { response, elapsed };
  }

  protected async post(url: string, options?: object): Promise<ApiResult> {
    const start = Date.now();
    const fullUrl = this.basePath + url;
    const body = (options as Record<string, unknown> | undefined)?.['data'];
    logRequest('POST', fullUrl, body);
    const response = await this.request.post(fullUrl, options);
    const elapsed = Date.now() - start;
    logResponse(response.status(), 'POST', fullUrl, elapsed);
    return { response, elapsed };
  }

  protected async put(url: string, options?: object): Promise<ApiResult> {
    const start = Date.now();
    const fullUrl = this.basePath + url;
    const body = (options as Record<string, unknown> | undefined)?.['data'];
    logRequest('PUT', fullUrl, body);
    const response = await this.request.put(fullUrl, options);
    const elapsed = Date.now() - start;
    logResponse(response.status(), 'PUT', fullUrl, elapsed);
    return { response, elapsed };
  }

  protected async patch(url: string, options?: object): Promise<ApiResult> {
    const start = Date.now();
    const fullUrl = this.basePath + url;
    const body = (options as Record<string, unknown> | undefined)?.['data'];
    logRequest('PATCH', fullUrl, body);
    const response = await this.request.patch(fullUrl, options);
    const elapsed = Date.now() - start;
    logResponse(response.status(), 'PATCH', fullUrl, elapsed);
    return { response, elapsed };
  }

  protected async delete(url: string, options?: object): Promise<ApiResult> {
    const start = Date.now();
    const fullUrl = this.basePath + url;
    logRequest('DELETE', fullUrl, undefined);
    const response = await this.request.delete(fullUrl, options);
    const elapsed = Date.now() - start;
    logResponse(response.status(), 'DELETE', fullUrl, elapsed);
    return { response, elapsed };
  }
}
```

### `api-manager/BearerApiManager.ts`
This is the hand-crafted seed. The generator will add controller properties to it while preserving the constructor.

```typescript
import { APIRequestContext } from '@playwright/test';

export class BearerApiManager {
  private readonly _request: APIRequestContext;

  constructor(request: APIRequestContext) {
    this._request = request;
  }

  // The api-test-generator skill will inject controller getters here, e.g.:
  //   private _users?: BearerUsersController;
  //   get users(): BearerUsersController {
  //     this._users ??= new BearerUsersController(this._request);
  //     return this._users;
  //   }
}
```

### `fixtures/bearer/auth.setup.ts`
```typescript
import { test as setup } from '@playwright/test';
import { request as playwrightRequest } from '@playwright/test';
import * as fs from 'fs';
import * as path from 'path';
import { getBearerConfig, BEARER_AUTH_STATE_PATH } from '../../utils/env';

setup('authenticate bearer', async () => {
  const { baseUrl, authEndpoint, username, password } = getBearerConfig();
  const ctx = await playwrightRequest.newContext();
  const resp = await ctx.post(`${baseUrl}${authEndpoint}`, {
    data: { email: username, password },
  });
  const body = await resp.json() as Record<string, unknown>;
  if (!body['token']) {
    throw new Error(
      `[auth.setup] Bearer auth failed. Response: ${JSON.stringify(body)}`
    );
  }
  const authState = { cookies: [], origins: [], bearerToken: body['token'] };
  fs.mkdirSync(path.dirname(BEARER_AUTH_STATE_PATH), { recursive: true });
  fs.writeFileSync(BEARER_AUTH_STATE_PATH, JSON.stringify(authState, null, 2), 'utf-8');
  console.log('[auth.setup] Bearer token saved to', BEARER_AUTH_STATE_PATH);
  await ctx.dispose();
});
```

### `fixtures/bearer/index.ts`  ← HANDCRAFTED FIXTURE — must never be overwritten by generators
```typescript
import { test as base } from '@playwright/test';
import { request as playwrightRequest } from '@playwright/test';
import * as fs from 'fs';
import * as path from 'path';
import { getBearerConfig, BEARER_AUTH_STATE_PATH } from '../../utils/env';
import { BearerApiManager } from '../../api-manager/BearerApiManager';

async function getOrFetchBearerToken(): Promise<string> {
  if (fs.existsSync(BEARER_AUTH_STATE_PATH)) {
    const state = JSON.parse(fs.readFileSync(BEARER_AUTH_STATE_PATH, 'utf-8')) as Record<string, unknown>;
    if (state['bearerToken']) return state['bearerToken'] as string;
  }
  const { baseUrl, authEndpoint, username, password } = getBearerConfig();
  const ctx = await playwrightRequest.newContext();
  const resp = await ctx.post(`${baseUrl}${authEndpoint}`, {
    data: { email: username, password },
  });
  const body = await resp.json() as Record<string, unknown>;
  if (!body['token']) throw new Error('[fixture] Bearer auth failed');
  const authState = { cookies: [], origins: [], bearerToken: body['token'] };
  fs.mkdirSync(path.dirname(BEARER_AUTH_STATE_PATH), { recursive: true });
  fs.writeFileSync(BEARER_AUTH_STATE_PATH, JSON.stringify(authState, null, 2), 'utf-8');
  await ctx.dispose();
  return body['token'] as string;
}

type BearerFixtures = {
  bearerToken: string;
  bearerApiManager: BearerApiManager;
};

export const test = base.extend<BearerFixtures>({
  bearerToken: async ({}, use) => {
    const token = await getOrFetchBearerToken();
    await use(token);
  },
  bearerApiManager: async ({ bearerToken }, use) => {
    const { baseUrl } = getBearerConfig();
    const requestContext = await playwrightRequest.newContext({
      baseURL: baseUrl,
      extraHTTPHeaders: { Authorization: `Bearer ${bearerToken}` },
    });
    const manager = new BearerApiManager(requestContext);
    await use(manager);
    await requestContext.dispose();
  },
});

export { expect } from '@playwright/test';
```

**FIXTURE PROTECTION RULE** (enforced by every generator skill):  
Before writing to `fixtures/bearer/index.ts`, check if the file contains any of:
- `getOrFetchBearerToken`
- `auth.setup`
- `storageState`
- `../../utils/env`

If any indicator is present → **save the existing content, run generation, then restore it**. Never lose this custom auth logic.

### `.claude/settings.local.json`
```json
{
  "permissions": {
    "allow": [
      "Bash(npx tsx *)",
      "Bash(npx tsc *)",
      "Bash(npm run *)",
      "Bash(npx playwright *)",
      "Bash(git *)",
      "Bash(mkdir *)",
      "Bash(ls *)"
    ],
    "deny": []
  }
}
```

### `CLAUDE.md`
```markdown
# playwright-api-agentic-qa-automation-workflows

Playwright API test automation with AI-driven generation. Single bearer-token client.

## Tech Stack
- Playwright Test 1.52.0, TypeScript 5.8.3 (strict), AJV 8.17.1, tsx 4.19.2, dotenv 16.5.0

## Path Aliases
- `@controllers/*` → `controllers/*`
- `@schemas/*` → `schemas/*`
- `@utils/*` → `utils/*`
- `@fixtures/*` → `fixtures/*`
- `@api-manager/*` → `api-manager/*`

## Bearer Auth
- Auth: POST `BEARER_AUTH_ENDPOINT` with `{ email, password }` → returns `{ token }`
- Header: `Authorization: Bearer {token}`
- Token cache: `storage/bearerAuthState.json` (gitignored)
- Fixture protection: never overwrite `fixtures/bearer/index.ts` if it contains `getOrFetchBearerToken`

## Key Directories
- `openApiSchemas/` — place OpenAPI 2.x/3.x JSON files here before running generators
- `requirements/` — scenario .md files generated by `/api-test-scenario-generator`
- `tests/bearer/` — generated test specs
- `storage/` — token cache (gitignored, created at runtime)

## Available Skills
- `/api-test-generator <schema-path> [tag]`
- `/api-test-scenario-generator METHOD /endpoint [--openapiSpec path]`
- `/api-test-from-scenario-generator <requirements-path> [tag]`
- `/api-test-orchestrator-1 <schema-path> [tag]` — 4-phase pipeline (one unified spec)
- `/api-test-orchestrator-1-to-pr <schema-path> [tag]` — pipeline + GitHub PR
- `/api-test-orchestrator-2 <schema-path> [tag]` — 4-phase pipeline (two spec files)

## Running Tests
- Auth only: `npx playwright test --project=bearer-setup`
- All tests: `npx playwright test --project=bearer-tests`
- Type check: `npm run lint`
```

---

## Phase 4: Generator Scripts

Create these two scripts verbatim. They are invoked by the skills via `npx tsx`.

### `scripts/generate-api-tests.ts`
```typescript
import * as fs from 'fs';
import * as path from 'path';

// ─── A. Interfaces ────────────────────────────────────────────────────────────

interface SwaggerDoc {
  info: { title: string };
  host: string;
  basePath: string;
  schemes?: string[];
  paths: Record<string, Record<string, SwaggerOperation>>;
  definitions?: Record<string, SwaggerSchema>;
  securityDefinitions?: Record<string, SwaggerSecurityDef>;
}

interface SwaggerOperation {
  tags?: string[];
  operationId?: string;
  summary?: string;
  parameters?: SwaggerParameter[];
  responses: Record<string, SwaggerResponse>;
  security?: Record<string, string[]>[];
}

interface SwaggerParameter {
  name: string;
  in: 'path' | 'query' | 'body' | 'header' | 'formData';
  required?: boolean;
  type?: string;
  format?: string;
  minimum?: number;
  maximum?: number;
  schema?: SwaggerSchema;
  description?: string;
}

interface SwaggerResponse {
  description: string;
  schema?: SwaggerSchema;
}

interface SwaggerSchema {
  $ref?: string;
  type?: string;
  format?: string;
  properties?: Record<string, SwaggerSchema>;
  items?: SwaggerSchema;
  required?: string[];
  enum?: unknown[];
  additionalProperties?: SwaggerSchema | boolean;
  minimum?: number;
  maximum?: number;
  xml?: unknown;
  example?: unknown;
}

interface SwaggerSecurityDef {
  type: string;
  name?: string;
  in?: string;
  flow?: string;
  authorizationUrl?: string;
}

interface ParsedParam {
  name: string;
  required: boolean;
  tsType: string;
  schema?: object;
  minimum?: number;
}

interface ParsedResponse {
  statusCode: number;
  schema: object | null;
  refName: string | null;
  isSuccess: boolean;
}

interface ParsedOperation {
  httpMethod: 'get' | 'post' | 'put' | 'patch' | 'delete';
  path: string;
  operationId: string;
  tag: string;
  summary: string;
  pathParams: ParsedParam[];
  queryParams: ParsedParam[];
  bodyParam: ParsedParam | null;
  responses: ParsedResponse[];
}

interface ParsedApi {
  title: string;
  basePath: string;
  host: string;
  schemes: string[];
  operations: ParsedOperation[];
  definitions: Record<string, object>;
  securityDefinitions: Record<string, SwaggerSecurityDef>;
}

interface NamingConventions {
  titlePrefix: string;
  tagPascal: string;
  controllerClass: string;
  controllerFile: string;
  schemaFile: string;
  fixtureDir: string;
  fixtureFile: string;
  apiManagerClass: string;
  apiManagerFile: string;
  specFile: string;
  breadcrumb: string;
  fixtureContextName: string;
  fixtureManagerName: string;
  fixtureControllerName: string;
  fixtureTypeName: string;
  specDepth: number;
}

// ─── B. Swagger Parser ────────────────────────────────────────────────────────

function swaggerTypeToDts(type?: string, _format?: string): string {
  switch (type) {
    case 'integer':
    case 'number':
      return 'number';
    case 'boolean':
      return 'boolean';
    case 'array':
      return 'unknown[]';
    case 'object':
      return 'Record<string, unknown>';
    default:
      return 'string';
  }
}

function parseSwagger(doc: SwaggerDoc, filterTag?: string): ParsedApi {
  const operations: ParsedOperation[] = [];

  for (const [pathStr, pathItem] of Object.entries(doc.paths)) {
    const methods = ['get', 'post', 'put', 'patch', 'delete'] as const;
    for (const method of methods) {
      const op = pathItem[method] as SwaggerOperation | undefined;
      if (!op) continue;

      const tag = (op.tags?.[0] ?? 'default').toLowerCase();
      if (filterTag && tag !== filterTag.toLowerCase()) continue;

      const pathParams: ParsedParam[] = [];
      const queryParams: ParsedParam[] = [];
      let bodyParam: ParsedParam | null = null;

      for (const param of op.parameters ?? []) {
        const parsed: ParsedParam = {
          name: param.name,
          required: param.required ?? false,
          tsType: swaggerTypeToDts(param.type, param.format),
          minimum: param.minimum,
        };

        if (param.in === 'path') pathParams.push(parsed);
        else if (param.in === 'query') queryParams.push(parsed);
        else if (param.in === 'body') {
          bodyParam = { ...parsed, schema: param.schema as object | undefined };
        }
      }

      const responses: ParsedResponse[] = [];
      for (const [statusStr, resp] of Object.entries(op.responses)) {
        const statusCode = parseInt(statusStr, 10);
        if (isNaN(statusCode)) continue;
        const refName = resp.schema?.$ref
          ? resp.schema.$ref.replace('#/definitions/', '')
          : null;
        responses.push({
          statusCode,
          schema: resp.schema ? (resp.schema as object) : null,
          refName,
          isSuccess: statusCode >= 200 && statusCode < 300,
        });
      }

      const operationId =
        op.operationId ??
        `${method}${pathStr.replace(/[^a-zA-Z0-9]/g, '_')}`;

      operations.push({
        httpMethod: method,
        path: pathStr,
        operationId,
        tag,
        summary: op.summary ?? '',
        pathParams,
        queryParams,
        bodyParam,
        responses,
      });
    }
  }

  const definitions: Record<string, object> = {};
  for (const [name, schema] of Object.entries(doc.definitions ?? {})) {
    definitions[name] = resolveSchema(schema as SwaggerSchema, doc.definitions ?? {}, new Set());
  }

  return {
    title: doc.info.title,
    basePath: doc.basePath ?? '',
    host: doc.host,
    schemes: doc.schemes ?? ['https'],
    operations,
    definitions,
    securityDefinitions: doc.securityDefinitions ?? {},
  };
}

// ─── C. $ref Resolver ────────────────────────────────────────────────────────

function resolveSchema(
  schema: SwaggerSchema,
  defs: Record<string, SwaggerSchema>,
  visiting: Set<string>
): object {
  if (schema.$ref) {
    const name = schema.$ref.replace('#/definitions/', '');
    if (visiting.has(name)) return { type: 'object' };
    const def = defs[name];
    if (!def) return { type: 'object' };
    return resolveSchema(def, defs, new Set([...visiting, name]));
  }

  const result: Record<string, unknown> = {};

  if (schema.type) result['type'] = schema.type;
  if (schema.enum) result['enum'] = schema.enum;
  if (schema.required) result['required'] = schema.required;
  if (schema.minimum !== undefined) result['minimum'] = schema.minimum;
  if (schema.maximum !== undefined) result['maximum'] = schema.maximum;

  if (schema.format && !['int32', 'int64'].includes(schema.format)) {
    result['format'] = schema.format;
  }

  if (schema.properties) {
    const props: Record<string, object> = {};
    for (const [k, v] of Object.entries(schema.properties)) {
      props[k] = resolveSchema(v, defs, visiting);
    }
    result['properties'] = props;
  }

  if (schema.items) {
    result['items'] = resolveSchema(schema.items, defs, visiting);
  }

  if (schema.additionalProperties !== undefined && schema.additionalProperties !== false) {
    if (typeof schema.additionalProperties === 'object') {
      result['additionalProperties'] = resolveSchema(schema.additionalProperties, defs, visiting);
    } else {
      result['additionalProperties'] = schema.additionalProperties;
    }
  }

  return result;
}

// ─── Naming helpers ───────────────────────────────────────────────────────────

function toPascal(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

function toCamel(s: string): string {
  return s.charAt(0).toLowerCase() + s.slice(1);
}

function deriveNaming(tag: string, apiTitle: string, root: string, breadcrumb: string): NamingConventions {
  const titlePrefix = apiTitle
    .replace(/\bswagger\b\s*/gi, '')
    .replace(/\s+/g, '')
    .trim() || 'Api';

  const tagPascal = toPascal(tag);
  const tagLower = tag.toLowerCase();
  const titleLower = titlePrefix.toLowerCase();

  const controllerClass = `${titlePrefix}${tagPascal}Controller`;
  const apiManagerClass = `${titlePrefix}ApiManager`;

  const breadcrumbLower = breadcrumb.toLowerCase();
  const specFile = `tests/${titleLower}/${tagLower}/${breadcrumbLower}.spec.ts`;
  const specDepth = specFile.split('/').length - 1;

  return {
    titlePrefix,
    tagPascal,
    controllerClass,
    controllerFile: `controllers/${controllerClass}.ts`,
    schemaFile: `schemas/${titleLower}-${tagLower}.schema.ts`,
    fixtureDir: `fixtures/${titleLower}`,
    fixtureFile: `fixtures/${titleLower}/index.ts`,
    apiManagerClass,
    apiManagerFile: `api-manager/${apiManagerClass}.ts`,
    specFile,
    breadcrumb: breadcrumbLower,
    fixtureContextName: `${titleLower}Context`,
    fixtureManagerName: `${titleLower}ApiManager`,
    fixtureControllerName: `${titleLower}${tagPascal}Controller`,
    fixtureTypeName: `${titlePrefix}Fixtures`,
    specDepth,
  };
}

function getBreadcrumb(opPath: string, tag: string): string {
  const segments = opPath.split('/').filter(Boolean);
  const afterTag = segments[0]?.toLowerCase() === tag.toLowerCase()
    ? segments.slice(1) : segments;
  const nonParam = afterTag.find(s => !s.startsWith('{'));
  return nonParam ?? tag.toLowerCase();
}

function groupOpsByBreadcrumb(ops: ParsedOperation[], tag: string): Map<string, ParsedOperation[]> {
  const groups = new Map<string, ParsedOperation[]>();
  for (const op of ops) {
    const key = getBreadcrumb(op.path, tag).toLowerCase();
    const existing = groups.get(key) ?? [];
    existing.push(op);
    groups.set(key, existing);
  }
  return groups;
}

function commonPathPrefix(paths: string[]): string {
  const segments = paths.map(p => p.split('/').filter(Boolean));
  let common: string[] = segments[0] ?? [];
  for (const segs of segments.slice(1)) {
    const limit = Math.min(common.length, segs.length);
    let i = 0;
    while (i < limit && common[i] === segs[i] && !segs[i].startsWith('{')) i++;
    common = common.slice(0, i);
  }
  return common.length ? '/' + common.join('/') : '';
}

function subPath(fullPath: string, prefix: string): string {
  const remainder = fullPath.slice(prefix.length);
  return remainder.replace(/\{(\w+)\}/g, '${$1}');
}

function operationToMethodName(op: ParsedOperation): string {
  return toCamel(op.operationId);
}

function schemaVarName(refName: string): string {
  return toCamel(refName) + 'Schema';
}

function inlineSchemaVarName(operationId: string): string {
  return toCamel(operationId) + 'ResponseSchema';
}

// ─── D1. Controller Generator ─────────────────────────────────────────────────

function generateController(api: ParsedApi, ops: ParsedOperation[], names: NamingConventions): string {
  const prefix = commonPathPrefix(ops.map(o => o.path));
  const controllerBasePath = api.basePath + prefix;

  const payloadInterfaces: string[] = [];
  const methods: string[] = [];

  for (const op of ops) {
    const methodName = operationToMethodName(op);
    const pathArgs = op.pathParams.map(p => `${p.name}: ${p.tsType}`);

    if (op.bodyParam) {
      const payloadName = toPascal(op.operationId) + 'Payload';
      const bodySchema = op.bodyParam.schema as SwaggerSchema | undefined;
      const resolved = bodySchema
        ? resolveSchema(bodySchema, api.definitions as Record<string, SwaggerSchema>, new Set())
        : { type: 'object', properties: {} };

      const props = (resolved as Record<string, unknown>)['properties'] as
        | Record<string, Record<string, unknown>>
        | undefined;

      const lines: string[] = [];
      if (props) {
        for (const [pName, pSchema] of Object.entries(props)) {
          const pType = buildTsTypeFromSchema(pSchema);
          lines.push(`  ${pName}?: ${pType};`);
        }
      }

      payloadInterfaces.push(
        `export interface ${payloadName} {\n${lines.join('\n')}\n}`
      );

      const allArgs = [...pathArgs, `payload: ${payloadName}`];
      const sub = subPath(op.path, prefix);
      const subLiteral = sub.includes('${') ? `\`${sub}\`` : `'${sub}'`;

      methods.push(
        `  async ${methodName}(${allArgs.join(', ')}): Promise<ApiResult> {\n` +
        `    return this.${op.httpMethod}(${subLiteral}, { data: payload });\n` +
        `  }`
      );
    } else if (op.queryParams.length > 0) {
      const paramType = op.queryParams
        .map(p => `${p.name}?: ${p.tsType}`)
        .join('; ');
      const allArgs = [...pathArgs, `params?: { ${paramType} }`];
      const sub = subPath(op.path, prefix);
      const subLiteral = sub.includes('${') ? `\`${sub}\`` : `'${sub}'`;

      methods.push(
        `  async ${methodName}(${allArgs.join(', ')}): Promise<ApiResult> {\n` +
        `    return this.${op.httpMethod}(${subLiteral}, { params });\n` +
        `  }`
      );
    } else {
      const sub = subPath(op.path, prefix);
      const subLiteral = sub.includes('${') ? `\`${sub}\`` : `'${sub}'`;

      methods.push(
        `  async ${methodName}(${pathArgs.join(', ')}): Promise<ApiResult> {\n` +
        `    return this.${op.httpMethod}(${subLiteral});\n` +
        `  }`
      );
    }
  }

  const parts: string[] = [];
  parts.push(`import { BaseController, ApiResult } from './BaseController';\n`);
  if (payloadInterfaces.length) {
    parts.push(payloadInterfaces.join('\n\n') + '\n');
  }
  parts.push(
    `export class ${names.controllerClass} extends BaseController {\n` +
    `  protected readonly basePath = '${controllerBasePath}';\n\n` +
    methods.join('\n\n') +
    `\n}`
  );

  return parts.join('\n');
}

function buildTsTypeFromSchema(schema: Record<string, unknown>): string {
  if (schema['enum']) {
    const vals = (schema['enum'] as unknown[]).map(v => `'${v}'`);
    return vals.join(' | ');
  }
  const t = schema['type'] as string | undefined;
  switch (t) {
    case 'integer':
    case 'number':
      return 'number';
    case 'boolean':
      return 'boolean';
    case 'array':
      return 'unknown[]';
    case 'object':
      return 'Record<string, unknown>';
    default:
      return 'string';
  }
}

// ─── D2. Schema File Generator ────────────────────────────────────────────────

function generateSchemaFile(api: ParsedApi, ops: ParsedOperation[]): string {
  const emitted = new Set<string>();
  const exports: string[] = [];

  exports.push(`// Auto-generated from OpenAPI schema\n`);

  for (const op of ops) {
    for (const resp of op.responses) {
      if (!resp.schema) continue;

      if (resp.refName) {
        const varName = schemaVarName(resp.refName);
        if (emitted.has(varName)) continue;
        emitted.add(varName);

        const resolved = api.definitions[resp.refName] ?? resolveSchema(
          resp.schema as SwaggerSchema,
          api.definitions as Record<string, SwaggerSchema>,
          new Set()
        );
        exports.push(
          `export const ${varName} = ${JSON.stringify(resolved, null, 2)};\n`
        );
      } else {
        const varName = inlineSchemaVarName(op.operationId);
        if (emitted.has(varName)) continue;
        emitted.add(varName);

        const resolved = resolveSchema(
          resp.schema as SwaggerSchema,
          api.definitions as Record<string, SwaggerSchema>,
          new Set()
        );
        exports.push(
          `export const ${varName} = ${JSON.stringify(resolved, null, 2)};\n`
        );
      }
    }
  }

  return exports.join('\n');
}

// ─── D3. Fixture Generator ────────────────────────────────────────────────────

function generateFixture(api: ParsedApi, ops: ParsedOperation[], names: NamingConventions): string {
  const hasApiKey = Object.values(api.securityDefinitions).some(
    s => s.type === 'apiKey' && s.in === 'header'
  );
  const hasOAuth = Object.values(api.securityDefinitions).some(
    s => s.type === 'oauth2'
  );

  const baseUrlValue = `${api.schemes[0]}://${api.host}`;
  const apiKeyEnvVar = `${names.titlePrefix.toUpperCase()}_API_KEY`;

  const authHeaders = hasApiKey
    ? `'api_key': process.env['${apiKeyEnvVar}'] ?? '',\n        `
    : '';

  const oauthComment = hasOAuth
    ? `  // TODO: inject OAuth Bearer token — read from auth state or call token endpoint\n` +
      `  //   Authorization: \`Bearer \${token}\`,\n`
    : '';

  return (
    `import { test as base, APIRequestContext, request as playwrightRequest } from '@playwright/test';\n` +
    `import { ${names.apiManagerClass} } from '../../api-manager/${names.apiManagerClass}';\n` +
    `import { ${names.controllerClass} } from '../../controllers/${names.controllerClass}';\n` +
    `\n` +
    `type ${names.fixtureTypeName} = {\n` +
    `  ${names.fixtureContextName}: APIRequestContext;\n` +
    `  ${names.fixtureManagerName}: ${names.apiManagerClass};\n` +
    `  ${names.fixtureControllerName}: ${names.controllerClass};\n` +
    `};\n` +
    `\n` +
    `export const test = base.extend<${names.fixtureTypeName}>({\n` +
    `  ${names.fixtureContextName}: async ({}, use) => {\n` +
    oauthComment +
    `    const context = await playwrightRequest.newContext({\n` +
    `      baseURL: '${baseUrlValue}',\n` +
    `      extraHTTPHeaders: {\n` +
    `        ${authHeaders}Accept: 'application/json',\n` +
    `        'Content-Type': 'application/json',\n` +
    `      },\n` +
    `    });\n` +
    `    await use(context);\n` +
    `    await context.dispose();\n` +
    `  },\n` +
    `\n` +
    `  ${names.fixtureManagerName}: async ({ ${names.fixtureContextName} }, use) => {\n` +
    `    await use(new ${names.apiManagerClass}(${names.fixtureContextName}));\n` +
    `  },\n` +
    `\n` +
    `  ${names.fixtureControllerName}: async ({ ${names.fixtureManagerName} }, use) => {\n` +
    `    await use(${names.fixtureManagerName}.${names.tagPascal.toLowerCase()});\n` +
    `  },\n` +
    `});\n` +
    `\n` +
    `export { expect } from '@playwright/test';\n`
  );
}

// ─── D4. API Manager Generator ────────────────────────────────────────────────

function generateApiManager(
  names: NamingConventions,
  existingContent?: string
): string {
  const newGetter =
    `  private _${names.tagPascal.toLowerCase()}?: ${names.controllerClass};\n\n` +
    `  get ${names.tagPascal.toLowerCase()}(): ${names.controllerClass} {\n` +
    `    this._${names.tagPascal.toLowerCase()} ??= new ${names.controllerClass}(this._request);\n` +
    `    return this._${names.tagPascal.toLowerCase()};\n` +
    `  }`;

  if (existingContent) {
    if (existingContent.includes(`get ${names.tagPascal.toLowerCase()}()`)) {
      return existingContent;
    }
    const insertBefore = existingContent.lastIndexOf('}');
    const withGetter =
      existingContent.slice(0, insertBefore) +
      `\n${newGetter}\n` +
      existingContent.slice(insertBefore);

    if (!existingContent.includes(names.controllerClass)) {
      const importLine = `import { ${names.controllerClass} } from '../controllers/${names.controllerClass}';\n`;
      return importLine + withGetter;
    }
    return withGetter;
  }

  return (
    `import { APIRequestContext } from '@playwright/test';\n` +
    `import { ${names.controllerClass} } from '../controllers/${names.controllerClass}';\n` +
    `\n` +
    `export class ${names.apiManagerClass} {\n` +
    `  private readonly _request: APIRequestContext;\n` +
    `${newGetter}\n` +
    `\n` +
    `  constructor(request: APIRequestContext) {\n` +
    `    this._request = request;\n` +
    `  }\n` +
    `}\n`
  );
}

// ─── D5. Spec File Generator ──────────────────────────────────────────────────

function generateSpecFile(api: ParsedApi, ops: ParsedOperation[], names: NamingConventions): string {
  const prefix = commonPathPrefix(ops.map(o => o.path));
  const rel = '../'.repeat(names.specDepth);

  const schemaImports = new Set<string>();
  const describeBodies: string[] = [];

  for (const op of ops) {
    const methodName = operationToMethodName(op);
    const tests: string[] = [];

    const successResps = op.responses.filter(r => r.isSuccess);
    const errorResps = op.responses.filter(r => !r.isSuccess);

    for (const resp of successResps) {
      const statusCode = resp.statusCode;
      const args = [
        ...op.pathParams.map(p => sampleValueForParam(p, 'valid')),
        ...(op.bodyParam ? [samplePayloadCall(op, api)] : []),
        ...(op.queryParams.length > 0 ? ['{ page: 1 }'] : []),
      ];

      let schemaVar: string | null = null;
      if (resp.schema) {
        schemaVar = resp.refName
          ? schemaVarName(resp.refName)
          : inlineSchemaVarName(op.operationId);
        schemaImports.add(schemaVar);
      }

      const bodyLines: string[] = [];
      bodyLines.push(`      const { response, elapsed } = await ${names.fixtureControllerName}.${methodName}(${args.join(', ')});`);
      bodyLines.push('');
      bodyLines.push('      assertResponseTime(elapsed);');
      bodyLines.push(`      expect(response.status()).toBe(${statusCode});`);

      if (statusCode !== 204) {
        bodyLines.push(`      expect(response.headers()['content-type']).toContain('application/json');`);
      }

      if (schemaVar) {
        bodyLines.push('');
        bodyLines.push('      const body = await response.json();');
        bodyLines.push(`      validateSchema(${schemaVar}, body);`);
      } else if (statusCode === 204) {
        bodyLines.push('');
        bodyLines.push('      const body = await response.text();');
        bodyLines.push(`      expect(body).toBe('');`);
      }

      tests.push(
        `    test('returns ${statusCode} for valid request', async ({ ${names.fixtureControllerName} }) => {\n` +
        bodyLines.join('\n') + '\n' +
        `    });`
      );
    }

    for (const resp of errorResps) {
      const statusCode = resp.statusCode;
      const args = [
        ...op.pathParams.map(p => sampleValueForParam(p, statusCode === 404 ? 'notfound' : 'invalid')),
        ...(op.bodyParam ? [`{} as Parameters<typeof ${names.fixtureControllerName}.${methodName}>[${op.pathParams.length}]`] : []),
      ];

      const errorLabel = statusCode === 404 ? 'non-existent resource' : 'invalid request';
      tests.push(
        `    test('returns ${statusCode} for ${errorLabel}', async ({ ${names.fixtureControllerName} }) => {\n` +
        `      const { response, elapsed } = await ${names.fixtureControllerName}.${methodName}(${args.join(', ')});\n` +
        `\n` +
        `      assertResponseTime(elapsed);\n` +
        `      expect(response.status()).toBe(${statusCode});\n` +
        `    });`
      );
    }

    const label = `${op.httpMethod.toUpperCase()} ${api.basePath}${op.path}`;
    describeBodies.push(
      `  test.describe('${label}', () => {\n` +
      tests.join('\n\n') + '\n' +
      `  });`
    );
  }

  const schemaImportList = [...schemaImports].sort().join(', ');
  const schemaImportLine = schemaImportList
    ? `import { ${schemaImportList} } from '${rel}schemas/${names.titlePrefix.toLowerCase()}-${names.tagPascal.toLowerCase()}.schema';\n`
    : '';

  const breadcrumbPascal = toPascal(names.breadcrumb);
  return (
    `import { test, expect } from '${rel}fixtures/${names.titlePrefix.toLowerCase()}';\n` +
    `import { validateSchema } from '${rel}schemas/ajv';\n` +
    `import { assertResponseTime } from '${rel}utils/assertions';\n` +
    schemaImportLine +
    `\n` +
    `test.describe('${names.titlePrefix} ${names.tagPascal} ${breadcrumbPascal} API', () => {\n` +
    describeBodies.join('\n\n') + '\n' +
    `});\n`
  );
}

function sampleValueForParam(param: ParsedParam, mode: 'valid' | 'invalid' | 'notfound'): string {
  if (mode === 'notfound') return '999999';
  if (mode === 'invalid') {
    if (param.tsType === 'number') {
      return param.minimum !== undefined && param.minimum >= 1 ? '0' : '-1';
    }
    return "''";
  }
  if (param.tsType === 'number') return '1';
  return "'test'";
}

function samplePayloadCall(op: ParsedOperation, api: ParsedApi): string {
  if (!op.bodyParam?.schema) return '{}';
  const resolved = resolveSchema(
    op.bodyParam.schema as SwaggerSchema,
    api.definitions as Record<string, SwaggerSchema>,
    new Set()
  ) as Record<string, unknown>;

  const props = resolved['properties'] as Record<string, Record<string, unknown>> | undefined;
  if (!props) return '{}';

  const entries: string[] = [];
  const required = (resolved['required'] as string[] | undefined) ?? Object.keys(props).slice(0, 2);
  for (const key of required) {
    const prop = props[key];
    if (!prop) continue;
    if (prop['enum']) {
      entries.push(`${key}: '${(prop['enum'] as unknown[])[0]}'`);
    } else {
      switch (prop['type']) {
        case 'integer':
        case 'number':
          entries.push(`${key}: 1`);
          break;
        case 'boolean':
          entries.push(`${key}: false`);
          break;
        default:
          entries.push(`${key}: 'test'`);
      }
    }
  }
  return `{ ${entries.join(', ')} }`;
}

// ─── E. File Writer ───────────────────────────────────────────────────────────

function writeOutput(filePath: string, content: string, dryRun: boolean): void {
  if (dryRun) {
    console.log(`\n${'='.repeat(60)}`);
    console.log(`[dry-run] Would write: ${filePath}`);
    console.log('='.repeat(60));
    console.log(content);
    return;
  }
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, content, 'utf-8');
  console.log(`[generate] Written: ${filePath}`);
}

// ─── F. CLI Entry Point ───────────────────────────────────────────────────────

async function main(): Promise<void> {
  const args = process.argv.slice(2);
  const schemaFile = args.find(a => !a.startsWith('-'));
  const filterTag = args.filter(a => !a.startsWith('-'))[1];
  const dryRun = args.includes('--dry-run');

  if (!schemaFile) {
    console.error('Usage: tsx scripts/generate-api-tests.ts <schema.json> [tag] [--dry-run]');
    process.exit(1);
  }

  const root = process.cwd();
  const schemaPath = path.resolve(root, schemaFile);
  const raw = JSON.parse(fs.readFileSync(schemaPath, 'utf-8')) as SwaggerDoc;
  const api = parseSwagger(raw, filterTag);

  const tags = [...new Set(api.operations.map(o => o.tag))];

  if (tags.length === 0) {
    console.error(`No operations found${filterTag ? ` for tag "${filterTag}"` : ''}.`);
    process.exit(1);
  }

  for (const tag of tags) {
    const ops = api.operations.filter(o => o.tag === tag);
    const namesForTag = deriveNaming(tag, api.title, root, tag);

    console.log(`\n[generate] Generating files for tag: ${tag}`);

    const controllerContent = generateController(api, ops, namesForTag);
    writeOutput(path.join(root, namesForTag.controllerFile), controllerContent, dryRun);

    const schemaContent = generateSchemaFile(api, ops);
    writeOutput(path.join(root, namesForTag.schemaFile), schemaContent, dryRun);

    const fixtureContent = generateFixture(api, ops, namesForTag);
    writeOutput(path.join(root, namesForTag.fixtureFile), fixtureContent, dryRun);

    const managerPath = path.join(root, namesForTag.apiManagerFile);
    const existingManager = fs.existsSync(managerPath)
      ? fs.readFileSync(managerPath, 'utf-8')
      : undefined;
    const managerContent = generateApiManager(namesForTag, existingManager);
    writeOutput(managerPath, managerContent, dryRun);

    for (const [breadcrumb, bcOps] of groupOpsByBreadcrumb(ops, tag)) {
      const namesForSpec = deriveNaming(tag, api.title, root, breadcrumb);
      console.log(`[generate]   Spec: ${namesForSpec.specFile} (${bcOps.length} op(s))`);
      const specContent = generateSpecFile(api, bcOps, namesForSpec);
      writeOutput(path.join(root, namesForSpec.specFile), specContent, dryRun);
    }
  }

  console.log('\n[generate] Done.');
}

main().catch(err => {
  console.error(err);
  process.exit(1);
});
```

### `scripts/generate-tests-from-scenarios.ts`
```typescript
import * as fs from 'fs';
import * as path from 'path';

// ─── A. Interfaces ────────────────────────────────────────────────────────────

interface ScenarioRow {
  num: number;
  scenario: string;
  testType: string;
  description: string;
  expectedResult: string;
  httpStatus: string;
  priority: 'H' | 'M' | 'L';
  testLevel: string;
}

interface ParsedEndpoint {
  method: string;
  path: string;
  tag: string;
  pathParams: string[];
}

interface ControllerParam {
  name: string;
  type: 'number' | 'payload' | 'string';
}

interface ControllerMethod {
  name: string;
  params: ControllerParam[];
}

interface ControllerInfo {
  className: string;
  basePath: string;
  methods: ControllerMethod[];
}

interface NamingInfo {
  titlePrefix: string;
  titleLower: string;
  tagLower: string;
  tagPascal: string;
  fixtureImportPath: string;
  controllerFixtureName: string;
  schemaFilePath: string;
  schemaImportPath: string;
  specFile: string;
  breadcrumb: string;
  rel: string;
}

interface EndpointBlock {
  endpoint: ParsedEndpoint;
  controller: ControllerInfo;
  controllerMethod: ControllerMethod | null;
  schemaVar: string | null;
  scenarios: ScenarioRow[];
  fullPath: string;
}

// ─── B. Markdown Parser ───────────────────────────────────────────────────────

function parseFilename(filename: string): ParsedEndpoint {
  const base = path.basename(filename, '.md');
  const firstUnderscore = base.indexOf('_');
  const method = base.slice(0, firstUnderscore).toUpperCase();
  const rest = base.slice(firstUnderscore + 1);
  const segments = rest.split('_');
  const tag = segments[0];

  const pathSegments = segments.map(seg =>
    /[A-Z]/.test(seg) ? `{${seg}}` : seg
  );

  return {
    method,
    path: '/' + pathSegments.join('/'),
    tag,
    pathParams: pathSegments.filter(s => s.startsWith('{')).map(s => s.slice(1, -1)),
  };
}

function parseMarkdownTable(content: string): ScenarioRow[] {
  const lines = content.split('\n');

  let headerIdx = -1;
  for (let i = 0; i < lines.length; i++) {
    if (/\|\s*#\s*\|/i.test(lines[i]) && /scenario/i.test(lines[i])) {
      headerIdx = i;
      break;
    }
  }
  if (headerIdx < 0) return [];

  const headerCells = lines[headerIdx].split('|').map(c => c.trim().toLowerCase());

  const idx = {
    num:           headerCells.findIndex(c => c === '#'),
    scenario:      headerCells.findIndex(c => c === 'scenario'),
    testType:      headerCells.findIndex(c => c.includes('test type') || c === 'type'),
    description:   headerCells.findIndex(c => c === 'description'),
    expectedResult:headerCells.findIndex(c => c.includes('expected')),
    httpStatus:    headerCells.findIndex(c => c.includes('status')),
    priority:      headerCells.findIndex(c => c === 'priority'),
    testLevel:     headerCells.findIndex(c => c.includes('level') || c.includes('recommended')),
  };

  const rows: ScenarioRow[] = [];
  for (let i = headerIdx + 2; i < lines.length; i++) {
    const line = lines[i].trim();
    if (!line.startsWith('|')) break;
    if (/^\|[\s|-]+\|$/.test(line)) continue;

    const cells = line.split('|').map(c => c.trim());
    const get = (col: number) => (col >= 0 ? cells[col] ?? '' : '');

    const num = parseInt(get(idx.num), 10);
    if (isNaN(num)) continue;

    const rawPri = get(idx.priority).toUpperCase();
    const priority = (['H', 'M', 'L'].find(p => rawPri.includes(p)) ?? 'M') as 'H' | 'M' | 'L';

    rows.push({
      num,
      scenario:      get(idx.scenario),
      testType:      get(idx.testType),
      description:   get(idx.description),
      expectedResult:get(idx.expectedResult),
      httpStatus:    get(idx.httpStatus),
      priority,
      testLevel:     get(idx.testLevel),
    });
  }

  return rows;
}

// ─── C. Controller Resolver ───────────────────────────────────────────────────

function loadController(tag: string, root: string): ControllerInfo | null {
  const dir = path.join(root, 'controllers');
  if (!fs.existsSync(dir)) return null;

  const tagPascal = tag.charAt(0).toUpperCase() + tag.slice(1);
  const file = fs.readdirSync(dir).find(f =>
    f.includes(tagPascal) && f.endsWith('.ts') && !f.includes('Base')
  );
  if (!file) return null;

  const content = fs.readFileSync(path.join(dir, file), 'utf-8');

  const classMatch = /export class (\w+)/.exec(content);
  const basePathMatch = /protected readonly basePath\s*=\s*'([^']+)'/.exec(content);

  const methods: ControllerMethod[] = [];
  const methodRe = /async (\w+)\(([^)]*)\):\s*Promise<ApiResult>/g;
  let m: RegExpExecArray | null;
  while ((m = methodRe.exec(content)) !== null) {
    const params: ControllerParam[] = [];
    for (const part of m[2].split(',').map(p => p.trim()).filter(Boolean)) {
      const colon = part.indexOf(':');
      const pName = colon >= 0 ? part.slice(0, colon).trim() : part;
      const pType = colon >= 0 ? part.slice(colon + 1).trim() : 'string';
      params.push({
        name: pName,
        type: /Payload/i.test(pType) ? 'payload' : /number/.test(pType) ? 'number' : 'string',
      });
    }
    methods.push({ name: m[1], params });
  }

  return {
    className: classMatch?.[1] ?? '',
    basePath: basePathMatch?.[1] ?? '',
    methods,
  };
}

function matchControllerMethod(endpoint: ParsedEndpoint, controller: ControllerInfo): ControllerMethod | null {
  const verbMap: Record<string, string[]> = {
    GET:    ['get', 'fetch', 'find', 'retrieve'],
    POST:   ['place', 'post', 'create', 'add'],
    PUT:    ['put', 'update', 'replace'],
    PATCH:  ['patch', 'update'],
    DELETE: ['delete', 'remove'],
  };
  const prefixes = verbMap[endpoint.method] ?? [endpoint.method.toLowerCase()];
  const hasParam = endpoint.pathParams.length > 0;
  const segs = endpoint.path.split('/').filter(s => s && !s.startsWith('{'));

  let best: ControllerMethod | null = null;
  let bestScore = -1;

  for (const m of controller.methods) {
    const nl = m.name.toLowerCase();
    let score = 0;

    if (prefixes.some(p => nl.startsWith(p))) score += 3;
    for (const seg of segs) if (nl.includes(seg.toLowerCase())) score += 1;
    if (hasParam && m.params.some(p => p.type === 'number')) score += 2;
    if (!hasParam && !m.params.some(p => p.type === 'number' || p.type === 'payload')) score += 1;
    if (['POST', 'PUT', 'PATCH'].includes(endpoint.method) && m.params.some(p => p.type === 'payload')) score += 2;

    if (score > bestScore) { bestScore = score; best = m; }
  }

  return best;
}

function findGetMethod(controller: ControllerInfo): ControllerMethod | null {
  return controller.methods.find(m => m.name.toLowerCase().startsWith('get') && m.params.some(p => p.type === 'number')) ?? null;
}

// ─── D. Schema Resolver ───────────────────────────────────────────────────────

function resolveSchemaVar(endpoint: ParsedEndpoint, schemaFilePath: string): string | null {
  if (endpoint.method === 'DELETE') return null;
  if (!fs.existsSync(schemaFilePath)) return null;

  const content = fs.readFileSync(schemaFilePath, 'utf-8');
  const exports: string[] = [];
  const re = /export const (\w+Schema)\s*=/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(content)) !== null) exports.push(m[1]);
  if (exports.length === 0) return null;

  const nonParamSegs = endpoint.path.split('/').filter(s => s && !s.startsWith('{'));
  const lastSeg = nonParamSegs[nonParamSegs.length - 1] ?? '';

  for (const v of exports) {
    if (v.toLowerCase().includes(lastSeg.toLowerCase())) return v;
  }
  return exports[0];
}

// ─── E. Naming Conventions ────────────────────────────────────────────────────

function getBreadcrumb(endpointPath: string, tag: string): string {
  const segments = endpointPath.split('/').filter(Boolean);
  const afterTag = segments[0]?.toLowerCase() === tag.toLowerCase()
    ? segments.slice(1) : segments;
  const nonParam = afterTag.find(s => !s.startsWith('{'));
  return nonParam ?? tag.toLowerCase();
}

function deriveNaming(controller: ControllerInfo, tag: string, root: string, breadcrumb: string): NamingInfo {
  const tagPascal = tag.charAt(0).toUpperCase() + tag.slice(1);
  const tagLower  = tag.toLowerCase();
  const titlePrefix = controller.className.replace(new RegExp(`${tagPascal}Controller$`), '') || 'Api';
  const titleLower  = titlePrefix.toLowerCase();

  const breadcrumbLower = breadcrumb.toLowerCase();
  const specFile  = `tests/${titleLower}/${tagLower}/${breadcrumbLower}.spec.ts`;
  const specDepth = specFile.split('/').length - 1;
  const rel       = '../'.repeat(specDepth);

  return {
    titlePrefix,
    titleLower,
    tagLower,
    tagPascal,
    fixtureImportPath:  `${rel}fixtures/${titleLower}`,
    controllerFixtureName: `${titleLower}${tagPascal}Controller`,
    schemaFilePath:      path.join(root, `schemas/${titleLower}-${tagLower}.schema.ts`),
    schemaImportPath:   `${rel}schemas/${titleLower}-${tagLower}.schema`,
    specFile,
    breadcrumb: breadcrumbLower,
    rel,
  };
}

// ─── F. Argument Generators ───────────────────────────────────────────────────

function pathArgForScenario(scenario: ScenarioRow): string {
  const desc  = scenario.description;
  const title = scenario.scenario;

  const slashMatch = /\/order\/(-?\d+)/i.exec(desc);
  if (slashMatch) return String(parseInt(slashMatch[1], 10));

  const eqTitle = /orderId\s*=\s*(-?\d+)/i.exec(title);
  if (eqTitle) return String(parseInt(eqTitle[1], 10));

  const eqDesc = /orderId\s*[=:]\s*(-?\d+)/i.exec(desc);
  if (eqDesc) return String(parseInt(eqDesc[1], 10));

  if (scenario.testType === 'Happy Path') return '1';
  if (scenario.testType === 'Idempotency') return '1';
  if (/non-existent|never existed|not found|no record/i.test(desc)) return '999999';
  if (/sql injection|path traversal|security/i.test(desc)) return '1';
  if (/float|1\.5/i.test(desc)) return '1 /* NOTE: to test float input, call the raw URL /order/1.5 */';
  if (/string|abc/i.test(desc)) return "'abc' as any";
  if (/negative|below min/i.test(desc)) return '-1';
  if (/above max|exceeds max/i.test(desc)) return '11';

  const firstCode = parseInt(scenario.httpStatus.split('/')[0].replace(/\D/g, ''), 10);
  if (!isNaN(firstCode)) {
    if (firstCode === 404) return '999999';
    if (firstCode === 400) return '0';
  }

  return '1';
}

function payloadArgForScenario(scenario: ScenarioRow): string {
  const desc = scenario.description;
  const type = scenario.testType;

  if (type === 'Happy Path') {
    if (/fully populated|all fields/i.test(desc))
      return "{ petId: 1, quantity: 2, status: 'placed', shipDate: new Date().toISOString(), complete: false }";
    if (/minimal/i.test(desc)) return '{ petId: 1, quantity: 1 }';
    if (/status.*approved/i.test(desc)) return "{ petId: 1, quantity: 1, status: 'approved' }";
    if (/status.*delivered/i.test(desc)) return "{ petId: 1, quantity: 1, status: 'delivered' }";
    return "{ petId: 1, quantity: 1, status: 'placed' }";
  }

  if (type === 'Validation') {
    if (/status.*unknown/i.test(desc)) return "{ petId: 1, status: 'unknown' as any }";
    if (/empty.*\{\}|\{\}/.test(desc)) return '{}';
    if (/no body|null|missing body/i.test(desc)) return 'undefined as any';
    if (/invalid.*date|not-a-date/i.test(desc)) return "{ petId: 1, shipDate: 'not-a-date' }";
    if (/past date/i.test(desc)) return "{ petId: 1, shipDate: '2000-01-01T00:00:00Z' }";
    if (/valid iso|2030/i.test(desc)) return "{ petId: 1, shipDate: '2030-12-31T23:59:59Z' }";
    if (/extra.*field|unknown.*field/i.test(desc)) return "{ petId: 1, extraField: 'foo' } as any";
    return '{ petId: 1, quantity: 1 }';
  }

  if (type === 'Boundary') {
    if (/quantity.*0|quantity: 0/i.test(desc)) return '{ petId: 1, quantity: 0 }';
    if (/quantity.*-1|quantity.*negative/i.test(desc)) return '{ petId: 1, quantity: -1 }';
    if (/quantity.*2147/i.test(desc)) return '{ petId: 1, quantity: 2147483647 }';
    if (/petId.*0|petId: 0/i.test(desc)) return '{ petId: 0, quantity: 1 }';
    if (/petId.*9999999|non-existent pet/i.test(desc)) return '{ petId: 9999999, quantity: 1 }';
    return "{ petId: 1, quantity: 1, status: 'placed' }";
  }

  if (type === 'Idempotency') {
    if (/explicit.*id|id.*provided|id.*value/i.test(desc)) return "{ id: 100, petId: 1, quantity: 1, status: 'placed' }";
    return "{ petId: 1, quantity: 1, status: 'placed' }";
  }

  if (type === 'State') {
    if (/complete.*true/i.test(desc)) return '{ petId: 1, quantity: 1, complete: true }';
    return "{ petId: 1, quantity: 1, status: 'placed' }";
  }

  if (type === 'Referential Integrity') return "{ petId: 9999999, quantity: 1, status: 'placed' }";

  return "{ petId: 1, quantity: 1, status: 'placed' }";
}

function buildCallArgs(scenario: ScenarioRow, endpoint: ParsedEndpoint, method: ControllerMethod): string {
  return method.params.map(p => {
    if (p.type === 'number') return pathArgForScenario(scenario);
    if (p.type === 'payload') return payloadArgForScenario(scenario);
    return "'test'";
  }).join(', ');
}

// ─── G. HTTP Status Assertion ─────────────────────────────────────────────────

function statusAssertion(httpStatus: string): string {
  const clean = httpStatus.trim();
  if (/^variable$/i.test(clean) || /^\d*x+$/i.test(clean))
    return `// TODO: assert specific HTTP status (expected: ${clean})`;

  const codes = clean.split('/').map(s => s.trim()).filter(s => /^\d+$/.test(s)).map(Number);
  if (codes.length === 1) return `expect(response.status()).toBe(${codes[0]});`;
  if (codes.length > 1)   return `expect([${codes.join(', ')}]).toContain(response.status());`;
  return `// TODO: assert status ${clean}`;
}

// ─── H. Test Body Builder ─────────────────────────────────────────────────────

function buildTestBody(
  scenario: ScenarioRow,
  endpoint: ParsedEndpoint,
  block: EndpointBlock,
  fixtureName: string,
  ind: string
): string[] {
  const lines: string[] = [];

  const isVerifyGet = /verify.*gone|verify.*not found|get.*after.*delete/i.test(scenario.scenario + scenario.description)
    && endpoint.method === 'DELETE';

  let callMethod: ControllerMethod | null = block.controllerMethod;
  if (isVerifyGet) {
    callMethod = findGetMethod(block.controller) ?? block.controllerMethod;
  }

  const args = callMethod ? buildCallArgs(scenario, endpoint, callMethod) : '';
  const callExpr = callMethod
    ? `${fixtureName}.${callMethod.name}(${args})`
    : `${fixtureName}/* TODO: resolve method for ${endpoint.method} ${endpoint.path} */`;

  lines.push(`${ind}const { response, elapsed } = await ${callExpr};`);
  lines.push(`${ind}assertResponseTime(elapsed);`);
  lines.push(`${ind}${statusAssertion(scenario.httpStatus)}`);

  const firstCode = parseInt(scenario.httpStatus.split('/')[0].replace(/\D/g, ''), 10);
  const is2xx = !isNaN(firstCode) && firstCode >= 200 && firstCode < 300;
  const is204 = firstCode === 204;

  if (is2xx && !is204) {
    lines.push(`${ind}expect(response.headers()['content-type']).toContain('application/json');`);
  }

  const doSchema = is2xx && block.schemaVar && ['Happy Path', 'Contract'].includes(scenario.testType);
  if (doSchema) {
    lines.push('');
    lines.push(`${ind}const body = await response.json();`);
    lines.push(`${ind}validateSchema(${block.schemaVar}, body);`);
  }

  return lines;
}

// ─── I. Spec File Generator ───────────────────────────────────────────────────

function generateSpecFile(blocks: EndpointBlock[], naming: NamingInfo): string {
  const schemaVarsNeeded = new Set<string>();
  for (const block of blocks) {
    if (!block.schemaVar) continue;
    for (const s of block.scenarios) {
      if (!['Happy Path', 'Contract'].includes(s.testType)) continue;
      const firstCode = parseInt(s.httpStatus.split('/')[0].replace(/\D/g, ''), 10);
      if (!isNaN(firstCode) && firstCode >= 200 && firstCode < 300) {
        schemaVarsNeeded.add(block.schemaVar);
      }
    }
  }

  const lines: string[] = [];

  lines.push(`import { test, expect } from '${naming.fixtureImportPath}';`);
  lines.push(`import { validateSchema } from '${naming.rel}schemas/ajv';`);
  lines.push(`import { assertResponseTime } from '${naming.rel}utils/assertions';`);
  if (schemaVarsNeeded.size > 0) {
    lines.push(`import { ${[...schemaVarsNeeded].sort().join(', ')} } from '${naming.schemaImportPath}';`);
  }
  lines.push('');
  const breadcrumbPascal = naming.breadcrumb.charAt(0).toUpperCase() + naming.breadcrumb.slice(1);
  lines.push(`test.describe('${naming.titlePrefix} ${naming.tagPascal} ${breadcrumbPascal} API', () => {`);

  for (const block of blocks) {
    const { endpoint, scenarios } = block;
    lines.push('');
    lines.push(`  test.describe('${endpoint.method} ${block.fullPath}', () => {`);

    const byType = new Map<string, ScenarioRow[]>();
    for (const s of scenarios) {
      const existing = byType.get(s.testType);
      if (existing) existing.push(s);
      else byType.set(s.testType, [s]);
    }

    for (const [testType, group] of byType) {
      lines.push('');
      lines.push(`    test.describe('${testType}', () => {`);

      for (const scenario of group) {
        const testName = `${escapeTestName(scenario.scenario)} [${scenario.priority}]`;
        const isE2E = /e2e/i.test(scenario.testLevel);

        lines.push('');
        lines.push(`      test('${testName}', async ({ ${naming.controllerFixtureName} }) => {`);

        if (isE2E) {
          lines.push(`        test.skip(true, 'E2E scenario — run manually');`);
        }

        const bodyLines = buildTestBody(scenario, endpoint, block, naming.controllerFixtureName, '        ');
        lines.push(...bodyLines);
        lines.push(`      });`);
      }

      lines.push(`    });`);
    }

    lines.push(`  });`);
  }

  lines.push('});');
  lines.push('');
  return lines.join('\n');
}

function escapeTestName(name: string): string {
  return name.replace(/'/g, "\\'").replace(/`/g, '\\`');
}

// ─── J. File Writer ───────────────────────────────────────────────────────────

function writeOutput(filePath: string, content: string, dryRun: boolean): void {
  if (dryRun) {
    console.log(`\n${'='.repeat(60)}`);
    console.log(`[dry-run] Would write: ${filePath}`);
    console.log('='.repeat(60));
    console.log(content);
    return;
  }
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, content, 'utf-8');
  console.log(`[generate] Written: ${filePath}`);
}

// ─── K. File Collector ────────────────────────────────────────────────────────

function collectMdFiles(dir: string, result: string[], filterTag?: string): void {
  if (filterTag) {
    const tagDir = path.join(dir, filterTag);
    if (fs.existsSync(tagDir) && fs.statSync(tagDir).isDirectory()) {
      collectMdFiles(tagDir, result);
    }
    return;
  }
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) collectMdFiles(full, result);
    else if (entry.isFile() && entry.name.endsWith('.md')) result.push(full);
  }
}

// ─── L. CLI Entry Point ───────────────────────────────────────────────────────

const ENDPOINT_ORDER = ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'];

async function main(): Promise<void> {
  const args = process.argv.slice(2);
  const positional = args.filter(a => !a.startsWith('-'));
  const inputPath  = positional[0];
  const filterTag  = positional[1];
  const dryRun     = args.includes('--dry-run');

  if (!inputPath) {
    console.error('Usage: tsx scripts/generate-tests-from-scenarios.ts <md-file-or-dir> [tag] [--dry-run]');
    process.exit(1);
  }

  const root     = process.cwd();
  const resolved = path.resolve(root, inputPath);

  const mdFiles: string[] = [];
  if (fs.statSync(resolved).isDirectory()) {
    collectMdFiles(resolved, mdFiles, filterTag);
  } else {
    mdFiles.push(resolved);
  }

  if (mdFiles.length === 0) {
    console.error(`No .md files found at ${resolved}${filterTag ? ` for tag "${filterTag}"` : ''}`);
    process.exit(1);
  }

  const byTag = new Map<string, { endpoint: ParsedEndpoint; scenarios: ScenarioRow[] }[]>();

  for (const file of mdFiles) {
    const endpoint  = parseFilename(file);
    const content   = fs.readFileSync(file, 'utf-8');
    const scenarios = parseMarkdownTable(content);

    if (scenarios.length === 0) {
      console.warn(`[warn] No scenario table found in ${path.basename(file)}`);
      continue;
    }

    console.log(`[parse]  ${path.basename(file)} → ${endpoint.method} ${endpoint.path} (${scenarios.length} scenarios)`);
    const list = byTag.get(endpoint.tag) ?? [];
    list.push({ endpoint, scenarios });
    byTag.set(endpoint.tag, list);
  }

  for (const [tag, entries] of byTag) {
    const controller = loadController(tag, root);
    if (!controller) {
      console.warn(`[warn] No controller found for tag "${tag}" — skipping`);
      continue;
    }

    const tempNaming = deriveNaming(controller, tag, root, tag);

    const stripTag = (ep: ParsedEndpoint): string => {
      const segs = ep.path.split('/').filter(Boolean);
      const rest = segs[0]?.toLowerCase() === tag.toLowerCase() ? segs.slice(1) : segs;
      return rest.length ? '/' + rest.join('/') : '';
    };

    const allBlocks: EndpointBlock[] = entries.map(({ endpoint, scenarios }) => {
      const controllerMethod = matchControllerMethod(endpoint, controller);
      const schemaVar        = resolveSchemaVar(endpoint, tempNaming.schemaFilePath);
      const fullPath         = controller.basePath + stripTag(endpoint);
      console.log(`[resolve] ${endpoint.method} ${endpoint.path} → method: ${controllerMethod?.name ?? '(not found)'}, schema: ${schemaVar ?? '(none)'}, fullPath: ${fullPath}`);
      return { endpoint, controller, controllerMethod, schemaVar, scenarios, fullPath };
    });

    allBlocks.sort((a, b) => {
      const ao = ENDPOINT_ORDER.indexOf(a.endpoint.method);
      const bo = ENDPOINT_ORDER.indexOf(b.endpoint.method);
      if (ao !== bo) return ao - bo;
      return a.endpoint.path.length - b.endpoint.path.length;
    });

    const bcGroups = new Map<string, EndpointBlock[]>();
    for (const block of allBlocks) {
      const key = getBreadcrumb(block.endpoint.path, tag).toLowerCase();
      const existing = bcGroups.get(key) ?? [];
      existing.push(block);
      bcGroups.set(key, existing);
    }

    for (const [breadcrumb, bcBlocks] of bcGroups) {
      const naming = deriveNaming(controller, tag, root, breadcrumb);
      console.log(`[generate] ${naming.specFile} (${bcBlocks.length} endpoint(s))`);
      const specContent = generateSpecFile(bcBlocks, naming);
      writeOutput(path.join(root, naming.specFile), specContent, dryRun);
    }
  }

  console.log('\n[generate] Done.');
}

main().catch(err => {
  console.error(err);
  process.exit(1);
});
```

---

## Phase 5: Skill Files (Verbatim)

Create each file at the exact path shown. The frontmatter (`---` block) must be preserved.

### `.claude/skills/api-test-generator/SKILL.md`

Paste the exact content from the source repository at:  
`C:\qa\work\playwright-api-agentic-qa-automation-workflows\.claude\skills\api-test-generator\SKILL.md`

**Key rules the skill enforces:**
- Detects handcrafted fixtures (`getOrFetch`, `auth.setup`, `storageState`, `../../utils/env`) and restores them after generation
- Runs `npx tsx scripts/generate-api-tests.ts <schema-path> [tag]`
- Validates TypeScript with `npx tsc --noEmit`, auto-fixes max 3 rounds
- Never edits `playwright.config.ts` — only reads and reports
- Outputs: controller, schema, fixture (protected), api-manager, spec

### `.claude/skills/api-test-from-scenario-generator/SKILL.md`

Source: `C:\qa\work\playwright-api-agentic-qa-automation-workflows\.claude\skills\api-test-from-scenario-generator\SKILL.md`

**Key rules:**
- Input: `<requirements-path> [tag]` pointing to `.md` files under `requirements/`
- Runs `npx tsx scripts/generate-tests-from-scenarios.ts <requirements-path> [tag]`
- Never modifies controllers, fixtures, schemas, or api-managers — spec files only
- TypeScript validation + auto-fix (max 3 rounds)

### `.claude/skills/api-test-scenario-generator/SKILL.md`

Source: `C:\qa\work\playwright-api-agentic-qa-automation-workflows\.claude\skills\api-test-scenario-generator\SKILL.md`

**Key rules:**
- Input: `METHOD /endpoint [--openapiSpec PATH] [--fields ...] [--states ...]`
- Outputs `.md` file to `requirements/{resource}/{METHOD}_{path_slug}.md`
- Covers: happy path, validation, auth/RBAC, query, state machines, idempotency, referential integrity, protocol, error contracts
- Adds dependency graph JSON and `⚠️` warnings for assumptions

### `.claude/skills/api-test-orchestrator-1/SKILL.md`

Source: `C:\qa\work\playwright-api-agentic-qa-automation-workflows\.claude\skills\api-test-orchestrator-1\SKILL.md`

**Key rules:**
- EXPLICIT-INVOCATION ONLY — 4 phases producing ONE unified spec file
- Phase 0: validate + parse schema, extract endpoint list
- Phase 1: run `api-test-generator` skill (incl. fixture protection)
- Phase 2: run `api-test-scenario-generator` per endpoint
- Phase 3: Claude expands **existing** scaffold spec inline with missing scenario test cases
- Phase 4: Claude enhances — resolves TODOs, strengthens assertions, fixes wrong test data
- Halts on Phase 1 script failure; never halts on per-endpoint Phase 2 failure

### `.claude/skills/api-test-orchestrator-1-to-pr/SKILL.md`

Source: `C:\qa\work\playwright-api-agentic-qa-automation-workflows\.claude\skills\api-test-orchestrator-1-to-pr\SKILL.md`

**Key rules:**
- EXPLICIT-INVOCATION ONLY — runs orchestrator-1 (Phases 1–4) then `gf-ship` (Phase 5)
- Fully autonomous — never prompts the user
- Auto-derives `work-item-id` from schema title + tag if not provided
- Requires `GITHUB_TOKEN` and `gh` CLI authenticated

### `.claude/skills/api-test-orchestrator-2/SKILL.md`

Source: `C:\qa\work\playwright-api-agentic-qa-automation-workflows\.claude\skills\api-test-orchestrator-2\SKILL.md`

**Key rules:**
- EXPLICIT-INVOCATION ONLY — 4 phases producing TWO spec files (vs orchestrator-1's one)
- Phase 3 runs `api-test-from-scenario-generator` (separate file in `tests/<tag>/`)
- Phase 1 writes to `tests/<titleLower>/<tag>/`; Phase 3 writes to `tests/<tag>/<tag>/`
- Phase 4: same inline enhancement pass as orchestrator-1

> **Note:** Copy the full verbatim SKILL.md content from the source paths listed above. The frontmatter `name`, `description`, and `argument-hint` fields must be preserved exactly — Claude Code uses them to match skill invocations.

---

## Phase 6: OpenAPI Schema Requirements

Place your schema at `openApiSchemas/your-api.json`. Required structure:

```json
{
  "swagger": "2.0",
  "info": { "title": "YourPrefix Service", "version": "1.0.0" },
  "host": "api.your-host.com",
  "basePath": "/v1",
  "paths": {
    "/users": {
      "get": {
        "tags": ["users"],
        "operationId": "getUsers",
        "parameters": [],
        "responses": { "200": { "description": "ok", "schema": { "$ref": "#/definitions/UserList" } } }
      }
    }
  },
  "definitions": { "UserList": { "type": "array", "items": { "type": "object" } } }
}
```

**Naming derivation rule** (used by generator to name all classes):
```
titlePrefix = info.title
  .replace(/\bswagger\b\s*/gi, '')
  .replace(/\s+/g, '')
  .trim()
```
- `"My API"` → `My` → `MyUsersController`, `MyApiManager`
- `"Bearer Service"` → `BearerService` → `BearerServiceUsersController`

Choose a title whose first-word prefix makes a sensible class name.

---

## Phase 7: Verification Before Running Skills

```bash
# 1. TypeScript — must be zero errors
npx tsc --noEmit

# 2. Confirm directory structure
ls .claude/skills/
ls controllers/
ls fixtures/bearer/
ls api-manager/
ls utils/

# 3. Test auth (requires .env filled)
npx playwright test --project=bearer-setup
# Expected: one test passes, storage/bearerAuthState.json created with non-empty bearerToken
```

---

## Phase 8: Running the Skills in Order

### Option A — Full automated pipeline (recommended)

```
/api-test-orchestrator-1 openApiSchemas/your-api.json users
/api-test-orchestrator-1 openApiSchemas/your-api.json orders
```

Each invocation runs all 4 phases and ends with a TypeScript clean pass.

### Option B — Manual step-by-step

```
# Step 1: Generate scenarios per endpoint
/api-test-scenario-generator GET /users --openapiSpec openApiSchemas/your-api.json
/api-test-scenario-generator POST /users --openapiSpec openApiSchemas/your-api.json
/api-test-scenario-generator GET /users/{id} --openapiSpec openApiSchemas/your-api.json

# Step 2: Scaffold controller + schema + api-manager
/api-test-generator openApiSchemas/your-api.json users

# Step 3: Generate spec from scenario files
/api-test-from-scenario-generator requirements/users users
```

### Option C — Pipeline + PR

```
/api-test-orchestrator-1-to-pr openApiSchemas/your-api.json users
```

Requires `gh` CLI authenticated and `GITHUB_TOKEN` in environment.

---

## Phase 9: Running Tests After Generation

```bash
# Auth setup (if token cache stale/missing)
npx playwright test --project=bearer-setup

# All bearer tests
npx playwright test --project=bearer-tests

# Single spec
npx playwright test tests/bearer/users/users.spec.ts

# Full run (setup + tests)
npx playwright test

# HTML report
npx playwright show-report
```

---

## Phase 10: Files That Must NOT Be Created Manually

These are generated by skills — do not pre-create them:

| File | Generated by |
|---|---|
| `controllers/<Prefix><Tag>Controller.ts` | `/api-test-generator` |
| `schemas/<prefix>-<tag>.schema.ts` | `/api-test-generator` |
| `tests/bearer/<tag>/<tag>.spec.ts` | orchestrators or `/api-test-from-scenario-generator` |
| `requirements/<tag>/<METHOD>_<path>.md` | `/api-test-scenario-generator` |

`api-manager/BearerApiManager.ts` starts as a handcrafted seed (Phase 3) — the generator **adds** controller getters to it without replacing the constructor.

---

## Phase 11: Complete File Checklist

All files that must exist before invoking any skill:

```
.claude/
  settings.local.json
  skills/
    api-test-generator/SKILL.md
    api-test-from-scenario-generator/SKILL.md
    api-test-scenario-generator/SKILL.md
    api-test-orchestrator-1/SKILL.md
    api-test-orchestrator-1-to-pr/SKILL.md
    api-test-orchestrator-2/SKILL.md
api-manager/
  BearerApiManager.ts              ← handcrafted seed
controllers/
  BaseController.ts                ← handcrafted
fixtures/
  bearer/
    auth.setup.ts                  ← handcrafted
    index.ts                       ← handcrafted (PROTECTED — never overwrite)
openApiSchemas/                    ← empty; user places schema here
requirements/                      ← empty; skills populate
schemas/
  ajv.ts                           ← handcrafted
storage/                           ← empty; auth setup writes token here
tests/
  bearer/                          ← empty; skills populate
utils/
  env.ts
  logger.ts
  assertions.ts
scripts/
  generate-api-tests.ts
  generate-tests-from-scenarios.ts
.env.example
.env                               ← user fills this
.gitignore
package.json
tsconfig.json
playwright.config.ts
CLAUDE.md
```

---

## Phase 12: Troubleshooting

**`Bearer auth failed`** — confirm `BEARER_AUTH_ENDPOINT` returns `{ "token": "..." }` at the top level. If nested (e.g., `data.token`), edit `fixtures/bearer/index.ts` and `fixtures/bearer/auth.setup.ts` to use `body['data']['token']`.

**`Cannot find module '@utils/env'`** — path aliases work in Playwright tests but not raw `tsx` scripts. In scripts, use relative paths (`../../utils/env`) or install `tsconfig-paths` and configure `tsx` accordingly.

**Generated controller has wrong prefix** — edit `info.title` in the OpenAPI JSON to produce the desired class prefix before running the generator.

**Fixture overwritten by generator** — restore `fixtures/bearer/index.ts` from Phase 3 content above. The protection check only fires when the fixture file already contains `getOrFetchBearerToken` at generation time; if it was missing, the generator writes its default fixture.

**TypeScript errors after generation** — skills auto-fix up to 3 rounds. If errors remain, run `npx tsc --noEmit` manually, read the error lines, and fix import path depths (e.g., `../../../` vs `../../`).
