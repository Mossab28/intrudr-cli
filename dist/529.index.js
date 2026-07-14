export const id = 529;
export const ids = [529];
export const modules = {

/***/ 6031:
/***/ ((__unused_webpack_module, __webpack_exports__, __webpack_require__) => {

/* harmony export */ __webpack_require__.d(__webpack_exports__, {
/* harmony export */   E: () => (/* binding */ secureLoop),
/* harmony export */   L: () => (/* binding */ BudgetExceeded)
/* harmony export */ });
class BudgetExceeded extends Error {
    constructor(m) { super(m); this.name = 'BudgetExceeded'; }
}
async function secureLoop(d) {
    const emit = d.emit ?? (() => { });
    const maxRounds = d.maxRounds ?? 3;
    let spent = 0;
    const guard = () => { if (spent >= d.budgetTokens)
        throw new BudgetExceeded(`Token budget ${d.budgetTokens} reached — stopping to protect your allowance.`); };
    emit({ phase: 'report', message: 'Building deep local report…' });
    const manifest = d.buildManifest(d.workdir);
    let patched = 0;
    let lastFindings = [];
    for (let round = 0; round < maxRounds; round++) {
        emit({ phase: 'scan', message: `Round ${round + 1}: submitting grey-box scan…` });
        const sub = await d.submit({ apiUrl: d.config.apiUrl, apiKey: d.config.apiKey, target: d.target, depth: d.depth, manifest });
        const result = await d.poll({ apiUrl: d.config.apiUrl, apiKey: d.config.apiKey, id: sub.id }, {});
        lastFindings = result.findings;
        if (result.failed) {
            emit({ phase: 'done', message: `Scan failed on the engine: ${result.reportUrl}` });
            break;
        }
        if (result.findings.length === 0) {
            emit({ phase: 'done', message: 'No findings — target is clean.' });
            return { patched, remaining: 0, secured: true };
        }
        let appliedThisRound = 0;
        for (const finding of result.findings) {
            guard();
            emit({ phase: 'map', message: `Mapping: ${finding.title}`, finding });
            const mapping = await d.map({ workdir: d.workdir, config: d.config, finding, grep: (await Promise.resolve(/* import() */).then(__webpack_require__.bind(__webpack_require__, 5386))).grepTool, call: (await Promise.resolve(/* import() */).then(__webpack_require__.bind(__webpack_require__, 7085))).callAgentLLM });
            if (!mapping.confident || !mapping.file) {
                emit({ phase: 'map', message: `Skipped (no confident source mapping): ${finding.title}`, finding });
                continue;
            }
            guard();
            emit({ phase: 'patch', message: `Patching ${mapping.file}`, finding, mapping });
            const patch = await d.patch({ workdir: d.workdir, config: d.config, finding, mapping, read: (await Promise.resolve(/* import() */).then(__webpack_require__.bind(__webpack_require__, 5386))).readFileTool, call: (await Promise.resolve(/* import() */).then(__webpack_require__.bind(__webpack_require__, 7085))).callAgentLLM });
            emit({ phase: 'checkpoint', message: `Review patch for ${mapping.file}`, patch, finding });
            const ok = await d.approve(patch);
            if (!ok) {
                emit({ phase: 'checkpoint', message: `Rejected: ${mapping.file}`, patch });
                continue;
            }
            d.apply(d.workdir, patch.path, patch.newContent);
            patched++;
            appliedThisRound++;
            emit({ phase: 'apply', message: `Applied ${patch.path}`, patch });
        }
        if (appliedThisRound === 0) {
            emit({ phase: 'done', message: 'No further patches applied this round.' });
            break;
        }
        emit({ phase: 'verify', message: 'Deploy your changes, then re-scanning to verify…' });
    }
    return { patched, remaining: lastFindings.length, secured: lastFindings.length === 0 };
}


/***/ }),

/***/ 2727:
/***/ ((__unused_webpack_module, __webpack_exports__, __webpack_require__) => {

/* harmony export */ __webpack_require__.d(__webpack_exports__, {
/* harmony export */   _l: () => (/* binding */ mapFinding)
/* harmony export */ });
/* unused harmony exports deriveGrepTerms, buildMapPrompt, parseMapping */
const STOP = new Set(['api', 'the', 'in', 'of', 'and', 'a', 'to', 'is', 'on', 'for', 'with', 'http', 'https', 'www']);
function deriveGrepTerms(finding) {
    const terms = new Set();
    if (finding.affectedUrl) {
        try {
            const u = new URL(finding.affectedUrl);
            for (const seg of u.pathname.split('/'))
                if (seg && !STOP.has(seg.toLowerCase()))
                    terms.add(seg);
            for (const [k] of u.searchParams)
                terms.add(k);
        }
        catch { /* not a URL */ }
    }
    for (const w of finding.title.toLowerCase().split(/[^\w]+/))
        if (w.length > 2 && !STOP.has(w))
            terms.add(w);
    return [...terms].slice(0, 8);
}
function buildMapPrompt(finding, evidence) {
    const system = 'You are a security engineer mapping an external pentest finding to the exact source location. Reply with ONLY a JSON object: {"file":string,"line":number|null,"symbol":string|null,"rationale":string,"confident":boolean}. Base your answer strictly on the provided evidence snippets. If nothing matches, set confident=false and file to your best guess or "".';
    const ev = evidence.map((e) => `- ${e.path}:${e.line}  ${e.text}`).join('\n') || '(no local matches found)';
    const prompt = `FINDING\nseverity: ${finding.severity}\ntitle: ${finding.title}\nurl: ${finding.affectedUrl ?? 'n/a'}\nremediation hint: ${finding.remediation ?? 'n/a'}\n\nLOCAL EVIDENCE (grep hits, snippets only)\n${ev}\n\nReturn the JSON mapping now.`;
    return { system, prompt };
}
function parseMapping(text) {
    const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/);
    const raw = (fenced ? fenced[1] : text).trim();
    const start = raw.indexOf('{'), end = raw.lastIndexOf('}');
    const json = start >= 0 && end > start ? raw.slice(start, end + 1) : raw;
    const o = JSON.parse(json);
    return { file: String(o.file ?? ''), line: typeof o.line === 'number' ? o.line : null, symbol: o.symbol ? String(o.symbol) : undefined, rationale: String(o.rationale ?? ''), confident: o.confident === true };
}
async function mapFinding(deps) {
    const terms = deriveGrepTerms(deps.finding);
    const evidence = [];
    for (const t of terms) {
        for (const h of deps.grep(deps.workdir, t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), { maxHits: 5 }))
            evidence.push(h);
    }
    const seen = new Set();
    const uniq = evidence.filter((e) => { const k = `${e.path}:${e.line}`; if (seen.has(k))
        return false; seen.add(k); return true; }).slice(0, 20);
    const { system, prompt } = buildMapPrompt(deps.finding, uniq);
    deps.log?.(`Mapping "${deps.finding.title}" (${uniq.length} evidence lines)…`);
    const res = await deps.call({ apiUrl: deps.config.apiUrl, apiKey: deps.config.apiKey, prompt, system, operation: 'agent.map' }, undefined);
    return parseMapping(res.text);
}


/***/ }),

