// Builds the "MailSlurp API" reference collection from the public OpenAPI spec.
import { request, folder, collection, stableId, md, ASSET_BASE, SIGNUP_URL, API_KEY_URL, DOCS_URL } from "./lib.mjs";
import { curatedBodies, curatedQuery } from "./reference-examples.mjs";

const METHODS = ["get", "post", "put", "patch", "delete"];

// Tags that are internal, administrative, authentication plumbing or website-only.
// They are not part of the public product API and stay out of the collection.
export const EXCLUDED_TAGS = new Set([
  "SCIM",
  "Auth V2",
  "api-mcp-o-auth-controller",
  "api-mcp-controller",
  "ConsentController",
  "PrepaidChecks",
  "GuestPortalController",
  "api-audit-log-controller",
  "api-free-inbox-controller",
  "DomainMonitorPostmasterController",
  // Legacy shortcut aliases (/createInbox, /sendEmail...) duplicate the /inboxes routes.
  "CommonActionsController",
]);

// Individual operations to leave out: anonymous website tools (the authenticated
// equivalents are included), dashboard-only views and internal reputation feeds.
const EXCLUDED_PATHS = [
  /^\/tools\/(spam-test|device-render-test|fake-email|free-inbox)/,
  /^\/user\/(favorites|events|automations|json)/,
  /^\/bounce\/(tenant-status|tenant-findings|reputation-items)/,
  /^\/emails\/device-previews\/feedback/,
  /^\/emails\/device-previews\/email-domain/,
  /^\/inboxes\/organization$/,
  /^\/emails\/organization$/,
  /^\/sent\/organization$/,
  /^\/inboxes\/automations$/,
];

