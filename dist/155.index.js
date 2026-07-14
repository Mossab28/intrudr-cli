export const id = 155;
export const ids = [155];
export const modules = {

/***/ 7155:
/***/ ((__unused_webpack_module, __webpack_exports__, __webpack_require__) => {

__webpack_require__.r(__webpack_exports__);
/* harmony export */ __webpack_require__.d(__webpack_exports__, {
/* harmony export */   login: () => (/* binding */ login)
/* harmony export */ });
/* harmony import */ var node_readline_promises__WEBPACK_IMPORTED_MODULE_0__ = __webpack_require__(6848);
/* harmony import */ var node_readline_promises__WEBPACK_IMPORTED_MODULE_0___default = /*#__PURE__*/__webpack_require__.n(node_readline_promises__WEBPACK_IMPORTED_MODULE_0__);
/* harmony import */ var _config__WEBPACK_IMPORTED_MODULE_1__ = __webpack_require__(2973);


async function login(opts) {
    const rl = (0,node_readline_promises__WEBPACK_IMPORTED_MODULE_0__.createInterface)({ input: process.stdin, output: process.stdout });
    const apiKey = (await rl.question('IntrudR API key (from /settings/api-keys): ')).trim();
    rl.close();
    if (!apiKey) {
        console.error('No key entered. Aborting.');
        process.exitCode = 1;
        return;
    }
    const apiUrl = opts.apiUrl?.trim() || 'https://intrudr.io';
    (0,_config__WEBPACK_IMPORTED_MODULE_1__/* .saveConfig */ .ql)({ apiKey, apiUrl });
    console.log(`Saved to ${(0,_config__WEBPACK_IMPORTED_MODULE_1__/* .configPath */ .eQ)()}. You're ready — try: intrudr scan https://your-app.com`);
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


/***/ })

};

//# sourceMappingURL=155.index.js.map