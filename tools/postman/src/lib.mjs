// Shared helpers for building MailSlurp Postman collections (format v2.1).
import crypto from "node:crypto";

export const SCHEMA = "https://schema.getpostman.com/json/collection/v2.1.0/collection.json";
export const BASE_URL = "https://api.mailslurp.com";
export const ASSET_BASE = "https://raw.githubusercontent.com/mailslurp/api-specs/main/tools/postman/assets";
export const SIGNUP_URL = "https://app.mailslurp.com/sign-up/?utm_source=postman&utm_medium=collection";
export const API_KEY_URL = "https://app.mailslurp.com/account/api-keys/?utm_source=postman&utm_medium=collection";
export const DOCS_URL = "https://www.mailslurp.com/docs/?utm_source=postman&utm_medium=collection";

// Stable ids keep Postman from treating every rebuild as a new item, which preserves
// comments, forks and diffs between versions.
export function stableId(...parts) {
  const hash = crypto.createHash("sha1").update(parts.join("|")).digest("hex");
  return `${hash.slice(0, 8)}-${hash.slice(8, 12)}-4${hash.slice(13, 16)}-a${hash.slice(17, 20)}-${hash.slice(20, 32)}`;
}

export const collectionAuth = {
  type: "apikey",
  apikey: [
    { key: "key", value: "x-api-key", type: "string" },
    { key: "value", value: "{{apiKey}}", type: "string" },
    { key: "in", value: "header", type: "string" },
  ],
};

// Runs before every request. A missing key is the most common reason forked
// collections returned 401, so stop early with a message that says how to fix it.
export const apiKeyGuard = [
  "// MailSlurp collection setup check (runs before every request).",
  "const apiKey = pm.variables.get('apiKey');",
  "const usesMailSlurp = (pm.request.url.getHost() || '').indexOf('mailslurp.com') !== -1 || String(pm.request.url.toString()).indexOf('{{baseUrl}}') === 0;",
  "if (usesMailSlurp && (!apiKey || !apiKey.trim() || apiKey.indexOf('<') !== -1 || apiKey.indexOf('{{') !== -1)) {",
  "  throw new Error('Set the apiKey variable to your MailSlurp API key first. Create a free key at https://app.mailslurp.com/sign-up/ then paste it into the MailSlurp environment or the collection Variables tab.');",
  "}",
  "if (!pm.variables.get('baseUrl')) { pm.collectionVariables.set('baseUrl', 'https://api.mailslurp.com'); }",
];

// Runs after every request: explain auth failures in the test results.
export const authHint = [
  "if (pm.response.code === 401 || pm.response.code === 403) {",
  "  console.warn('MailSlurp rejected the API key for ' + pm.info.requestName + '. Check the apiKey variable, or create a key at https://app.mailslurp.com/account/api-keys/');",
  "}",
];

export function script(listen, lines) {
  return { listen, script: { type: "text/javascript", exec: Array.isArray(lines) ? lines : lines.split("\n") } };
}

export function variables(map) {
  return Object.entries(map).map(([key, value]) => {
    // Collection format v2.1 has no secret type; the MailSlurp environment marks apiKey secret.
    const v = { key, value: value ?? "", type: "string" };
    if (key === "apiKey") v.description = "Your MailSlurp API key. Set it in the MailSlurp environment (as a secret) or here.";
    return v;
  });
}

