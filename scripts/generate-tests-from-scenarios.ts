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
  path: string;      // e.g. /store/order/{orderId}
  tag: string;       // e.g. store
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
  schemaFilePath: string;   // absolute path for resolution
  schemaImportPath: string; // relative import path for generated code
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
  fullPath: string;  // e.g. /v2/store/inventory
}

// ─── B. Markdown Parser ───────────────────────────────────────────────────────

function parseFilename(filename: string): ParsedEndpoint {
  // e.g. DELETE_store_order_orderId.md → DELETE /store/order/{orderId}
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

  // Find the scenario table header (contains '# |' and 'Scenario')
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
    if (/^\|[\s|-]+\|$/.test(line)) continue; // separator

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

  // Explicit path like /store/order/5 (parseInt strips leading zeros like 007)
  const slashMatch = /\/order\/(-?\d+)/i.exec(desc);
  if (slashMatch) return String(parseInt(slashMatch[1], 10));

  // orderId = 5 in title
  const eqTitle = /orderId\s*=\s*(-?\d+)/i.exec(title);
  if (eqTitle) return String(parseInt(eqTitle[1], 10));

  // orderId = 0 in description
  const eqDesc = /orderId\s*[=:]\s*(-?\d+)/i.exec(desc);
  if (eqDesc) return String(parseInt(eqDesc[1], 10));

  // Infer from test type / description keywords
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
    if (/petId.*9223|int64 max/i.test(desc)) return '{ petId: 9007199254740991, quantity: 1 }';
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

  // Detect cross-method scenarios (e.g. "Verify order gone after delete" in a DELETE file)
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
  // Collect schema vars actually referenced in output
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

    // Group scenarios by testType, preserving insertion order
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

  // Parse all files and group by tag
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

    // Use tag as breadcrumb placeholder to get schemaFilePath (tag-level, breadcrumb-independent)
    const tempNaming = deriveNaming(controller, tag, root, tag);

    // Pre-compute the path suffix (strip the leading tag segment already in basePath)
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

    // Sort endpoints: GET collection → POST → GET item → DELETE
    allBlocks.sort((a, b) => {
      const ao = ENDPOINT_ORDER.indexOf(a.endpoint.method);
      const bo = ENDPOINT_ORDER.indexOf(b.endpoint.method);
      if (ao !== bo) return ao - bo;
      // Within same method: shorter paths (collections) before longer (items)
      return a.endpoint.path.length - b.endpoint.path.length;
    });

    // Group by breadcrumb and generate one spec file per breadcrumb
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
  console.log('\nNext steps:');
  console.log('  1. Run: npm run lint          — verify TypeScript');
  console.log('  2. Review any TODO comments   — fill in scenario-specific args or assertions');
  console.log('  3. Run: npx playwright test <spec-file>');
}

main().catch(err => {
  console.error(err);
  process.exit(1);
});
