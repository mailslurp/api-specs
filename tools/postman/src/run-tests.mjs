// Run workflow collections against the live API with Newman.
//   MAILSLURP_API_KEY=... node src/run-tests.mjs [file-filter]
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import newman from "newman";

const here = path.dirname(fileURLToPath(import.meta.url));
const dir = path.resolve(here, "../../../postman/collections");
const apiKey = process.env.MAILSLURP_API_KEY;
if (!apiKey) {
  console.error("Set MAILSLURP_API_KEY to a MailSlurp API key.");
  process.exit(2);
}
const filter = process.argv[2] || "";
const skip = (process.env.SKIP || "").split(",").filter(Boolean);
const files = fs
  .readdirSync(dir)
  .filter((f) => f.endsWith(".json") && f !== "mailslurp-api.postman_collection.json" && f.includes(filter) && !skip.some((s) => f.includes(s)));

const extra = Object.entries(process.env)
  .filter(([k]) => k.startsWith("PM_VAR_"))
  .map(([k, v]) => ({ key: k.slice(7), value: v }));

let failed = 0;
for (const file of files) {
  const summary = await new Promise((resolve, reject) =>
    newman.run(
      {
        collection: path.join(dir, file),
        // Run with the published environment, as users do, so environment variables that
        // shadow collection variables show up as failures here.
        environment: path.join(dir, "..", "environments", "mailslurp.postman_environment.json"),
        envVar: [{ key: "apiKey", value: apiKey }, ...extra],
        reporters: ["cli"],
        reporter: { cli: { noSummary: false, noAssertions: false } },
        timeoutRequest: 120000,
      },
      (err, s) => (err ? reject(err) : resolve(s)),
    ),
  );
  const f = summary.run.failures.length;
  failed += f;
  console.log(`${file}: ${f ? `${f} failures` : "passed"}`);
}
process.exit(failed ? 1 : 0);
