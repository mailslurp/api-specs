// Build every MailSlurp Postman collection and environment into postman/.
//   node src/build.mjs [--spec path/to/openapi.json]
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { buildReference, publicOperations } from "./reference.mjs";
import { curatedBodies, curatedQuery } from "./reference-examples.mjs";
import { workflows } from "./workflows/index.mjs";
import { environment } from "./environment.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, "../../..");
const out = path.join(root, "postman");
const SPEC_URL = "https://api.mailslurp.com/v2/api-docs/";

async function loadSpec() {
  const i = process.argv.indexOf("--spec");
  if (i > 0) return JSON.parse(fs.readFileSync(process.argv[i + 1], "utf8"));
  const res = await fetch(SPEC_URL, { headers: { accept: "application/json" } });
  if (!res.ok) throw new Error(`Could not download ${SPEC_URL}: ${res.status}`);
  return res.json();
}

function write(rel, data) {
  const file = path.join(out, rel);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, JSON.stringify(data, null, 2) + "\n");
  return file;
}

const spec = await loadSpec();

// Curated keys must still name real operations.
const known = new Set();
for (const [p, item] of Object.entries(spec.paths)) for (const m of Object.keys(item)) known.add(`${m.toUpperCase()} ${p}`);
const stale = [...Object.keys(curatedBodies), ...Object.keys(curatedQuery)].filter((k) => !known.has(k));
if (stale.length) throw new Error(`Curated examples name operations that no longer exist:\n${stale.join("\n")}`);

const { collection, count } = buildReference(spec);
write("collections/mailslurp-api.postman_collection.json", collection);
console.log(`MailSlurp API: ${count} requests`);

// Public-only OpenAPI for Spec Hub and docs, filtered to the same operations.
const publicPaths = {};
for (const { path: p, method, op } of publicOperations(spec)) {
  publicPaths[p] ??= {};
  publicPaths[p][method] = op;
}
const publicSpec = { ...spec, paths: publicPaths };
publicSpec.info = { ...spec.info, title: "MailSlurp API", "x-generated-by": "mailslurp/api-specs tools/postman" };
fs.mkdirSync(path.join(root, "openapi"), { recursive: true });
fs.writeFileSync(path.join(root, "openapi", "mailslurp-public.json"), JSON.stringify(publicSpec, null, 2) + "\n");

for (const wf of workflows) {
  write(`collections/${wf.file}`, wf.collection);
  const countRequests = (items) => items.reduce((n, i) => n + (i.item ? countRequests(i.item) : 1), 0);
  const n = countRequests(wf.collection.item);
  console.log(`${wf.collection.info.name}: ${n} requests`);
}
write("environments/mailslurp.postman_environment.json", environment());
console.log(`Wrote ${out}`);