/***/ 7871:
/***/ ((__unused_webpack_module, __webpack_exports__, __webpack_require__) => {

/* harmony export */ __webpack_require__.d(__webpack_exports__, {
/* harmony export */   OO: () => (/* binding */ generatePatch)
/* harmony export */ });
/* unused harmony exports buildPatchPrompt, parsePatchReply, computeDiff */
/* harmony import */ var diff__WEBPACK_IMPORTED_MODULE_0__ = __webpack_require__(8215);

function buildPatchPrompt(finding, mapping, file) {
    const system = 'You are a senior security engineer writing a minimal, correct fix. Reply with ONLY a JSON object: {"newContent":string,"explanation":string}. newContent is the ENTIRE file with the vulnerability fixed and nothing else changed. Keep the existing style. Do not add comments explaining the fix. Do not touch unrelated code.';
    const prompt = `FINDING\nseverity: ${finding.severity}\ntitle: ${finding.title}\nremediation hint: ${finding.remediation ?? 'n/a'}\n\nRESPONSIBLE LOCATION\n${mapping.file}:${mapping.line ?? '?'} — ${mapping.rationale}\n\nCURRENT FILE (${file.path})\n\`\`\`\n${file.content}\n\`\`\`\n\nReturn the JSON with the fully fixed file now.`;
    return { system, prompt };
}
function parsePatchReply(text) {
    const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/);
    const raw = (fenced ? fenced[1] : text).trim();
    const start = raw.indexOf('{'), end = raw.lastIndexOf('}');
    const json = start >= 0 && end > start ? raw.slice(start, end + 1) : raw;
    const o = JSON.parse(json);
    return { newContent: String(o.newContent ?? ''), explanation: String(o.explanation ?? '') };
}
function computeDiff(path, oldContent, newContent) {
    return (0,diff__WEBPACK_IMPORTED_MODULE_0__/* .createPatch */ .B8)(path, oldContent, newContent, 'before', 'after');
}
async function generatePatch(deps) {
    const file = deps.read(deps.workdir, deps.mapping.file);
    const { system, prompt } = buildPatchPrompt(deps.finding, deps.mapping, file);
    deps.log?.(`Generating patch for ${deps.mapping.file}…`);
    const res = await deps.call({ apiUrl: deps.config.apiUrl, apiKey: deps.config.apiKey, prompt, system, operation: 'agent.patch' }, undefined);
    const { newContent, explanation } = parsePatchReply(res.text);
    if (!newContent.trim())
        throw new Error('Gateway returned an empty patch.');
    return { path: deps.mapping.file, oldContent: file.content, newContent, diff: computeDiff(deps.mapping.file, file.content, newContent), explanation };
}


/***/ }),

