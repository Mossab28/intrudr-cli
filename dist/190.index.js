export const id = 190;
export const ids = [190];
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

/***/ 8190:
/***/ ((__unused_webpack_module, __webpack_exports__, __webpack_require__) => {

__webpack_require__.r(__webpack_exports__);
/* harmony export */ __webpack_require__.d(__webpack_exports__, {
/* harmony export */   status: () => (/* binding */ status)
/* harmony export */ });
/* harmony import */ var _config__WEBPACK_IMPORTED_MODULE_0__ = __webpack_require__(2973);
/* harmony import */ var _api_client__WEBPACK_IMPORTED_MODULE_1__ = __webpack_require__(7085);
/* harmony import */ var _tui_render__WEBPACK_IMPORTED_MODULE_2__ = __webpack_require__(9408);



async function status(scanId) {
    try {
        const config = (0,_config__WEBPACK_IMPORTED_MODULE_0__/* .resolveConfig */ .pE)();
        const r = await (0,_api_client__WEBPACK_IMPORTED_MODULE_1__.pollScan)({ apiUrl: config.apiUrl, apiKey: config.apiKey, id: scanId }, { timeoutMs: 1, sleep: async () => { } });
        console.log(`Scan ${scanId} — status via war room`);
        console.log(`Risk score: ${r.riskScore ?? 'n/a'}`);
        for (const row of (0,_tui_render__WEBPACK_IMPORTED_MODULE_2__/* .findingsMatrixRows */ .Jd)(r.findings))
            console.log(`  ${row.severity.toUpperCase().padEnd(9)} ${row.count}`);
        console.log(`Report: ${r.reportUrl}`);
        void _tui_render__WEBPACK_IMPORTED_MODULE_2__/* .severityColor */ .xu; // reserved for a future colored TUI status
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

//# sourceMappingURL=190.index.js.map