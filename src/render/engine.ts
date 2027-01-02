type DataMap = Record<string, unknown>;

export interface RenderOptions {
    /** Render all interpolated values without HTML escaping. Default: false */
    allowHtml?: boolean;
    /** @deprecated Use allowHtml. */
    escapeHtml?: boolean;
}

type AstNode =
    | { type: "text"; value: string }
    | { type: "expr"; path: string[]; raw: boolean }
    | {
        type: "if";
        branches: Array<{ path: string[] | null; body: AstNode[] }>; // null path = #else
    }
    | {
        type: "forEach";
        path: string[];
        alias: string;
        body: AstNode[];
    }
    | {
        type: "switch";
        path: string[];
        cases: Array<{ match: string | null; body: AstNode[] }>; // null match = #default
    }
    | {
        type: "fallback";
        path: string[];
        body: AstNode[];
    };

const isRecord = (val: unknown): val is DataMap =>
    typeof val === "object" && val !== null && !Array.isArray(val);

const hasOwn = (obj: DataMap, key: string): boolean =>
    Object.prototype.hasOwnProperty.call(obj, key);

const escapeHtml = (input: string): string =>
    input
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#39;");

const sanitizeUrlValue = (val: string): string => {
    const trimmed = val.trim().toLowerCase();
    if (trimmed.startsWith("javascript:") || trimmed.startsWith("data:text/html")) {
        return "#blocked";
    }
    return val;
};

const isEmptyForFallback = (val: unknown): boolean => {
    if (val === undefined || val === null) return true;
    if (typeof val === "string") return val.trim().length === 0;
    if (Array.isArray(val)) return val.length === 0;
    return false;
};

const toRawString = (val: unknown): string => {
    if (val === undefined || val === null) return "";
    if (typeof val === "object") {
        try {
            return JSON.stringify(val) ?? "";
        } catch {
            return "";
        }
    }
    return String(val);
};

const parsePath = (raw: string): string[] =>
    raw
        .split(":")
        .map((s) => s.trim())
        .filter(Boolean);

/**
 * Resolves a colon path across scoped layers (top-most scope wins),
 * applying the `raysite` root prefix rule and case-insensitive fallback.
 */
const resolvePath = (path: string[], scopes: DataMap[]): unknown => {
    if (!path.length || !scopes.length) return undefined;

    for (let s = scopes.length - 1; s >= 0; s--) {
        const scope = scopes[s];
        if (!isRecord(scope)) continue;

        const keys = [...path];
        if (s === 0 && !hasOwn(scope, keys[0]) && keys[0].toLowerCase() === "raysite") {
            keys.shift();
        }
        if (!keys.length) continue;

        let current: unknown = scope;
        let found = true;

        for (const key of keys) {
            if (!isRecord(current)) {
                found = false;
                break;
            }
            const exact = hasOwn(current, key) ? key : undefined;
            const lower = key.toLowerCase();
            const matched =
                exact ??
                Object.keys(current).find((k) => hasOwn(current as DataMap, k) && k.toLowerCase() === lower);

            if (!matched || !hasOwn(current, matched)) {
                found = false;
                break;
            }
            current = current[matched];
        }

        if (found) return current;
    }

    return undefined;
};

// --- Lightweight Parser ---

const TOKEN_RE = /\{\{([\s\S]*?)\}\}/g;