/***/ 5386:
/***/ ((__unused_webpack_module, __webpack_exports__, __webpack_require__) => {

__webpack_require__.r(__webpack_exports__);
/* harmony export */ __webpack_require__.d(__webpack_exports__, {
/* harmony export */   ToolError: () => (/* binding */ ToolError),
/* harmony export */   applyEdit: () => (/* binding */ applyEdit),
/* harmony export */   grepTool: () => (/* binding */ grepTool),
/* harmony export */   readFileTool: () => (/* binding */ readFileTool),
/* harmony export */   safeResolve: () => (/* binding */ safeResolve)
/* harmony export */ });
/* harmony import */ var node_fs__WEBPACK_IMPORTED_MODULE_0__ = __webpack_require__(3024);
/* harmony import */ var node_fs__WEBPACK_IMPORTED_MODULE_0___default = /*#__PURE__*/__webpack_require__.n(node_fs__WEBPACK_IMPORTED_MODULE_0__);
/* harmony import */ var node_path__WEBPACK_IMPORTED_MODULE_1__ = __webpack_require__(6760);
/* harmony import */ var node_path__WEBPACK_IMPORTED_MODULE_1___default = /*#__PURE__*/__webpack_require__.n(node_path__WEBPACK_IMPORTED_MODULE_1__);


class ToolError extends Error {
    constructor(m) { super(m); this.name = 'ToolError'; }
}
const SKIP = new Set(['node_modules', '.git', 'dist', '.next', 'coverage']);
function safeResolve(workdir, rel) {
    if ((0,node_path__WEBPACK_IMPORTED_MODULE_1__.isAbsolute)(rel))
        throw new ToolError(`Absolute paths not allowed: ${rel}`);
    const abs = (0,node_path__WEBPACK_IMPORTED_MODULE_1__.resolve)(workdir, rel);
    const rp = (0,node_path__WEBPACK_IMPORTED_MODULE_1__.relative)(workdir, abs);
    if (rp.startsWith('..') || (0,node_path__WEBPACK_IMPORTED_MODULE_1__.isAbsolute)(rp))
        throw new ToolError(`Path escapes repo: ${rel}`);
    return abs;
}
function readFileTool(workdir, rel, maxBytes = 200_000) {
    const abs = safeResolve(workdir, rel);
    const content = (0,node_fs__WEBPACK_IMPORTED_MODULE_0__.readFileSync)(abs, 'utf8').slice(0, maxBytes);
    return { path: rel, content };
}
function applyEdit(workdir, rel, newContent) {
    const abs = safeResolve(workdir, rel);
    (0,node_fs__WEBPACK_IMPORTED_MODULE_0__.writeFileSync)(abs, newContent);
}
function grepTool(workdir, pattern, opts = {}) {
    const re = new RegExp(pattern);
    const maxHits = opts.maxHits ?? 100;
    const hits = [];
    const walk = (dir) => {
        if (hits.length >= maxHits)
            return;
        let entries;
        try {
            entries = (0,node_fs__WEBPACK_IMPORTED_MODULE_0__.readdirSync)(dir);
        }
        catch {
            return;
        }
        for (const e of entries) {
            if (SKIP.has(e))
                continue;
            const full = (0,node_path__WEBPACK_IMPORTED_MODULE_1__.join)(dir, e);
            let st;
            try {
                st = (0,node_fs__WEBPACK_IMPORTED_MODULE_0__.statSync)(full);
            }
            catch {
                continue;
            }
            if (st.isDirectory()) {
                walk(full);
                continue;
            }
            const rel = (0,node_path__WEBPACK_IMPORTED_MODULE_1__.relative)(workdir, full);
            if (opts.glob && !opts.glob.test(rel))
                continue;
            if (!/\.(t|j)sx?$|\.py$|\.go$|\.rb$|\.env/.test(rel))
                continue;
            let content;
            try {
                content = (0,node_fs__WEBPACK_IMPORTED_MODULE_0__.readFileSync)(full, 'utf8');
            }
            catch {
                continue;
            }
            const lines = content.split('\n');
            for (let i = 0; i < lines.length; i++) {
                if (re.test(lines[i])) {
                    hits.push({ path: rel, line: i + 1, text: lines[i].trim().slice(0, 200) });
                    if (hits.length >= maxHits)
                        return;
                }
            }
        }
    };
    walk(workdir);
    return hits;
}


/***/ }),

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

