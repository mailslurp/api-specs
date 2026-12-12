// The workspace README shown on the public workspace overview page.
import fs from "node:fs";
import path from "node:path";
import { ASSET_BASE, SIGNUP_URL, API_KEY_URL, DOCS_URL } from "./lib.mjs";

export const workspaceAbout =
  "Email and SMS testing API: real inboxes and phone numbers, OTP codes, device previews, inbox placement and AI extraction.";

const collectionUrl = (uid) => `https://www.postman.com/mailslurp-api/mailslurp-email-api/collection/${uid}`;

const rows = [
  ["get-started", "Get started, send and receive email", "Create two inboxes, send an email with an attachment, wait for it, read it and reply."],
  ["wait-and-extract", "Wait for email and extract codes and links", "Every wait-for function, then codes, links, CSS selectors, regex matches and text lines."],
  ["otp", "OTP and 2FA testing", "Sign-up codes by email, SMS verification and authenticator (TOTP) codes, end to end."],
  ["device-previews", "Device previews", "Render HTML on Gmail, Outlook, Apple Mail on iPhone and Gmail on Android, then see the screenshots in a grid."],
  ["inbox-placement", "Inbox placement test", "Send to seed inboxes and see which folder your email reached at each provider."],
  ["ai-extraction", "AI extraction", "Turn emails, attachments and SMS into JSON with your own schema, and assert on the result."],
  ["deliverability", "Email audit, DNS checks and domain monitoring", "Audit an email before sending, check SPF, DKIM, DMARC and blacklists, and monitor a domain."],
  ["tracking", "Open and click tracking", "Add tracking to email you send with any provider and read the events."],
  ["mcp", "MCP server for AI agents", "Call the MailSlurp MCP server over JSON-RPC with tests and see how agents connect with OAuth. For Postman's own MCP client, open the [docs MCP server request](https://www.postman.com/mailslurp-api/mailslurp-email-api/mcp-request/6b1c906552ae8f1b5ad6eb35)."],
];

export function workspaceReadme(map) {
  const uid = (file) => map.collections.find((c) => c.file.startsWith(file))?.uid;
  return [
    `![Email and SMS testing in Postman](${ASSET_BASE}/banner-workspace.png)`,
    "",
    "## MailSlurp email and SMS API",
    "",
    "Create real email addresses and phone numbers on demand, then send, receive and test messages from Postman. Wait for an email, pull out the code or link, render it on real email clients, check whether it reaches the inbox and turn it into JSON.",
    "",
    "### Start in two minutes",
    "",
    `1. [Create a free MailSlurp account](${SIGNUP_URL}) and copy your [API key](${API_KEY_URL}).`,
    "2. Fork a collection below together with the **MailSlurp** environment.",
    "3. Paste your key into the environment's `apiKey` variable and run the collection.",
    "",
    "Every request authenticates with the `x-api-key` header, set once on the collection. If the key is missing, the first request stops with a message telling you where to add it.",
    "",
    "### Workflow collections",
    "",
    "Each one runs top to bottom with tests, in the Collection Runner or with Newman in CI.",
    "",
    "| Collection | What it shows |",
    "| --- | --- |",
    ...rows.map(([file, name, text]) => `| [${name}](${collectionUrl(uid(file))}) | ${text} |`),
    "",
    "### API reference",
    "",
    `[MailSlurp API](${collectionUrl(uid("mailslurp-api"))}) has every public endpoint, grouped by product: inboxes, sending, receiving, wait-for, extraction, phone numbers and SMS, webhooks, device previews, inbox placement, audits, domain monitoring, warmup, tracking, AI extraction and domains. Requests that create something save its ID for the next request in the folder.`,
    "",
    "### Run in CI",
    "",
    "```bash",
    "newman run collection.json -e mailslurp.postman_environment.json --env-var apiKey=$MAILSLURP_API_KEY",
    "```",
    "",
    "The collections are generated and tested in [mailslurp/api-specs](https://github.com/mailslurp/api-specs/tree/main/tools/postman).",
    "",
    "### More",
    "",
    `- [Documentation](${DOCS_URL}) and SDKs for JavaScript, Python, Java, C#, Go, Ruby and PHP`,
    "- [Video: testing a sign-up flow with MailSlurp and Postman](https://youtube.com/watch?v=AvW6up-mmXc)",
    "- Questions: support@mailslurp.dev",
  ].join("\n");
}

export function writeWorkspaceReadme(root, map) {
  const text = workspaceReadme(map);
  fs.writeFileSync(path.join(root, "postman", "workspace-readme.md"), text + "\n");
  return text;
}