const parseNodes = (
    input: string,
    startIndex = 0,
    stopTags: string[] = []
): { nodes: AstNode[]; nextIndex: number; closedBy: string | null } => {
    const nodes: AstNode[] = [];
    let cursor = startIndex;
    TOKEN_RE.lastIndex = startIndex;

    while (true) {
        const match = TOKEN_RE.exec(input);
        if (!match) {
            if (cursor < input.length) {
                nodes.push({ type: "text", value: input.slice(cursor) });
            }
            return { nodes, nextIndex: input.length, closedBy: null };
        }

        const matchStart = match.index;
        const rawInner = match[1].trim();

        // Disallow nested interpolation like {{a:{{b}}}}
        if (rawInner.includes("{{") || rawInner.includes("}}")) {
            throw new Error(`Nested interpolation is not allowed: {{${rawInner}}}`);
        }

        if (matchStart > cursor) {
            nodes.push({ type: "text", value: input.slice(cursor, matchStart) });
        }
        cursor = TOKEN_RE.lastIndex;

        if (rawInner.startsWith("#")) {
            const directive = rawInner.slice(1).trim();

            if (directive === "end") {
                return { nodes, nextIndex: cursor, closedBy: "end" };
            }

            const tagName = directive.split(/[\s(]/)[0];
            if (stopTags.includes(tagName)) {
                // Rewind cursor so parent block consumes this continuation tag
                cursor = matchStart;
                return { nodes, nextIndex: cursor, closedBy: directive };
            }

            if (tagName === "if") {
                const condMatch = directive.match(/^if\s*\(([^)]+)\)$/);
                if (!condMatch) throw new Error(`Invalid #if syntax: {{${rawInner}}}`);

                const branches: Array<{ path: string[] | null; body: AstNode[] }> = [];
                let currentPath: string[] | null = parsePath(condMatch[1]);
                let pos = cursor;

                while (true) {
                    const block = parseNodes(input, pos, ["elseIf", "else"]);
                    branches.push({ path: currentPath, body: block.nodes });
                    pos = block.nextIndex;
                    TOKEN_RE.lastIndex = pos;

                    if (block.closedBy === "end") {
                        cursor = pos;
                        break;
                    }

                    if (!block.closedBy) {
                        throw new Error(`Unclosed {{#if}} block`);
                    }

                    const nextMatch = TOKEN_RE.exec(input);
                    if (!nextMatch) throw new Error(`Unclosed {{#if}} block`);
                    cursor = TOKEN_RE.lastIndex;
                    pos = cursor;

                    const nextDir = nextMatch[1].trim().slice(1).trim();
                    const elseIfMatch = nextDir.match(/^elseIf\s*\(([^)]+)\)$/);
                    if (elseIfMatch) {
                        currentPath = parsePath(elseIfMatch[1]);
                    } else if (/^else(?:\s*\([^)]*\))?$/.test(nextDir)) {
                        currentPath = null;
                    } else {
                        throw new Error(`Invalid #if branch: {{${nextMatch[1]}}}`);
                    }
                }

                nodes.push({ type: "if", branches });
            } else if (tagName === "forEach") {
                const loopMatch = directive.match(/^forEach\s*\(([^)]+)\)\s+as\s+\(([^)]+)\)$/);
                if (!loopMatch) throw new Error(`Invalid #forEach syntax: {{${rawInner}}}`);

                const bodyRes = parseNodes(input, cursor, []);
                if (bodyRes.closedBy !== "end") throw new Error(`Unclosed {{#forEach}} block`);
                cursor = bodyRes.nextIndex;

                nodes.push({
                    type: "forEach",
                    path: parsePath(loopMatch[1]),
                    alias: loopMatch[2].trim(),
                    body: bodyRes.nodes,
                });
            } else if (tagName === "switch") {
                const swMatch = directive.match(/^switch\s*\(([^)]+)\)\s+case\s*\(([^)]*)\)$/);
                if (!swMatch) throw new Error(`Invalid #switch syntax: {{${rawInner}}}`);

                const cases: Array<{ match: string | null; body: AstNode[] }> = [];
                let currentCase: string | null = swMatch[2].trim();
                let pos = cursor;

                while (true) {
                    const block = parseNodes(input, pos, ["case", "default"]);
                    cases.push({ match: currentCase, body: block.nodes });
                    pos = block.nextIndex;
                    TOKEN_RE.lastIndex = pos;

                    if (block.closedBy === "end") {
                        cursor = pos;
                        break;
                    }

                    if (!block.closedBy) throw new Error(`Unclosed {{#switch}} block`);

                    const nextMatch = TOKEN_RE.exec(input);
                    if (!nextMatch) throw new Error(`Unclosed {{#switch}} block`);
                    cursor = TOKEN_RE.lastIndex;
                    pos = cursor;

                    const nextDir = nextMatch[1].trim().slice(1).trim();
                    const caseMatch = nextDir.match(/^case\s*\(([^)]*)\)$/);
                    if (caseMatch) {
                        currentCase = caseMatch[1].trim();
                    } else if (/^default(?:\s*\([^)]*\))?$/.test(nextDir)) {
                        currentCase = null;
                    } else {
                        throw new Error(`Invalid #switch branch: {{${nextMatch[1]}}}`);
                    }
                }

                nodes.push({ type: "switch", path: parsePath(swMatch[1]), cases });
            } else if (tagName === "fallback") {
                const fbMatch = directive.match(/^fallback\s*\(([^)]+)\)$/);
                if (!fbMatch) throw new Error(`Invalid #fallback syntax: {{${rawInner}}}`);

                const bodyRes = parseNodes(input, cursor, []);
                if (bodyRes.closedBy !== "end") throw new Error(`Unclosed {{#fallback}} block`);
                cursor = bodyRes.nextIndex;

                nodes.push({
                    type: "fallback",
                    path: parsePath(fbMatch[1]),
                    body: bodyRes.nodes,
                });
            } else {
                throw new Error(`Unknown directive: {{${rawInner}}}`);
            }
        } else {
            const segments = parsePath(rawInner);
            const isRaw = segments.length > 1 && segments[segments.length - 1].toLowerCase() === "raw";
            const path = isRaw ? segments.slice(0, -1) : segments;
            nodes.push({ type: "expr", path, raw: isRaw });
        }
    }
};

