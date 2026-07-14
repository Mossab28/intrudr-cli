export const id = 689;
export const ids = [689];
export const modules = {

/***/ 7085:
/***/ ((__unused_webpack_module, __webpack_exports__, __webpack_require__) => {

__webpack_require__.r(__webpack_exports__);
/* harmony export */ __webpack_require__.d(__webpack_exports__, {
/* harmony export */   IntrudrApiError: () => (/* binding */ IntrudrApiError),
/* harmony export */   callAgentLLM: () => (/* binding */ callAgentLLM),
/* harmony export */   pollScan: () => (/* binding */ pollScan),
/* harmony export */   submitScan: () => (/* binding */ submitScan)
/* harmony export */ });
class IntrudrApiError extends Error {
    status;
    constructor(message, status) {
        super(message);
        this.status = status;
        this.name = 'IntrudrApiError';
    }
}
const SEVERITIES = ['critical', 'high', 'medium', 'low', 'info'];
function normSeverity(s) {
    const v = String(s ?? 'info').toLowerCase();
    return SEVERITIES.includes(v) ? v : 'info';
}
function mapVulns(vulns) {
    if (!Array.isArray(vulns))
        return [];
    return vulns.map((v) => {
        const x = v;
        return { severity: normSeverity(x.severity), title: String(x.title ?? 'Finding'), affectedUrl: x.affectedUrl, description: x.description, remediation: x.remediation };
    });
}
async function submitScan(a, fetchImpl = globalThis.fetch) {
    const res = await fetchImpl(`${a.apiUrl}/api/v1/ci-scans`, {
        method: 'POST',
        headers: { authorization: `Bearer ${a.apiKey}`, 'content-type': 'application/json' },
        body: JSON.stringify({ target: a.target, depth: a.depth, manifest: a.manifest, acknowledged: true }),
    });
    const body = (await res.json().catch(() => ({})));
    if (res.status === 401)
        throw new IntrudrApiError('Invalid IntrudR API key.', 401);
    if (res.status === 402)
        throw new IntrudrApiError(`${body.error ?? 'Paid plan required'} — ${body.upgrade ?? a.apiUrl + '/pricing'}`, 402);
    if (res.status >= 400)
        throw new IntrudrApiError(String(body.error ?? `API error ${res.status}`), res.status);
    return { id: String(body.id), reportUrl: body.reportUrl ?? null };
}
async function pollScan(a, opts = {}) {
    const interval = opts.intervalMs ?? 15_000;
    const timeout = opts.timeoutMs ?? 20 * 60_000;
    const sleep = opts.sleep ?? ((ms) => new Promise((r) => setTimeout(r, ms)));
    const fetchImpl = opts.fetchImpl ?? globalThis.fetch;
    const deadline = Date.now() + timeout;
    while (Date.now() < deadline) {
        const res = await fetchImpl(`${a.apiUrl}/api/v1/scans/${a.id}`, { headers: { authorization: `Bearer ${a.apiKey}` } });
        if (res.status === 429) {
            await sleep(Number(res.headers.get('retry-after') ?? '60') * 1000);
            continue;
        }
        if (res.status >= 400)
            throw new IntrudrApiError('Polling failed: ' + res.status, res.status);
        const body = (await res.json().catch(() => ({})));
        const status = String(body.status ?? 'PENDING');
        opts.onTick?.(status);
        if (status === 'FAILED')
            return { status, reportUrl: body.reportUrl ?? null, riskScore: body.riskScore ?? null, findings: [], failed: true };
        if (status === 'DONE')
            return { status, reportUrl: body.reportUrl ?? null, riskScore: body.riskScore ?? null, findings: mapVulns(body.vulnerabilities), reconNote: body.recon?.rationale ?? null, failed: false };
        await sleep(interval);
    }
    throw new IntrudrApiError('Timed out waiting for external scan to finish.', 408);
}
async function callAgentLLM(a, fetchImpl = globalThis.fetch) {
    const res = await fetchImpl(`${a.apiUrl}/api/v1/agent/llm`, {
        method: 'POST',
        headers: { authorization: `Bearer ${a.apiKey}`, 'content-type': 'application/json' },
        body: JSON.stringify({ prompt: a.prompt, ...(a.system ? { system: a.system } : {}), operation: a.operation }),
    });
    const body = (await res.json().catch(() => ({})));
    if (res.status === 401)
        throw new IntrudrApiError('Invalid IntrudR API key.', 401);
    if (res.status === 402)
        throw new IntrudrApiError(String(body.error ?? 'API token allowance exhausted.'), 402);
    if (res.status === 429)
        throw new IntrudrApiError('Rate limited by the gateway. Retry shortly.', 429);
    if (res.status >= 400)
        throw new IntrudrApiError(String(body.error ?? `Gateway error ${res.status}`), res.status);
    return { text: String(body.text ?? ''), tokensCharged: Number(body.tokensCharged ?? 0), tokensRemaining: Number(body.tokensRemaining ?? 0) };
}


/***/ }),

/***/ 689:
/***/ ((__unused_webpack_module, __webpack_exports__, __webpack_require__) => {

__webpack_require__.r(__webpack_exports__);
/* harmony export */ __webpack_require__.d(__webpack_exports__, {
/* harmony export */   runScan: () => (/* binding */ runScan),
/* harmony export */   scan: () => (/* binding */ scan)
/* harmony export */ });
/* harmony import */ var _config__WEBPACK_IMPORTED_MODULE_0__ = __webpack_require__(2973);
/* harmony import */ var _report_deep_report__WEBPACK_IMPORTED_MODULE_1__ = __webpack_require__(8073);
/* harmony import */ var _api_client__WEBPACK_IMPORTED_MODULE_2__ = __webpack_require__(7085);



async function runScan(d) {
    const log = d.log ?? (() => { });
    log('Reading local source → building deep report…');
    const manifest = d.buildManifest(d.workdir);
    log(`Manifest: ${manifest.routeDetails?.length ?? 0} routes, ${manifest.dataSinks?.length ?? 0} sink patterns, ${manifest.secretsCount} secret-shaped lines.`);
    log('Submitting grey-box scan…');
    const sub = await d.submit({ apiUrl: d.config.apiUrl, apiKey: d.config.apiKey, target: d.target, depth: d.depth, manifest });
    log(`Scan ${sub.id} created — war room: ${sub.reportUrl}. Polling…`);
    const result = await d.poll({ apiUrl: d.config.apiUrl, apiKey: d.config.apiKey, id: sub.id }, { onTick: (s) => log(`  status: ${s}`) });
    return result;
}
async function scan(url, opts) {
    if (!url) {
        console.error('Usage: intrudr scan <url>');
        process.exitCode = 1;
        return;
    }
    try {
        const config = (0,_config__WEBPACK_IMPORTED_MODULE_0__/* .resolveConfig */ .pE)();
        const result = await runScan({ workdir: process.cwd(), target: url, depth: opts.depth === 'full' ? 'full' : 'light', config, buildManifest: _report_deep_report__WEBPACK_IMPORTED_MODULE_1__/* .buildDeepManifest */ .M1, submit: _api_client__WEBPACK_IMPORTED_MODULE_2__.submitScan, poll: _api_client__WEBPACK_IMPORTED_MODULE_2__.pollScan, log: (m) => console.log(m) });
        if (result.failed) {
            console.error('Scan failed on the engine. See the war room:', result.reportUrl);
            process.exitCode = 1;
            return;
        }
        console.log(`\nRisk score: ${result.riskScore ?? 'n/a'} — ${result.findings.length} findings`);
        for (const f of result.findings)
            console.log(`  [${f.severity.toUpperCase()}] ${f.title}${f.affectedUrl ? ' — ' + f.affectedUrl : ''}`);
        console.log(`\nReport: ${result.reportUrl}`);
    }
    catch (err) {
        console.error(err instanceof Error ? err.message : String(err));
        process.exitCode = 1;
    }
}


/***/ }),

/***/ 2973:
/***/ ((__unused_webpack_module, __webpack_exports__, __webpack_require__) => {

/* harmony export */ __webpack_require__.d(__webpack_exports__, {
/* harmony export */   eQ: () => (/* binding */ configPath),
/* harmony export */   pE: () => (/* binding */ resolveConfig),
/* harmony export */   ql: () => (/* binding */ saveConfig)
/* harmony export */ });
/* unused harmony exports configDir, loadConfig */
/* harmony import */ var node_os__WEBPACK_IMPORTED_MODULE_0__ = __webpack_require__(8161);
/* harmony import */ var node_os__WEBPACK_IMPORTED_MODULE_0___default = /*#__PURE__*/__webpack_require__.n(node_os__WEBPACK_IMPORTED_MODULE_0__);
/* harmony import */ var node_path__WEBPACK_IMPORTED_MODULE_1__ = __webpack_require__(6760);
/* harmony import */ var node_path__WEBPACK_IMPORTED_MODULE_1___default = /*#__PURE__*/__webpack_require__.n(node_path__WEBPACK_IMPORTED_MODULE_1__);
/* harmony import */ var node_fs__WEBPACK_IMPORTED_MODULE_2__ = __webpack_require__(3024);
/* harmony import */ var node_fs__WEBPACK_IMPORTED_MODULE_2___default = /*#__PURE__*/__webpack_require__.n(node_fs__WEBPACK_IMPORTED_MODULE_2__);



const DEFAULT_URL = 'https://intrudr.io';
function configDir() { return (0,node_path__WEBPACK_IMPORTED_MODULE_1__.join)((0,node_os__WEBPACK_IMPORTED_MODULE_0__.homedir)(), '.intrudr'); }
function configPath() { return (0,node_path__WEBPACK_IMPORTED_MODULE_1__.join)(configDir(), 'config.json'); }
function saveConfig(c) {
    (0,node_fs__WEBPACK_IMPORTED_MODULE_2__.mkdirSync)(configDir(), { recursive: true, mode: 0o700 });
    (0,node_fs__WEBPACK_IMPORTED_MODULE_2__.writeFileSync)(configPath(), JSON.stringify(c, null, 2), { mode: 0o600 });
}
function loadConfig() {
    if (!(0,node_fs__WEBPACK_IMPORTED_MODULE_2__.existsSync)(configPath()))
        return null;
    try {
        const raw = JSON.parse((0,node_fs__WEBPACK_IMPORTED_MODULE_2__.readFileSync)(configPath(), 'utf8'));
        if (typeof raw.apiKey !== 'string')
            return null;
        return { apiKey: raw.apiKey, apiUrl: raw.apiUrl || DEFAULT_URL };
    }
    catch {
        return null;
    }
}
function resolveConfig() {
    const envKey = process.env.INTRUDR_API_KEY;
    if (envKey)
        return { apiKey: envKey, apiUrl: process.env.INTRUDR_API_URL || DEFAULT_URL };
    const c = loadConfig();
    if (!c)
        throw new Error('Not logged in. Run `intrudr login` to store your IntrudR API key (Hunter+).');
    if (process.env.INTRUDR_API_URL)
        return { ...c, apiUrl: process.env.INTRUDR_API_URL };
    return c;
}


/***/ }),

/***/ 8073:
/***/ ((__unused_webpack_module, __webpack_exports__, __webpack_require__) => {


// EXPORTS
__webpack_require__.d(__webpack_exports__, {
  M1: () => (/* binding */ buildDeepManifest)
});

// UNUSED EXPORTS: listRepoFiles, readDeps

// EXTERNAL MODULE: external "node:fs"
var external_node_fs_ = __webpack_require__(3024);
// EXTERNAL MODULE: external "node:path"
var external_node_path_ = __webpack_require__(6760);
;// CONCATENATED MODULE: ./src/report/collectors.ts


const AUTH_SYMBOLS = ['getServerSession', 'getApiCaller', 'getApiCallerFromRequest', 'requireUser', 'auth(', 'withAuth', 'verifyJwt', 'nextauth'];
function read(workdir, rel) { try {
    return (0,external_node_fs_.readFileSync)((0,external_node_path_.join)(workdir, rel), 'utf8');
}
catch {
    return '';
} }
function detectStack(files, pkg) {
    const s = new Set();
    const known = ['next', 'react', 'prisma', 'express', 'fastify', 'nestjs', 'vue', 'svelte', 'drizzle', 'mongoose'];
    for (const k of known)
        if (pkg[k] || pkg[`@${k}/core`])
            s.add(k);
    if (files.some((f) => f.includes('app/') && f.endsWith('route.ts')))
        s.add('next');
    if (files.some((f) => f.endsWith('.py')))
        s.add('python');
    if (files.some((f) => f === 'go.mod'))
        s.add('go');
    return [...s];
}
// Next.js App Router: src/app/api/**/route.ts  →  /api/**
function routePathFromFile(rel) {
    const norm = rel.replace(/\\/g, '/');
    const m = norm.match(/app\/(.*)\/route\.(t|j)sx?$/);
    if (!m)
        return null;
    return '/' + m[1];
}
const METHOD_RE = /export\s+(?:async\s+)?function\s+(GET|POST|PUT|PATCH|DELETE|HEAD|OPTIONS)\b/g;
const PARAM_RES = [/searchParams\.get\(\s*['"]([\w-]+)['"]/g, /req\.query\.([\w$]+)/g, /body\.([\w$]+)/g];
function collectRoutes(workdir, files) {
    const out = [];
    for (const rel of files) {
        const path = routePathFromFile(rel);
        if (!path)
            continue;
        const src = read(workdir, rel);
        const methods = [...src.matchAll(METHOD_RE)].map((m) => m[1]);
        const params = new Set();
        for (const re of PARAM_RES)
            for (const m of src.matchAll(re))
                params.add(m[1]);
        for (const seg of path.matchAll(/\[([\w-]+)\]/g))
            params.add(seg[1]);
        const auth = AUTH_SYMBOLS.some((sym) => src.includes(sym));
        out.push({ path, ...(methods.length ? { methods: [...new Set(methods)] } : {}), ...(params.size ? { params: [...params] } : {}), ...(auth ? { auth: true } : {}) });
    }
    return out;
}
function collectAuthFlow(workdir, files) {
    const candidates = files.filter((f) => /auth|session|login|jwt/i.test(f) && /\.(t|j)sx?$/.test(f));
    for (const rel of candidates) {
        const src = read(workdir, rel).toLowerCase();
        if (src.includes('jwt'))
            return 'JWT-based sessions';
        if (src.includes('nextauth') || src.includes('getserversession'))
            return 'NextAuth session auth';
        if (src.includes('bearer') || src.includes('api key') || src.includes('apikey'))
            return 'Bearer API-key auth';
        if (src.includes('cookie') && src.includes('session'))
            return 'Cookie session auth';
    }
    return undefined;
}
const SINK_PATTERNS = [
    { name: 'raw-sql', test: (s) => /\$queryRaw|\.query\(|knex\.raw|sequelize\.query/.test(s) },
    { name: 'dangerouslySetInnerHTML', test: (s) => s.includes('dangerouslySetInnerHTML') },
    { name: 'child_process', test: (s) => /child_process|\bexec\(|\bexecSync\(|\bspawn\(/.test(s) },
    { name: 'eval', test: (s) => /\beval\(|new Function\(/.test(s) },
    { name: 'fs-path', test: (s) => /readFile\(|createReadStream\(|sendFile\(/.test(s) },
];
function collectDataSinks(workdir, files) {
    const found = new Set();
    for (const rel of files) {
        if (!/\.(t|j)sx?$/.test(rel))
            continue;
        const src = read(workdir, rel);
        for (const p of SINK_PATTERNS)
            if (p.test(src))
                found.add(p.name);
    }
    return [...found];
}
const SECRET_RE = /(SECRET|TOKEN|API[_-]?KEY|PASSWORD|PRIVATE[_-]?KEY|DATABASE_URL|sk_live|-----BEGIN)/i;
function countSecrets(workdir, files) {
    let n = 0;
    const targets = files.filter((f) => /(^|\/)\.env|\.(t|j)sx?$|\.ya?ml$/.test(f));
    for (const rel of targets) {
        for (const line of read(workdir, rel).split('\n'))
            if (SECRET_RE.test(line) && /[=:]/.test(line))
                n++;
    }
    return n;
}

;// CONCATENATED MODULE: ./src/report/deep-report.ts



const SKIP = new Set(['node_modules', '.git', 'dist', '.next', 'coverage']);
function listRepoFiles(workdir) {
    const out = [];
    const walk = (dir) => {
        let entries;
        try {
            entries = (0,external_node_fs_.readdirSync)(dir);
        }
        catch {
            return;
        }
        for (const e of entries) {
            if (SKIP.has(e))
                continue;
            const full = (0,external_node_path_.join)(dir, e);
            let st;
            try {
                st = (0,external_node_fs_.statSync)(full);
            }
            catch {
                continue;
            }
            if (st.isDirectory())
                walk(full);
            else
                out.push((0,external_node_path_.relative)(workdir, full));
        }
    };
    walk(workdir);
    return out;
}
function readDeps(workdir) {
    try {
        const pkg = JSON.parse((0,external_node_fs_.readFileSync)((0,external_node_path_.join)(workdir, 'package.json'), 'utf8'));
        return Object.entries(pkg.dependencies ?? {}).map(([name, version]) => ({ name, version }));
    }
    catch {
        return [];
    }
}
function buildDeepManifest(workdir) {
    const files = listRepoFiles(workdir);
    const deps = readDeps(workdir);
    const pkgMap = Object.fromEntries(deps.map((d) => [d.name, d.version]));
    const routeDetails = collectRoutes(workdir, files);
    const authFlow = collectAuthFlow(workdir, files);
    const dataSinks = collectDataSinks(workdir, files);
    return {
        stack: detectStack(files, pkgMap),
        routes: routeDetails.map((r) => r.path),
        deps,
        authHints: authFlow ? [authFlow] : [],
        secretsCount: countSecrets(workdir, files),
        ...(routeDetails.length ? { routeDetails } : {}),
        ...(authFlow ? { authFlow } : {}),
        ...(dataSinks.length ? { dataSinks } : {}),
    };
}


/***/ })

};

//# sourceMappingURL=689.index.js.map