// Top-level folders, in display order. Each rule matches by tag, optionally narrowed
// by a path pattern, and can place operations in a named sub-folder. First match wins.
const TREE = [
  {
    name: "Inboxes",
    first: ["POST /inboxes/withOptions", "POST /inboxes", "GET /inboxes/{inboxId}", "PATCH /inboxes/{inboxId}", "DELETE /inboxes/{inboxId}", "GET /inboxes/paginated", "GET /inboxes/offset-paginated"],
    description: "Create disposable or permanent email addresses on demand, list and search them, and manage tags, plus addresses, IMAP/SMTP access and expiry.",
    rules: [
      { tag: "InboxController", path: /^\/inboxes(\/withDefaults|\/withOptions|\/available|\/by-name|\/by-tag|\/by-description|\/expired)?$/, sub: "Create and delete inboxes" },
      { tag: "InboxController", path: /^\/inboxes\/\{inboxId\}$|^\/inboxes\/\{inboxId\}\/favourite$/, method: /get|put|patch|delete/, sub: "Create and delete inboxes" },
      { tag: "BulkActionsController", path: /^\/bulk\/inboxes$/, sub: "Create and delete inboxes" },
      { tag: "InboxController", path: /plus-address/, sub: "Plus addresses" },
      { tag: "InboxController", path: /tags/, sub: "Tags" },
      { tag: "InboxController", path: /(imap|smtp)-access/, sub: "IMAP and SMTP access" },
      { tag: "ImapController", sub: "IMAP and SMTP access" },
      { tag: "InboxController", path: /(paginated|search|count|exists|byEmailAddress|byName|ids|outboxes)/, sub: "List and search inboxes" },
      { tag: "InboxForwarderController", sub: "Forwarders" },
      { tag: "InboxReplierController", sub: "Auto-repliers" },
      { tag: "RulesetController", sub: "Rulesets" },
      { tag: "InboxController", path: /rulesets/, sub: "Rulesets" },
      { tag: "AliasController", sub: "Aliases" },
      { tag: "ExpiredController", sub: "Expired inboxes" },
      { tag: "UserController", path: /inbox-retention-policies/, sub: "Retention policies" },
    ],
  },
  {
    name: "Send email",
    first: ["POST /inboxes/{inboxId}", "POST /inboxes/{inboxId}/confirm", "POST /inboxes/{inboxId}/with-queue", "POST /inboxes/{inboxId}/with-schedule"],
    description: "Send email from an inbox with HTML, attachments, templates and scheduling, then check sent receipts and delivery status.",
    rules: [
      { tag: "InboxController", path: /^\/inboxes\/\{inboxId\}(\/confirm|\/with-queue|\/with-schedule|\/send-test-email|\/smtp-envelope.*)?$/, method: /post/, sub: "Send from an inbox" },
      { tag: "InboxController", path: /scheduled-jobs/, sub: "Scheduled sends" },
      { tag: "EmailController", path: /^\/emails\/drafts/, sub: "Drafts" },
      { tag: "EmailController", path: /^\/emails\/can-send$/, sub: "Send from an inbox" },
      { tag: "BulkActionsController", path: /^\/bulk\/send$/, sub: "Send from an inbox" },
      { tag: "SentEmailsController", path: /delivery-status|queue-results/, sub: "Delivery status" },
      { tag: "InboxController", path: /delivery-status/, sub: "Delivery status" },
      { tag: "SentEmailsController", sub: "Sent emails" },
      { tag: "InboxController", path: /\/sent/, sub: "Sent emails" },
      { tag: "TemplateController", sub: "Templates" },
      { tag: "AttachmentController", path: /^\/attachments(\/bytes|\/multipart)?$/, method: /post/, sub: "Upload attachments" },
      { tag: "ContactController", sub: "Contacts" },
      { tag: "GroupController", sub: "Contact groups" },
      { tag: "FormController", sub: "Forms" },
    ],
  },
  {
    name: "Receive and read email",
    first: ["GET /inboxes/{inboxId}/emails", "GET /emails/{emailId}", "GET /emails/offset-paginated"],
    description: "List, read and download received email: bodies, HTML, raw MIME, attachments, threads and inbox contents.",
    rules: [
      { tag: "InboxController", path: /^\/inboxes\/\{inboxId\}\/emails(\/paginated|\/count)?$|getLatestEmail|deleteAllInboxEmails/, sub: "Inbox emails" },
      { tag: "InboxController", path: /emails\/import/, sub: "Import email" },
      { tag: "EmailController", path: /threads/, sub: "Threads" },
      { tag: "EmailController", path: /attachments/, sub: "Attachments" },
      { tag: "AttachmentController", sub: "Attachments" },
      { tag: "EmailController", path: /^\/emails\/\{emailId\}(\/forward|\/read|\/imap-flag-operation|\/favourite)?$|^\/emails\/read$/, sub: "Read and manage emails" },
      { tag: "EmailController", path: /^\/emails(\/paginated|\/offset-paginated|\/search|\/latest|\/latestIn|\/unreadCount|\/emails\/count|\/gravatarFor)?$/, sub: "List and search emails" },
      { tag: "EmailController", path: /(raw|html|body|contentPart|preview|summary|signature|screenshot)/, sub: "Email content and formats" },
      { tag: "ExportController", sub: "Export" },
      { tag: "MissedEmailController", sub: "Missed emails" },
      { tag: "SpamEmailController", sub: "Blocked spam" },
      { tag: "EmailController", sub: "Read and manage emails" },
    ],
  },
  {
    name: "Wait for email and SMS",
    description: "Hold a request open until a matching email or SMS arrives. Use these in tests instead of sleeping or polling.",
    first: ["/waitForLatestEmail", "/waitForMatchingFirstEmail", "/waitForEmailCount", "/waitForNthEmail", "/waitForMatchingEmails", "/waitFor", "/waitForLatestSms", "/waitForSms", "/waitForAIMessage", "/waitForAIMessages"],
    rules: [{ tag: "WaitForController" }, { tag: "MissedEmailController", path: /waitFor/ }],
  },
  {
    name: "Extract codes, links and content",
    description: "Pull one-time codes, verification links, URLs and regex matches out of received email and SMS.",
    rules: [
      { tag: "EmailController", path: /\/(codes|contentMatch|links|urls|textLines|htmlQuery|validate)$/ },
      { tag: "SmsController", path: /\/codes$/ },
    ],
  },
  {
    name: "Phone numbers and SMS",
    description: "Find and manage real phone numbers, send and receive SMS, read message threads, media, pools and number validation.",
    rules: [
      { tag: "SmsController", path: /^\/sms\/send$|reply/, sub: "Send and reply" },
      { tag: "SmsController", sub: "Received and sent SMS" },
      { tag: "MissedSmsController", sub: "Received and sent SMS" },
      { tag: "PhoneController", path: /message-threads|sms/, sub: "Message threads" },
      { tag: "PhoneController", path: /media/, sub: "Media (MMS)" },
      { tag: "PhoneController", path: /pools/, sub: "Number pools" },
      { tag: "PhoneController", path: /validate/, sub: "Validate numbers" },
      { tag: "PhoneController", path: /provisioning|plans|releases|^\/phone$|consent|emergency/, sub: "Provision numbers" },
      { tag: "PhoneController", sub: "Phone numbers" },
    ],
  },
  {
    name: "Webhooks",
    description: "Receive new emails, SMS, bounces and AI results as HTTP callbacks. Includes test payloads, result history and redrive.",
    rules: [
      { tag: "WebhookController", path: /\/test\//, sub: "Example payloads" },
      { tag: "WebhookController", path: /results|redrive|\/wait$/, sub: "Delivery results" },
      { tag: "WebhookController", sub: "Create and manage webhooks" },
    ],
  },
  {
    name: "Device previews",
    description: "Render an email on real clients and devices (Gmail, Outlook, Apple Mail, iPhone, Android, dark mode) and fetch the screenshots.",
    rules: [
      { tag: "DevicePreviewsController", path: /import|^\/emails\/\{emailId\}\/device-previews/, sub: "Create a preview run" },
      { tag: "DevicePreviewsController", path: /targets|availability/, sub: "Targets" },
      { tag: "DevicePreviewsController", path: /share|\/reviews?(\/|$)|approval|comments/, sub: "Share and review" },
      { tag: "DevicePreviewsController", path: /folders|profiles/, sub: "Folders and profiles" },
      { tag: "DevicePreviewsController", path: /email-submissions|email-runs/, sub: "Emails sent to your preview address" },
      { tag: "DevicePreviewsController", sub: "Runs and screenshots" },
      { tag: "ToolsController", path: /check-email-features-client-support/, sub: "Client support checks" },
      { tag: "EmailController", path: /check-email-client-support|check-email-body-feature-support/, sub: "Client support checks" },
    ],
  },
  {
    name: "Inbox placement",
    description: "Send to MailSlurp's seed inboxes at Gmail, Outlook, Yahoo and business mail providers and see whether each message landed in the inbox or spam.",
    rules: [
      { tag: "api-inbox-placement-test-controller", path: /analytics/, sub: "Analytics" },
      { tag: "api-inbox-placement-test-controller", sub: "Placement tests" },
      { tag: "api-automated-inbox-placement-controller", sub: "Scheduled placement tests" },
      { tag: "CampaignProbeController", sub: "Campaign probes" },
      { tag: "ToolsController", path: /check-campaign-probe/, sub: "Campaign probes" },
    ],
  },
  {
    name: "Email audit and deliverability",
    description: "Audit an email before you send it, check SPF, DKIM, DMARC, BIMI and blacklists, verify addresses, and review bounces and complaints.",
    rules: [
      { tag: "EmailAuditController", sub: "Email audits" },
      { tag: "EmailController", path: /audit|check-email-body/, sub: "Email audits" },
      { tag: "ToolsController", path: /check-email-audit/, sub: "Email audits" },
      { tag: "ToolsController", path: /check-email-auth-stack|lookup|analyze|dns-propagation|blacklists|test-smtp-server|check-domain-monitor/, sub: "DNS and authentication checks" },
      { tag: "ToolsController", path: /generate/, sub: "Generate DNS records" },
      { tag: "MailServerController", sub: "DNS and authentication checks" },
      { tag: "EmailVerificationController", sub: "Email address verification" },
      { tag: "BounceController", sub: "Bounces and complaints" },
      { tag: "DeliverabilityTestController", sub: "Deliverability load tests" },
    ],
  },
  {
    name: "Domain monitor",
    description: "Monitor a sending domain's DNS, authentication and blacklist status on a schedule and alert when it changes.",
    rules: [{ tag: "DomainMonitorController" }],
  },
  {
    name: "Email warmup and sending connections",
    description: "Connect your own sending provider, warm up a new sender gradually and read readiness and placement signals.",
    rules: [
      { tag: "api-email-warmup-controller", sub: "Warmup programs" },
      { tag: "api-sending-connection-controller", sub: "Sending connections" },
    ],
  },
  {
    name: "Email tracking",
    description: "Track opens and clicks for email you send with any provider, and read engagement by recipient and client.",
    rules: [
      { tag: "EmailTrackingController", sub: "Tracked emails" },
      { tag: "TrackingController", sub: "Tracking pixels" },
      { tag: "InboxController", path: /tracking-pixels/, sub: "Tracking pixels" },
    ],
  },
  {
    name: "AI extraction",
    description: "Turn email, SMS and attachments into structured JSON with your own schema, assert on message content with AI, and save reusable transformers.",
    rules: [
      { tag: "AIController", path: /^\/ai\/messages/, sub: "Wait, extract and assert" },
      { tag: "AIController", path: /structured-content/, sub: "Structured content" },
      { tag: "AIController", path: /transformer/, sub: "Transformers" },
      { tag: "WebhookController", path: /ai-transformers/, sub: "Transformers" },
      { tag: "AttachmentController", path: /\/text$/, sub: "Structured content" },
      { tag: "AIController", sub: "Structured content" },
    ],
  },
  {
    name: "AI agents",
    description: "Endpoints for AI agents that read and answer email and SMS: a claimable work queue, guarded replies, drafts, send-policy checks and authenticator codes.",
    rules: [
      { tag: "AgentController", path: /work-items|claims|handoffs|notes|conversations/, sub: "Work queue and conversations" },
      { tag: "AgentController", path: /sms|phone-numbers/, sub: "Agent SMS" },
      { tag: "AgentController", path: /totp/, sub: "Agent authenticator codes" },
      { tag: "AgentController", sub: "Agent email" },
    ],
  },
  {
    name: "MFA and authenticator codes",
    description: "Create virtual TOTP authenticator devices and read the current one-time password for 2FA tests.",
    rules: [{ tag: "MFAController" }],
  },
  {
    name: "Domains",
    description: "Use your own domain for inboxes, check verification and DNS health, and list MailSlurp's shared domains.",
    rules: [{ tag: "DomainController" }],
  },
  {
    name: "Connectors",
    description: "Sync an external IMAP/SMTP mailbox into MailSlurp and send through it.",
    rules: [{ tag: "ConnectorController" }],
  },
  {
    name: "Account",
    description: "Account details and storage usage.",
    rules: [{ tag: "UserController", path: /^\/user\/(info|storage)/ }],
  },
];

function humanize(s) {
  return s
    .replace(/([a-z])([A-Z])/g, "$1 $2")
    .replace(/[_-]+/g, " ")
    .replace(/^\w/, (c) => c.toUpperCase())
    .toLowerCase()
    .replace(/^\w/, (c) => c.toUpperCase());
}

// Sidebar names stay short: use the summary when it is concise, otherwise the
// operation id in words ("waitForMatchingFirstEmail" -> "Wait for matching first email").
function cleanSummary(op, method, path) {
  let s = (op.summary || "").trim().split(/\.\s/)[0].replace(/\.$/, "");
  s = s.toLowerCase().replace(/\b(\w+) \1\b/g, "$1");
  if (!s || s.length > 64) s = humanize((op.operationId || `${method} ${path}`).replace(/_\d+$/, ""));
  s = s.replace(/\b(Sms|Html|Url|Urls|Id|Ids|Csv|Dns|Spf|Dkim|Dmarc|Bimi|Mx|Imap|Smtp|Totp|Mfa|Ai|Json|Mime|Eml|Ipt|Otp|Api|Tls|Url)\b/gi, (w) => w.toUpperCase()).replace(/\bmailslurp\b/gi, "MailSlurp");
  return s.replace(/^\w/, (c) => c.toUpperCase());
}

// Path params named `id` are given a contextual variable so chained requests work.
const ID_ALIASES = [
  [/^\/connectors\/\{id\}/, "connectorId"],
  [/^\/domains\/\{id\}/, "domainId"],
  [/^\/ai\/transformer\/mappings\/\{id\}/, "transformerMappingId"],
  [/^\/ai\/transformer\/results\/(export\/)?\{id\}/, "transformerResultId"],
  [/^\/ai\/transformer\/\{id\}/, "transformerId"],
  [/^\/sent\/\{id\}/, "sentEmailId"],
  [/^\/tracking\/pixels\/\{id\}/, "trackingPixelId"],
  [/^\/email-tracking\/emails\/\{id\}/, "trackedEmailId"],
  [/^\/agent\/totp\/devices\/\{id\}/, "totpDeviceId"],
  [/^\/mfa\/totp\/device\/\{id\}/, "totpDeviceId"],
  [/^\/inbox-placement-tests\/\{id\}/, "placementTestId"],
  [/^\/bounce\/recipients\/\{id\}/, "bouncedRecipientId"],
  [/^\/bounce\/emails\/\{id\}/, "bouncedEmailId"],
  [/^\/bounce\/complaints\/\{id\}/, "complaintId"],
  [/^\/email-verification\/\{id\}/, "verificationId"],
  [/^\/email-audits\/\{auditId\}/, "auditId"],
];

function pathVarsFor(path, op) {
  const vars = {};
  for (const p of op.parameters || []) {
    if (p.in !== "path") continue;
    let name = p.name;
    if (name === "id") {
      const alias = ID_ALIASES.find(([re]) => re.test(path));
      vars[name] = `{{${alias ? alias[1] : "id"}}}`;
    } else {
      vars[name] = `{{${name}}}`;
    }
    if (p.description) vars[`${name}__description`] = p.description;
  }
  return vars;
}

const KNOWN_VARS = new Set(["inboxId", "emailId", "phoneNumberId", "smsId", "webhookId", "runId", "domainId", "attachmentId", "templateId", "contactId", "groupId", "threadId", "sentEmailId", "connectorId", "transformerId", "monitorId", "programId", "connectionId", "auditId", "probeId", "scheduleId"]);

function placeholder(name, schema = {}) {
  if (schema.example !== undefined) return schema.example;
  if (schema.default !== undefined) return schema.default;
  if (schema.enum?.length) return schema.enum[0];
  if (KNOWN_VARS.has(name)) return `{{${name}}}`;
  const type = schema.type;
  if (type === "boolean") return false;
  if (type === "integer" || type === "number") {
    if (/timeout/i.test(name)) return 60000;
    if (/size/i.test(name)) return 20;
    if (/page|index/i.test(name)) return 0;
    return 1;
  }
  if (schema.format === "date-time") return "2026-01-01T00:00:00Z";
  if (schema.format === "uuid" || /Id$/.test(name)) return `{{${name}}}`;
  if (/email/i.test(name)) return "{{emailAddress}}";
  if (/phone/i.test(name)) return "+15551234567";
  if (/domain/i.test(name)) return "example.com";
  if (/url/i.test(name)) return "https://example.com/webhook";
  return "";
}

function resolve(spec, schema) {
  let s = schema || {};
  for (let i = 0; i < 5 && s; i++) {
    if (s.$ref) s = spec.components.schemas[s.$ref.split("/").pop()];
    else if (s.allOf?.length === 1) s = s.allOf[0];
    else break;
  }
  return s || {};
}

function exampleFor(spec, schema, name = "", depth = 0) {
  const s = resolve(spec, schema);
  if (s.example !== undefined) return s.example;
  if (s.type === "array") return depth > 2 ? [] : [exampleFor(spec, s.items, name.replace(/s$/, ""), depth + 1)].filter((x) => x !== "" && x !== undefined);
  if (s.type === "object" || s.properties) {
    if (depth > 2) return {};
    const out = {};
    const required = new Set(s.required || []);
    const props = Object.entries(s.properties || {});
    const chosen = props.filter(([k]) => required.has(k));
    if (!chosen.length) chosen.push(...props.filter(([, v]) => !resolve(spec, v).properties && resolve(spec, v).type !== "array").slice(0, 3));
    for (const [k, v] of chosen) out[k] = exampleFor(spec, v, k, depth + 1);
    return out;
  }
  return placeholder(name, s);
}

function describeOp(op, method, path) {
  const lines = [];
  if (op.description) lines.push(op.description.trim());
  else if (op.summary) lines.push(op.summary.trim());
  lines.push("", `\`${method.toUpperCase()} ${path}\` · operation \`${op.operationId}\``);
  return lines.join("\n");
}

// Responses whose IDs the next requests need, beyond the create-then-item pattern.
const inboxSaves = [["inboxId", "body.id"], ["emailAddress", "body.emailAddress"]];
const EXTRA_SAVES = {
  "POST /inboxes/withOptions": inboxSaves,
  "POST /inboxes/withDefaults": inboxSaves,
  "GET /waitForLatestEmail": [["emailId", "body.id"]],
  "POST /waitForMatchingFirstEmail": [["emailId", "body.id"]],
  "GET /waitForNthEmail": [["emailId", "body.id"]],
  "POST /waitForLatestSms": [["smsId", "body.id"]],
  "POST /emails/device-previews/import/html": [["runId", "body.run.runId"]],
  "POST /emails/device-previews/import": [["runId", "body.run.runId"]],
  "POST /emails/{emailId}/device-previews": [["runId", "body.run.runId"]],
  "POST /inbox-placement-tests/prepare": [["placementTestId", "body.id"]],
  "POST /inbox-placement-tests": [["placementTestId", "body.id"]],
  "POST /inboxes/{inboxId}/confirm": [["sentEmailId", "body.id"]],
};

function buildRequest(spec, path, method, op, idScope) {
  const query = [];
  const headers = [];
  for (const p0 of op.parameters || []) {
    const p = p0.$ref ? resolve(spec, p0) : p0;
    if (p.in === "query") {
      const curated = curatedQuery[`${method.toUpperCase()} ${path}`]?.[p.name];
      const schema = resolve(spec, p.schema);
      const value = curated !== undefined ? curated : placeholder(p.name, schema);
      query.push({
        key: p.name,
        value: Array.isArray(value) ? value.join(",") : value,
        description: [p.required ? "(Required)" : "(Optional)", p.description || ""].join(" ").trim(),
        disabled: !p.required && curated === undefined,
      });
    } else if (p.in === "header" && !/x-api-key/i.test(p.name)) {
      headers.push({ key: p.name, value: placeholder(p.name, resolve(spec, p.schema)) || "", description: p.description, disabled: !p.required });
    }
  }
  const opts = {
    idScope,
    query,
    headers,
    pathVars: pathVarsFor(path, op),
    description: describeOp(op, method, path),
  };
  const content = op.requestBody?.content || {};
  const key = `${method.toUpperCase()} ${path}`;
  if (content["application/json"]) {
    opts.body = curatedBodies[key] ?? exampleFor(spec, content["application/json"].schema);
  } else if (content["multipart/form-data"]) {
    const s = resolve(spec, content["multipart/form-data"].schema);
    opts.contentType = "multipart/form-data";
    opts.body = null;
    opts.bodyRaw = {
      mode: "formdata",
      formdata: Object.entries(s.properties || { file: { format: "binary" } }).map(([k, v]) => {
        const r = resolve(spec, v);
        return r.format === "binary" || r.type === "string" && /file/i.test(k)
          ? { key: k, type: "file", src: [] }
          : { key: k, value: String(placeholder(k, r) ?? ""), type: "text" };
      }),
    };
    opts.headers = headers; // Postman sets the multipart boundary itself
  } else if (content["application/octet-stream"]) {
    opts.contentType = "application/octet-stream";
    opts.body = null;
    opts.bodyRaw = { mode: "file", file: {} };
  } else if (content["text/plain"] || content["text/html"]) {
    opts.contentType = content["text/plain"] ? "text/plain" : "text/html";
    opts.body = null;
    opts.bodyRaw = { mode: "raw", raw: curatedBodies[key] ?? "" };
  } else if (Object.keys(content).length) {
    const [ct, v] = Object.entries(content)[0];
    opts.contentType = ct;
    opts.body = curatedBodies[key] ?? exampleFor(spec, v.schema);
  }
  // A create request saves the new ID into the variable that the item routes use, so the
  // next request in the folder (get, update, delete) works without copying IDs by hand.
  if (method === "post") {
    const child = Object.keys(spec.paths).find((p) => p.startsWith(`${path}/{`) && /^\{[^}]+\}$/.test(p.slice(path.length + 1)));
    if (child) {
      const param = child.slice(path.length + 2, -1);
      const alias = param === "id" ? (ID_ALIASES.find(([re]) => re.test(child)) || [])[1] || "id" : param;
      opts.tests = [
        "if (pm.response.code < 300 && pm.response.text()) {",
        "  const body = pm.response.json();",
        `  if (body && body.id) { pm.collectionVariables.set('${alias}', body.id); }`,
        ...(path.startsWith("/inboxes") ? ["  if (body && body.emailAddress) { pm.collectionVariables.set('emailAddress', body.emailAddress); }"] : []),
        "}",
      ];
    }
  }
  const extra = EXTRA_SAVES[`${method.toUpperCase()} ${path}`];
  if (extra) {
    opts.tests = [
      "if (pm.response.code < 300 && pm.response.text()) {",
      "  const body = pm.response.json();",
      ...extra.map(([name, expr]) => `  try { if (${expr} !== undefined && ${expr} !== null) { pm.collectionVariables.set('${name}', ${expr}); } } catch (e) {}`),
      "}",
    ];
  }
  if (opts.contentType === "multipart/form-data") {
    const item = request(cleanSummary(op, method, path), method.toUpperCase(), path, { ...opts, body: undefined });
    item.request.body = opts.bodyRaw;
    return item;
  }
  return request(cleanSummary(op, method, path), method.toUpperCase(), path, opts);
}