// --- Safe Evaluator ---

const formatOutput = (val: unknown, raw: boolean, allowHtml: boolean): string => {
    let text = toRawString(val);
    if (raw) return text;
    text = sanitizeUrlValue(text);
    return allowHtml ? text : escapeHtml(text);
};

const evalNodes = (nodes: AstNode[], scopes: DataMap[], allowHtml: boolean): string => {
    let out = "";

    for (const node of nodes) {
        switch (node.type) {
            case "text":
                out += node.value;
                break;

            case "expr": {
                const val = resolvePath(node.path, scopes);
                out += formatOutput(val, node.raw, allowHtml);
                break;
            }

            case "if": {
                for (const branch of node.branches) {
                    const matched =
                        branch.path === null ? true : Boolean(resolvePath(branch.path, scopes));
                    if (matched) {
                        out += evalNodes(branch.body, scopes, allowHtml);
                        break;
                    }
                }
                break;
            }

            case "forEach": {
                const list = resolvePath(node.path, scopes);
                if (Array.isArray(list)) {
                    for (const item of list) {
                        const loopScope: DataMap = { [node.alias]: item };
                        out += evalNodes(node.body, [...scopes, loopScope], allowHtml);
                    }
                }
                break;
            }

            case "switch": {
                const targetVal = resolvePath(node.path, scopes);
                const targetStr = targetVal == null ? "" : String(targetVal).trim();

                for (const c of node.cases) {
                    const isMatch = c.match === null ? true : targetStr === c.match;
                    if (isMatch) {
                        out += evalNodes(c.body, scopes, allowHtml);
                        break;
                    }
                }
                break;
            }

            case "fallback": {
                const val = resolvePath(node.path, scopes);
                if (!isEmptyForFallback(val)) {
                    out += formatOutput(val, false, allowHtml);
                } else {
                    out += evalNodes(node.body, scopes, allowHtml);
                }
                break;
            }
        }
    }

    return out;
};

export const renderDynamicTemplate = (
    template: string,
    data: DataMap = {},
    options: RenderOptions = {}
): string => {
    if (typeof template !== "string" || !isRecord(data)) return "";
    const allowHtml = options.allowHtml ?? options.escapeHtml === false;
    const { nodes } = parseNodes(template, 0, []);
    return evalNodes(nodes, [data], allowHtml);
};

const renderEngine = (data: { template?: unknown } & DataMap, options?: RenderOptions): string => {
    if (!isRecord(data) || typeof data.template !== "string") return "";
    return renderDynamicTemplate(data.template, data, options);
};

export { renderEngine };
export default renderEngine;