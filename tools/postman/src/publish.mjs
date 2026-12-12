// Publish the built collections and environment to the public MailSlurp Postman workspace.
//   POSTMAN_API_KEY=... node src/publish.mjs [--dry-run] [file-filter]
// Existing collections are updated in place (keeping their forks, watchers and links);
// new ones are created in the workspace and recorded in postman/publish-map.json.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { writeWorkspaceReadme, workspaceAbout } from "./workspace.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, "../../..");
const mapFile = path.join(root, "postman", "publish-map.json");
const API = "https://api.getpostman.com";

const dryRun = process.argv.includes("--dry-run");
const filter = process.argv.slice(2).find((a) => !a.startsWith("--")) || "";

function apiKey() {
  if (process.env.POSTMAN_API_KEY) return process.env.POSTMAN_API_KEY.trim();
  const file = path.join(os.homedir(), ".config", "mailslurp", "postman", "api-key");
  if (fs.existsSync(file)) return fs.readFileSync(file, "utf8").trim();
  throw new Error("Set POSTMAN_API_KEY (a Postman API key for the mailslurp-api team).");
}

const key = dryRun ? "" : apiKey();

async function call(method, url, body) {
  if (dryRun) {
    console.log(`[dry run] ${method} ${url}`);
    return {};
  }
  for (let attempt = 1; ; attempt++) {
    const res = await fetch(API + url, {
      method,
      headers: { "X-Api-Key": key, "Content-Type": "application/json", Accept: "application/json" },
      body: body ? JSON.stringify(body) : undefined,
    });
    const text = await res.text();
    if (res.status === 429 && attempt < 5) {
      await new Promise((r) => setTimeout(r, 2000 * attempt));
      continue;
    }
    if (!res.ok) throw new Error(`${method} ${url} failed: ${res.status} ${text.slice(0, 500)}`);
    return text ? JSON.parse(text) : {};
  }
}

const map = JSON.parse(fs.readFileSync(mapFile, "utf8"));
const workspace = map.workspaceId;

for (const entry of map.collections) {
  if (!entry.file.includes(filter)) continue;
  const file = path.join(root, "postman", "collections", entry.file);
  const collection = JSON.parse(fs.readFileSync(file, "utf8"));
  if (entry.uid) {
    // The id part of the uid must match the collection's _postman_id for an update.
    collection.info._postman_id = entry.uid.split("-").slice(1).join("-");
    await call("PUT", `/collections/${entry.uid}`, { collection });
    console.log(`Updated ${collection.info.name} (${entry.uid})`);
  } else {
    delete collection.info._postman_id;
    const res = await call("POST", `/collections?workspace=${workspace}`, { collection });
    entry.uid = res.collection?.uid;
    console.log(`Created ${collection.info.name} (${entry.uid})`);
  }
}

if (!filter || "environment".includes(filter)) {
  const env = JSON.parse(fs.readFileSync(path.join(root, "postman", "environments", "mailslurp.postman_environment.json"), "utf8"));
  const environment = { name: env.name, values: env.values.map(({ key, value, type, enabled }) => ({ key, value, type, enabled })) };
  if (map.environment.uid) {
    await call("PUT", `/environments/${map.environment.uid}`, { environment });
    console.log(`Updated environment ${env.name}`);
  } else {
    const res = await call("POST", `/environments?workspace=${workspace}`, { environment });
    map.environment.uid = res.environment?.uid;
    console.log(`Created environment ${env.name} (${map.environment.uid})`);
  }
}

if (map.spec?.id && (!filter || "spec".includes(filter))) {
  const content = fs.readFileSync(path.join(root, map.spec.file), "utf8");
  await call("PATCH", `/specs/${map.spec.id}/files/index.json`, { content });
  console.log("Updated Spec Hub spec MailSlurp API");
}

if (!filter || "workspace".includes(filter)) {
  // Written after the collections so new collection links are in the README.
  const description = writeWorkspaceReadme(root, map);
  const current = dryRun ? {} : (await call("GET", `/workspaces/${workspace}`)).workspace;
  await call("PUT", `/workspaces/${workspace}`, { workspace: { name: current.name || "MailSlurp Email API", type: "public", description, about: workspaceAbout } });
  // The API's "type" also sets visibility: sending "team" makes the workspace private to the team.
  if (!dryRun) {
    const after = (await call("GET", `/workspaces/${workspace}`)).workspace;
    if (after.visibility !== "public") throw new Error(`Workspace visibility is ${after.visibility}; it must stay public.`);
  }
  console.log("Updated workspace README");
}

if (!dryRun) fs.writeFileSync(mapFile, JSON.stringify(map, null, 2) + "\n");