/***/ 7529:
/***/ ((module, __webpack_exports__, __webpack_require__) => {

__webpack_require__.a(module, async (__webpack_handle_async_dependencies__, __webpack_async_result__) => { try {
__webpack_require__.r(__webpack_exports__);
/* harmony export */ __webpack_require__.d(__webpack_exports__, {
/* harmony export */   secure: () => (/* binding */ secure)
/* harmony export */ });
/* harmony import */ var react__WEBPACK_IMPORTED_MODULE_0__ = __webpack_require__(7919);
/* harmony import */ var react__WEBPACK_IMPORTED_MODULE_0___default = /*#__PURE__*/__webpack_require__.n(react__WEBPACK_IMPORTED_MODULE_0__);
/* harmony import */ var ink__WEBPACK_IMPORTED_MODULE_1__ = __webpack_require__(8518);
/* harmony import */ var _config__WEBPACK_IMPORTED_MODULE_2__ = __webpack_require__(2973);
/* harmony import */ var _report_deep_report__WEBPACK_IMPORTED_MODULE_3__ = __webpack_require__(8073);
/* harmony import */ var _api_client__WEBPACK_IMPORTED_MODULE_4__ = __webpack_require__(7085);
/* harmony import */ var _agent_map__WEBPACK_IMPORTED_MODULE_5__ = __webpack_require__(2727);
/* harmony import */ var _agent_patch__WEBPACK_IMPORTED_MODULE_6__ = __webpack_require__(7871);
/* harmony import */ var _agent_tools__WEBPACK_IMPORTED_MODULE_7__ = __webpack_require__(5386);
/* harmony import */ var _agent_loop__WEBPACK_IMPORTED_MODULE_8__ = __webpack_require__(6031);
/* harmony import */ var _tui_App__WEBPACK_IMPORTED_MODULE_9__ = __webpack_require__(3979);
var __webpack_async_dependencies__ = __webpack_handle_async_dependencies__([ink__WEBPACK_IMPORTED_MODULE_1__, _tui_App__WEBPACK_IMPORTED_MODULE_9__]);
([ink__WEBPACK_IMPORTED_MODULE_1__, _tui_App__WEBPACK_IMPORTED_MODULE_9__] = __webpack_async_dependencies__.then ? (await __webpack_async_dependencies__)() : __webpack_async_dependencies__);










async function secure(url, opts) {
    if (!url) {
        console.error('Usage: intrudr secure <url>');
        process.exitCode = 1;
        return;
    }
    let config;
    try {
        config = (0,_config__WEBPACK_IMPORTED_MODULE_2__/* .resolveConfig */ .pE)();
    }
    catch (e) {
        console.error(e.message);
        process.exitCode = 1;
        return;
    }
    const budgetTokens = Number(opts.budget) || 2_000_000;
    let spent = 0;
    const guardCost = (charged) => { spent += charged; if (spent >= budgetTokens)
        throw new _agent_loop__WEBPACK_IMPORTED_MODULE_8__/* .BudgetExceeded */ .L(`Token budget ${budgetTokens} reached.`); };
    // Wrap the gateway so every call accrues cost toward the session cap.
    const meteredCall = async (a, f) => { const r = await (0,_api_client__WEBPACK_IMPORTED_MODULE_4__.callAgentLLM)(a, f); guardCost(r.tokensCharged); return r; };
    const run = (approve, emit) => (0,_agent_loop__WEBPACK_IMPORTED_MODULE_8__/* .secureLoop */ .E)({
        workdir: process.cwd(), target: url, depth: opts.depth === 'full' ? 'full' : 'light', config, budgetTokens,
        buildManifest: _report_deep_report__WEBPACK_IMPORTED_MODULE_3__/* .buildDeepManifest */ .M1, submit: _api_client__WEBPACK_IMPORTED_MODULE_4__.submitScan, poll: _api_client__WEBPACK_IMPORTED_MODULE_4__.pollScan,
        map: (d) => (0,_agent_map__WEBPACK_IMPORTED_MODULE_5__/* .mapFinding */ ._l)({ ...d, grep: _agent_tools__WEBPACK_IMPORTED_MODULE_7__.grepTool, call: meteredCall }),
        patch: (d) => (0,_agent_patch__WEBPACK_IMPORTED_MODULE_6__/* .generatePatch */ .OO)({ ...d, read: _agent_tools__WEBPACK_IMPORTED_MODULE_7__.readFileTool, call: meteredCall }),
        apply: _agent_tools__WEBPACK_IMPORTED_MODULE_7__.applyEdit, approve, emit,
    });
    (0,ink__WEBPACK_IMPORTED_MODULE_1__/* .render */ .XX)(react__WEBPACK_IMPORTED_MODULE_0___default().createElement(_tui_App__WEBPACK_IMPORTED_MODULE_9__/* .App */ .q, { run }));
}

__webpack_async_result__();
} catch(e) { __webpack_async_result__(e); } });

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


/***/ }),