export function publicOperations(spec) {
  const ops = [];
  for (const [path, item] of Object.entries(spec.paths)) {
    for (const method of METHODS) {
      const op = item[method];
      if (!op || op.deprecated) continue;
      const tag = (op.tags || ["Other"])[0];
      if (EXCLUDED_TAGS.has(tag)) continue;
      if (EXCLUDED_PATHS.some((re) => re.test(path))) continue;
      ops.push({ path, method, op, tag });
    }
  }
  return ops;
}

const METHOD_ORDER = { post: 0, get: 1, put: 2, patch: 3, delete: 4 };

export function buildReference(spec, { id } = {}) {
  const ops = publicOperations(spec);
  const placed = new Map(); // top -> sub -> [ops]
  const unplaced = [];
  for (const o of ops) {
    // Path-specific rules win over tag-wide fallbacks, whichever folder they belong to.
    let hit = null;
    for (const specific of [true, false]) {
      for (const top of TREE) {
        for (const rule of top.rules) {
          if (Boolean(rule.path) !== specific) continue;
          if (rule.tag !== o.tag) continue;
          if (rule.path && !rule.path.test(o.path)) continue;
          if (rule.method && !rule.method.test(o.method)) continue;
          hit = { top, sub: rule.sub || "" };
          break;
        }
        if (hit) break;
      }
      if (hit) break;
    }
    if (!hit) {
      unplaced.push(`${o.tag} ${o.method.toUpperCase()} ${o.path}`);
      continue;
    }
    if (!placed.has(hit.top.name)) placed.set(hit.top.name, new Map());
    const subs = placed.get(hit.top.name);
    if (!subs.has(hit.sub)) subs.set(hit.sub, []);
    const first = hit.top.first || [];
    let rank = first.indexOf(`${o.method.toUpperCase()} ${o.path}`);
    if (rank < 0) rank = first.indexOf(o.path);
    subs.get(hit.sub).push({ ...o, rank: rank >= 0 ? rank : undefined });
  }
  if (unplaced.length) {
    throw new Error(`Operations without a folder (add a rule or exclude them):\n${unplaced.join("\n")}`);
  }

  // Collection routes before item routes, create before read before change before delete.
  const depth = (p) => p.split("/").length;
  const sortOps = (a, b) =>
    (a.rank ?? 99) - (b.rank ?? 99) ||
    depth(a.path) - depth(b.path) ||
    a.path.replace(/\{[^}]+\}/g, "").localeCompare(b.path.replace(/\{[^}]+\}/g, "")) ||
    METHOD_ORDER[a.method] - METHOD_ORDER[b.method];
  let count = 0;
  const items = [];
  for (const top of TREE) {
    const subs = placed.get(top.name);
    if (!subs) continue;
    const scope = `ref/${top.name}`;
    const children = [];
    const order = top.rules.map((r) => r.sub || "").filter((v, i, a) => a.indexOf(v) === i);
    for (const subName of order) {
      const list = subs.get(subName);
      if (!list) continue;
      const reqs = list.sort(sortOps).map((o) => buildRequest(spec, o.path, o.method, o.op, `${scope}/${subName}`));
      // Two requests with the same name are confusing in the sidebar: name both from their
      // operation ids instead.
      const seen = new Map();
      reqs.forEach((r, i) => seen.set(r.name, [...(seen.get(r.name) || []), i]));
      for (const idx of seen.values()) {
        if (idx.length < 2) continue;
        for (const i of idx) reqs[i].name = cleanSummary({ operationId: list[i].op.operationId }, list[i].method, list[i].path);
      }
      count += reqs.length;
      if (subName) children.push(folder(subName, reqs, undefined, { idScope: scope }));
      else children.push(...reqs);
    }
    items.push(folder(top.name, children, top.description, { idScope: "ref" }));
  }

  const description = md([
    `![MailSlurp email and SMS APIs](${ASSET_BASE}/banner-reference.png)`,
    "",
    "The complete MailSlurp REST API: real email inboxes and phone numbers you create on demand, plus device previews, inbox placement tests, email audits, domain monitoring, warmup, tracking and AI extraction.",
    "",
    "## Set up in one minute",
    "",
    `1. [Create a free MailSlurp account](${SIGNUP_URL}) and copy your API key from [API keys](${API_KEY_URL}).`,
    "2. Fork this collection together with the **MailSlurp** environment.",
    "3. Paste the key into the environment's `apiKey` value. Every request sends it as the `x-api-key` header through collection-level auth, so you never set it per request.",
    "4. Send **Account > Get user info** to check the key, then try **Inboxes > Create and delete inboxes > Create an inbox with options**.",
    "",
    "Requests that need an ID read it from a variable such as `{{inboxId}}` or `{{emailId}}`. Create requests and the wait-for requests save those IDs on the collection, so you can create an inbox, send to it, wait for the email and then read, reply to or delete it without copying IDs. You can also set them in the environment.",
    "",
    "## Folders",
    "",
    ...TREE.filter((t) => placed.has(t.name)).map((t) => `- **${t.name}**: ${t.description}`),
    "",
    "## Things to know",
    "",
    "- **Wait endpoints** (`/waitFor...`) hold the connection open until a message arrives or the `timeout` passes. Keep Postman's request timeout (Settings > General) above the timeout you send, or set it to 0 for no limit.",
    "- **Rate limits and errors** come back as JSON with a `message` and an `errorCode`. A `401` means the `apiKey` variable is missing or wrong.",
    "- **Workflow collections** in this workspace show complete scenarios with tests: sending and receiving, OTP testing, wait-for functions, extracting codes and links, AI extraction, device previews, inbox placement and email audits.",
    "",
    `Documentation: [mailslurp.com/docs](${DOCS_URL}) · OpenAPI: [api.mailslurp.com/v2/api-docs](https://api.mailslurp.com/v2/api-docs/) · SDKs for JavaScript, Python, Java, C#, Go, Ruby, PHP and more.`,
  ]);

  const col = collection({
    id,
    name: "MailSlurp API",
    description,
    items,
    vars: {
      inboxId: "",
      emailId: "",
      emailAddress: "",
      phoneNumberId: "",
      smsId: "",
      webhookId: "",
      runId: "",
    },
  });
  return { collection: col, count, excluded: ops.length };
}

export { TREE };