// Parse a path such as /inboxes/{inboxId}/emails into Postman URL parts.
export function url(path, query = [], { pathVars = {} } = {}) {
  const segments = path.replace(/^\//, "").split("/");
  const variable = [];
  const parts = segments.map((s) => {
    const m = s.match(/^\{(.+)\}$/);
    if (m) {
      const name = m[1];
      variable.push({ key: name, value: pathVars[name] ?? `{{${name}}}`, description: pathVars[`${name}__description`] });
      return `:${name}`;
    }
    return s;
  });
  const q = query.map((x) => ({
    key: x.key,
    value: x.value === undefined || x.value === null ? "" : String(x.value),
    ...(x.description ? { description: x.description } : {}),
    ...(x.disabled ? { disabled: true } : {}),
  }));
  const qs = q.filter((x) => !x.disabled).map((x) => `${x.key}=${x.value}`).join("&");
  return {
    raw: `{{baseUrl}}/${parts.join("/")}${qs ? `?${qs}` : ""}`,
    host: ["{{baseUrl}}"],
    path: parts,
    ...(q.length ? { query: q } : {}),
    ...(variable.length ? { variable: variable.map((v) => (v.description ? v : { key: v.key, value: v.value })) } : {}),
  };
}

export function jsonBody(obj) {
  return { mode: "raw", raw: typeof obj === "string" ? obj : JSON.stringify(obj, null, 2), options: { raw: { language: "json" } } };
}

// A request item. `tests` and `pre` are arrays of script lines.
export function request(name, method, path, opts = {}) {
  const headers = [...(opts.headers || [])];
  if (opts.body !== undefined && !headers.some((h) => h.key.toLowerCase() === "content-type")) {
    headers.push({ key: "Content-Type", value: opts.contentType || "application/json" });
  }
  if (!headers.some((h) => h.key.toLowerCase() === "accept")) headers.push({ key: "Accept", value: opts.accept || "application/json" });
  const item = {
    id: stableId(opts.idScope || "", name, method, path),
    name,
    request: {
      method,
      header: headers,
      url: opts.rawUrl ? opts.rawUrl : url(path, opts.query || [], { pathVars: opts.pathVars || {} }),
      ...(opts.description ? { description: opts.description } : {}),
    },
    response: opts.examples || [],
  };
  if (opts.body !== undefined) {
    item.request.body = opts.bodyRaw ? opts.bodyRaw : jsonBody(opts.body);
  }
  if (opts.auth) item.request.auth = opts.auth;
  const events = [];
  if (opts.pre?.length) events.push(script("prerequest", opts.pre));
  if (opts.tests?.length) events.push(script("test", opts.tests));
  if (events.length) item.event = events;
  if (opts.protocolProfileBehavior) item.protocolProfileBehavior = opts.protocolProfileBehavior;
  return item;
}

export function folder(name, items, description, opts = {}) {
  return {
    id: stableId(opts.idScope || "", "folder", name),
    name,
    ...(description ? { description } : {}),
    item: items,
  };
}

export function collection({ id, name, description, items, vars = {}, pre = [], tests = [], auth = collectionAuth }) {
  return {
    info: {
      ...(id ? { _postman_id: id } : {}),
      name,
      description,
      schema: SCHEMA,
    },
    auth,
    event: [script("prerequest", [...apiKeyGuard, ...pre]), script("test", [...authHint, ...tests])],
    variable: variables({ baseUrl: BASE_URL, apiKey: "", ...vars }),
    item: items,
  };
}

// Common test snippets ------------------------------------------------------

export const t = {
  status: (codes = [200]) => [
    `pm.test('Status is ${codes.join(" or ")}', function () {`,
    `  pm.expect(pm.response.code, pm.response.text().slice(0, 500)).to.be.oneOf(${JSON.stringify(codes)});`,
    `});`,
  ],
  ok: () => [
    "pm.test('Request succeeded', function () {",
    "  pm.expect(pm.response.code, pm.response.text().slice(0, 500)).to.be.within(200, 299);",
    "});",
  ],
  json: () => ["const body = pm.response.code < 300 && pm.response.text() ? pm.response.json() : {};"],
  save: (name, expr) => [`if (${expr} !== undefined && ${expr} !== null) { pm.collectionVariables.set('${name}', ${expr}); }`],
};

// Run the next named request (polling loops). Works in the Postman app, the Postman
// CLI and Newman.
export function next(name) {
  const target = name === null ? "null" : `'${name.replace(/'/g, "\\'")}'`;
  return `(pm.execution && pm.execution.setNextRequest ? pm.execution.setNextRequest(${target}) : postman.setNextRequest(${target}));`;
}

export function md(lines) {
  return lines.join("\n");
}