/***/ 3979:
/***/ ((module, __webpack_exports__, __webpack_require__) => {

__webpack_require__.a(module, async (__webpack_handle_async_dependencies__, __webpack_async_result__) => { try {
/* harmony export */ __webpack_require__.d(__webpack_exports__, {
/* harmony export */   q: () => (/* binding */ App)
/* harmony export */ });
/* harmony import */ var react_jsx_runtime__WEBPACK_IMPORTED_MODULE_0__ = __webpack_require__(6068);
/* harmony import */ var react__WEBPACK_IMPORTED_MODULE_1__ = __webpack_require__(7919);
/* harmony import */ var react__WEBPACK_IMPORTED_MODULE_1___default = /*#__PURE__*/__webpack_require__.n(react__WEBPACK_IMPORTED_MODULE_1__);
/* harmony import */ var ink__WEBPACK_IMPORTED_MODULE_2__ = __webpack_require__(8518);
/* harmony import */ var _render__WEBPACK_IMPORTED_MODULE_3__ = __webpack_require__(9408);
/* harmony import */ var _theme__WEBPACK_IMPORTED_MODULE_4__ = __webpack_require__(1711);
var __webpack_async_dependencies__ = __webpack_handle_async_dependencies__([ink__WEBPACK_IMPORTED_MODULE_2__]);
ink__WEBPACK_IMPORTED_MODULE_2__ = (__webpack_async_dependencies__.then ? (await __webpack_async_dependencies__)() : __webpack_async_dependencies__)[0];





function App({ run }) {
    const { exit } = (0,ink__WEBPACK_IMPORTED_MODULE_2__/* .useApp */ .nm)();
    const [log, setLog] = (0,react__WEBPACK_IMPORTED_MODULE_1__.useState)([]);
    const [phase, setPhase] = (0,react__WEBPACK_IMPORTED_MODULE_1__.useState)('report');
    const [pending, setPending] = (0,react__WEBPACK_IMPORTED_MODULE_1__.useState)(null);
    const [summary, setSummary] = (0,react__WEBPACK_IMPORTED_MODULE_1__.useState)(null);
    (0,ink__WEBPACK_IMPORTED_MODULE_2__/* .useInput */ .Ge)((input) => {
        if (!pending)
            return;
        if (input.toLowerCase() === 'y') {
            pending.resolve(true);
            setPending(null);
        }
        if (input.toLowerCase() === 'n') {
            pending.resolve(false);
            setPending(null);
        }
    });
    (0,react__WEBPACK_IMPORTED_MODULE_1__.useEffect)(() => {
        const emit = (e) => { setPhase(e.phase); setLog((l) => [...l.slice(-14), e.message]); };
        const approve = (patch) => new Promise((resolve) => setPending({ patch, resolve }));
        run(approve, emit)
            .then((r) => { setSummary(r.secured ? `SECURED — ${r.patched} patch(es) applied, 0 findings remain.` : `${r.patched} patch(es) applied, ${r.remaining} finding(s) remain. Deploy + re-run to continue.`); })
            .catch((err) => setSummary(`Stopped: ${err.message}`))
            .finally(() => setTimeout(() => exit(), 50));
    }, []);
    return ((0,react_jsx_runtime__WEBPACK_IMPORTED_MODULE_0__.jsxs)(ink__WEBPACK_IMPORTED_MODULE_2__/* .Box */ .az, { flexDirection: "column", children: [(0,react_jsx_runtime__WEBPACK_IMPORTED_MODULE_0__.jsx)(ink__WEBPACK_IMPORTED_MODULE_2__/* .Text */ .EY, { color: _theme__WEBPACK_IMPORTED_MODULE_4__/* .THEME */ .C.accent, children: "\u259A IntrudR \u2014 securing your app" }), (0,react_jsx_runtime__WEBPACK_IMPORTED_MODULE_0__.jsx)(ink__WEBPACK_IMPORTED_MODULE_2__/* .Text */ .EY, { color: _theme__WEBPACK_IMPORTED_MODULE_4__/* .THEME */ .C.dim, children: (0,_render__WEBPACK_IMPORTED_MODULE_3__/* .phaseCursor */ .gS)(phase) }), (0,react_jsx_runtime__WEBPACK_IMPORTED_MODULE_0__.jsx)(ink__WEBPACK_IMPORTED_MODULE_2__/* .Box */ .az, { flexDirection: "column", marginTop: 1, children: log.map((l, i) => (0,react_jsx_runtime__WEBPACK_IMPORTED_MODULE_0__.jsxs)(ink__WEBPACK_IMPORTED_MODULE_2__/* .Text */ .EY, { color: "white", children: ["  ", l] }, i)) }), pending && ((0,react_jsx_runtime__WEBPACK_IMPORTED_MODULE_0__.jsxs)(ink__WEBPACK_IMPORTED_MODULE_2__/* .Box */ .az, { flexDirection: "column", marginTop: 1, borderStyle: "round", borderColor: _theme__WEBPACK_IMPORTED_MODULE_4__/* .THEME */ .C.accent, paddingX: 1, children: [(0,react_jsx_runtime__WEBPACK_IMPORTED_MODULE_0__.jsxs)(ink__WEBPACK_IMPORTED_MODULE_2__/* .Text */ .EY, { color: _theme__WEBPACK_IMPORTED_MODULE_4__/* .THEME */ .C.accent, children: ["Patch: ", pending.patch.path] }), (0,react_jsx_runtime__WEBPACK_IMPORTED_MODULE_0__.jsx)(ink__WEBPACK_IMPORTED_MODULE_2__/* .Text */ .EY, { color: _theme__WEBPACK_IMPORTED_MODULE_4__/* .THEME */ .C.dim, children: pending.patch.explanation }), (0,_render__WEBPACK_IMPORTED_MODULE_3__/* .colorizeDiff */ .Dj)(pending.patch.diff).slice(0, 40).map((p, i) => (0,react_jsx_runtime__WEBPACK_IMPORTED_MODULE_0__.jsx)(ink__WEBPACK_IMPORTED_MODULE_2__/* .Text */ .EY, { color: p.color, children: p.text }, i)), (0,react_jsx_runtime__WEBPACK_IMPORTED_MODULE_0__.jsx)(ink__WEBPACK_IMPORTED_MODULE_2__/* .Text */ .EY, { color: _theme__WEBPACK_IMPORTED_MODULE_4__/* .THEME */ .C.accent, children: "Apply this patch? [y/n]" })] })), summary && (0,react_jsx_runtime__WEBPACK_IMPORTED_MODULE_0__.jsx)(ink__WEBPACK_IMPORTED_MODULE_2__/* .Text */ .EY, { color: (0,_render__WEBPACK_IMPORTED_MODULE_3__/* .severityColor */ .xu)('info'), children: '\n' + summary })] }));
}

__webpack_async_result__();
} catch(e) { __webpack_async_result__(e); } });

/***/ }),

