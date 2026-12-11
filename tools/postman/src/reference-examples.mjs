// Hand-written request bodies and query values for the operations people use most.
// Every other request gets a body generated from the schema's required fields.
// Keys are "METHOD /path" exactly as they appear in the OpenAPI document; the build
// fails if a key no longer matches an operation, so renamed endpoints get noticed.

const ORDER_HTML =
  "<html><body style=\"font-family:Arial,sans-serif\"><h1>Your order has shipped</h1><p>Hi Sam, order #10482 is on its way.</p><p><a href=\"https://example.com/track/10482\">Track your parcel</a></p></body></html>";

const AI = { model: "BALANCED_V1", maxTokens: 4000, maxCandidates: 5, maxOutputTokens: 1000 };

const ORDER_SCHEMA = {
  type: "object",
  properties: {
    orderNumber: { type: "string" },
    customerName: { type: "string" },
    trackingUrl: { type: "string" },
  },
  required: ["orderNumber"],
};

export const curatedBodies = {
  // Inboxes
  "POST /inboxes/withOptions": {
    name: "Postman test inbox",
    description: "Created from the MailSlurp Postman collection",
    inboxType: "HTTP_INBOX",
    expiresIn: 3600000,
    tags: ["postman"],
  },
  "POST /forwarders": {
    field: "SUBJECT",
    should: "CONTAIN",
    match: "invoice",
    forwardToRecipients: ["accounts@example.com"],
  },

  // Sending
  "POST /inboxes/{inboxId}": {
    to: ["{{emailAddress}}"],
    subject: "Hello from Postman",
    body: "<p>This message was sent with the MailSlurp API.</p>",
    isHTML: true,
  },
  "POST /inboxes/{inboxId}/confirm": {
    to: ["{{emailAddress}}"],
    subject: "Hello from Postman",
    body: "<p>This message was sent with the MailSlurp API.</p>",
    isHTML: true,
  },
  "POST /templates": {
    name: "Welcome email",
    content: "<p>Hi {{firstName}}, welcome to {{company}}.</p>",
  },

  // Waiting
  "POST /waitForMatchingFirstEmail": {
    matches: [{ field: "SUBJECT", should: "CONTAIN", value: "Welcome" }],
  },
  "POST /waitForMatchingEmails": {
    matches: [{ field: "FROM", should: "CONTAIN", value: "@example.com" }],
  },
  "POST /waitFor": {
    inboxId: "{{inboxId}}",
    count: 1,
    countType: "ATLEAST",
    timeout: 60000,
    unreadOnly: false,
    matches: [{ field: "SUBJECT", should: "CONTAIN", value: "Verify" }],
  },

  // Extraction
  "POST /emails/{emailId}/codes": { method: "AUTO", allowFallback: true, minLength: 4, maxLength: 8, maxCandidates: 3 },
  "POST /sms/{smsId}/codes": { method: "AUTO", allowFallback: true, minLength: 4, maxLength: 8, maxCandidates: 3 },
  "POST /emails/{emailId}/contentMatch": { pattern: "code is ([0-9]{6})" },

  // Webhooks
  "POST /inboxes/{inboxId}/webhooks": {
    url: "https://example.com/mailslurp/webhook",
    name: "New email webhook",
    eventName: "NEW_EMAIL",
  },

  // SMS
  "POST /sms/send": { to: "+15551234567", body: "Your MailSlurp test message" },

  // Device previews
  "POST /emails/device-previews/import/html": {
    html: ORDER_HTML,
    subject: "Your order has shipped",
    sourceAlias: "postman",
    options: { targets: ["gmail_chromium_web", "outlook_chromium_web", "ios_mail_physical_device", "gmail_android_emulator"] },
  },
  "POST /emails/device-previews/{runId}/share-links": { label: "Shared from Postman" },

  // Inbox placement
  "POST /inbox-placement-tests/prepare": { requestedSegment: "ALL_INBOXES", addressFormat: "COMMA", publicShareRequested: false },
  "POST /inbox-placement-tests": { requestedSegment: "ALL_INBOXES", addressFormat: "COMMA", publicShareRequested: false },

  // Audit and deliverability
  "POST /email-audits": {
    fromAddress: "news@example.com",
    subject: "Your order has shipped",
    htmlBody: ORDER_HTML,
  },
  "POST /tools/check-email-audit": {
    fromAddress: "news@example.com",
    subject: "Your order has shipped",
    htmlBody: ORDER_HTML,
  },
  "POST /tools/check-email-auth-stack": { domain: "mailslurp.com" },
  "POST /domain-monitor/monitors": { domain: "example.com", name: "example.com sender", intervalSeconds: 86400, schedulingEnabled: true },
  "POST /email-verification/email-address-list": { emailAddressList: ["someone@example.com", "nobody@mailslurp.dev"] },
  "POST /email-verification/intelligence": { targets: ["someone@example.com"] },

  // Tracking
  "POST /email-tracking/emails": {
    subject: "Your order has shipped",
    html: ORDER_HTML,
    recipients: [{ email: "sam@example.com", externalId: "crm-123" }],
    trackOpens: true,
    trackClicks: true,
    output: "PER_RECIPIENT",
  },

  // AI
  "POST /ai/structured-content/email": {
    emailId: "{{emailId}}",
    contentSelector: "BODY",
    instructions: "Extract the order details from this shipping email.",
    outputSchema: ORDER_SCHEMA,
  },
  "POST /ai/structured-content/sms": {
    smsId: "{{smsId}}",
    instructions: "Extract the one-time code.",
    outputSchema: { type: "object", properties: { code: { type: "string" } }, required: ["code"] },
  },
  "POST /ai/messages/extract": {
    message: { type: "EMAIL", id: "{{emailId}}" },
    outputSchema: ORDER_SCHEMA,
    instructions: "Extract the order details.",
    timeout: 60000,
    aiOptions: AI,
  },
  "POST /ai/messages/assert": {
    message: { type: "EMAIL", id: "{{emailId}}" },
    assertions: [
      { id: "greets-customer", prompt: "The email greets the customer by first name." },
      { id: "has-tracking-link", prompt: "The email contains a link to track the parcel." },
    ],
    timeout: 60000,
    aiOptions: AI,
  },
  "POST /ai/messages/wait": {
    scope: { inboxIds: ["{{inboxId}}"], phoneNumberIds: [] },
    since: "2026-01-01T00:00:00Z",
    timeout: 60000,
    unreadOnly: false,
    sortDirection: "DESC",
    assertions: [],
    extractionPreset: "OTP_CODE",
    aiOptions: AI,
  },
  "POST /ai/transformer": {
    name: "Order details",
    instructions: ["Extract the order number, customer name and tracking link."],
    outputSchema: ORDER_SCHEMA,
  },
  "POST /ai/transformer/invoke": {
    aiTransformId: "{{transformerId}}",
    entityId: "{{emailId}}",
    entityType: "EMAIL",
    contentSelector: "BODY",
    saveResults: true,
  },

  // MFA
  "POST /mfa/totp/device/base32SecretKey": {
    base32SecretKey: "JBSWY3DPEHPK3PXP",
    name: "Postman test authenticator",
    issuer: "Example",
    username: "sam@example.com",
  },
  "POST /mfa/totp/device/otpAuthUrl": {
    otpAuthUrl: "otpauth://totp/Example:sam@example.com?secret=JBSWY3DPEHPK3PXP&issuer=Example",
    name: "Postman test authenticator",
  },

  // Domains
  "POST /domains": { domain: "test.example.com", description: "Testing domain", domainType: "HTTP_INBOX", createdCatchAllInbox: true },
};

// Query values that should be present and enabled.
export const curatedQuery = {
  "GET /waitForLatestEmail": { inboxId: "{{inboxId}}", timeout: 60000, unreadOnly: true },
  "POST /waitForMatchingFirstEmail": { inboxId: "{{inboxId}}", timeout: 60000 },
  "POST /waitForMatchingEmails": { inboxId: "{{inboxId}}", count: 1, timeout: 60000 },
  "GET /waitForNthEmail": { inboxId: "{{inboxId}}", index: 0, timeout: 60000 },
  "GET /waitForEmailCount": { inboxId: "{{inboxId}}", count: 1, timeout: 60000 },
  "POST /waitForLatestSms": { },
  "GET /inboxes/paginated": { page: 0, size: 20, sort: "DESC" },
  "GET /emails/offset-paginated": { page: 0, size: 20, sort: "DESC" },
  "GET /emails/device-previews/{runId}/wait": { timeoutMillis: 55000, pollIntervalMillis: 3000 },
};
