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

    // Controller
    const controllerContent = generateController(api, ops, namesForTag);
    writeOutput(path.join(root, namesForTag.controllerFile), controllerContent, dryRun);

    // Schema file
    const schemaContent = generateSchemaFile(api, ops);
    writeOutput(path.join(root, namesForTag.schemaFile), schemaContent, dryRun);

    // Fixture
    const fixtureContent = generateFixture(api, ops, namesForTag);
    writeOutput(path.join(root, namesForTag.fixtureFile), fixtureContent, dryRun);

    // API Manager (merge if exists)
    const managerPath = path.join(root, namesForTag.apiManagerFile);
    const existingManager = fs.existsSync(managerPath)
      ? fs.readFileSync(managerPath, 'utf-8')
      : undefined;
    const managerContent = generateApiManager(namesForTag, existingManager);
    writeOutput(managerPath, managerContent, dryRun);

    // Spec files — one per breadcrumb
    for (const [breadcrumb, bcOps] of groupOpsByBreadcrumb(ops, tag)) {
      const namesForSpec = deriveNaming(tag, api.title, root, breadcrumb);
      console.log(`[generate]   Spec: ${namesForSpec.specFile} (${bcOps.length} op(s))`);
      const specContent = generateSpecFile(api, bcOps, namesForSpec);
      writeOutput(path.join(root, namesForSpec.specFile), specContent, dryRun);
    }
  }

  console.log('\n[generate] Done.');
  console.log('\nNext steps:');
  console.log('  1. Run: npm run lint');
  console.log('  2. Add to playwright.config.ts projects array:');
  console.log('     { name: \'petstore-tests\', testDir: \'./tests/petstore\' }');
  console.log('  3. Ensure PETSTORE_BASE_URL is set in your .env file');
  console.log('  4. Run: npx playwright test --project=petstore-tests');
}

main().catch(err => {
  console.error(err);
  process.exit(1);
});