/***/ 9408:
/***/ ((__unused_webpack_module, __webpack_exports__, __webpack_require__) => {

/* harmony export */ __webpack_require__.d(__webpack_exports__, {
/* harmony export */   Dj: () => (/* binding */ colorizeDiff),
/* harmony export */   Jd: () => (/* binding */ findingsMatrixRows),
/* harmony export */   gS: () => (/* binding */ phaseCursor),
/* harmony export */   xu: () => (/* binding */ severityColor)
/* harmony export */ });
/* harmony import */ var _theme__WEBPACK_IMPORTED_MODULE_0__ = __webpack_require__(1711);

const ORDER = ['critical', 'high', 'medium', 'low', 'info'];
function severityColor(s) { return _theme__WEBPACK_IMPORTED_MODULE_0__/* .THEME */ .C[s] ?? _theme__WEBPACK_IMPORTED_MODULE_0__/* .THEME */ .C.info; }
function findingsMatrixRows(findings) {
    const counts = new Map();
    for (const f of findings)
        counts.set(f.severity, (counts.get(f.severity) ?? 0) + 1);
    return ORDER.filter((s) => counts.has(s)).map((s) => ({ severity: s, count: counts.get(s) }));
}
const PHASES = ['report', 'scan', 'map', 'patch', 'checkpoint', 'apply', 'verify', 'done'];
function phaseCursor(current) {
    return PHASES.map((p) => (p === current ? `▸ ${p}` : p)).join(' ─ ');
}
function colorizeDiff(diff) {
    return diff.split('\n').filter((l) => l.length > 0).map((line) => {
        if (line.startsWith('+++') || line.startsWith('---'))
            return { text: line, color: 'gray' };
        if (line.startsWith('@@'))
            return { text: line, color: 'cyan' };
        if (line.startsWith('+'))
            return { text: line, color: 'green' };
        if (line.startsWith('-'))
            return { text: line, color: 'red' };
        return { text: line, color: 'white' };
    });
}


/***/ }),

/***/ 1711:
/***/ ((__unused_webpack_module, __webpack_exports__, __webpack_require__) => {

/* harmony export */ __webpack_require__.d(__webpack_exports__, {
/* harmony export */   C: () => (/* binding */ THEME)
/* harmony export */ });
const THEME = { bg: '#06080A', accent: '#00F0C0', dim: '#5B6670', critical: '#FF3B6B', high: '#FF8A3D', medium: '#FFD23F', low: '#4EA8FF', info: '#8A93A0' };


/***/ })

};

//# sourceMappingURL=529.index.js.map