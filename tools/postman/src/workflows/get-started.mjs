import { request, folder, collection, md, t, ASSET_BASE, SIGNUP_URL, API_KEY_URL } from "../lib.mjs";

const S = "get-started";

const saveInbox = (idVar, addressVar) => [
  ...t.status([201]),
  ...t.json(),
  "pm.test('Inbox has an email address', function () {",
  "  pm.expect(body.emailAddress).to.match(/@/);",
  "});",
  `pm.collectionVariables.set('${idVar}', body.id);`,
  `pm.collectionVariables.set('${addressVar}', body.emailAddress);`,
];

export const getStarted = {
  file: "get-started.postman_collection.json",
  collection: collection({
    name: "MailSlurp: Get started, send and receive email",
    description: md([
      `![Send and receive email with MailSlurp](${ASSET_BASE}/banner-get-started.png)`,
      "",
      "Create two real email addresses, send an email from one to the other, then wait for it to arrive and read it: subject, body, links and attachments. Every request has tests, so you can run the whole collection in the Collection Runner and see it pass.",
      "",
      "## Run it",
      "",
      `1. [Create a free MailSlurp account](${SIGNUP_URL}) and copy your [API key](${API_KEY_URL}).`,
      "2. Fork this collection and the **MailSlurp** environment, then paste the key into `apiKey`.",
      "3. Select the collection and press **Run**. The requests run in order and save IDs such as `inboxId` and `emailId` for the next step.",
      "",
      "The inboxes expire after an hour and the last folder deletes them.",
      "",
      "## What it shows",
      "",
      "- `POST /inboxes/withOptions` creates an inbox with a real address.",
      "- `POST /inboxes/{inboxId}/confirm` sends an email and returns the sent record.",
      "- `GET /waitForLatestEmail` holds the request open until the email arrives, so tests never need a sleep.",
      "- `GET /emails/{emailId}/links` and `/codes` pull links and one-time codes out of the message.",
      "- Attachments are uploaded once, sent by ID, and downloaded from the received email.",
    ]),
    items: [
      folder("1. Create two inboxes", [
        request("Create a sender inbox", "POST", "/inboxes/withOptions", {
          idScope: S,
          description: "Creates an inbox that will send the test email. `expiresIn` removes it after an hour.",
          body: { name: "Postman sender", expiresIn: 3600000, tags: ["postman-get-started"] },
          tests: saveInbox("senderInboxId", "senderAddress"),
        }),
        request("Create a recipient inbox", "POST", "/inboxes/withOptions", {
          idScope: S,
          description: "Creates the inbox that receives the email. Use addresses like this one to sign up test users in your own app.",
          body: { name: "Postman recipient", expiresIn: 3600000, tags: ["postman-get-started"] },
          tests: saveInbox("inboxId", "emailAddress"),
        }),
      ], "MailSlurp inboxes are real email addresses you can send from and receive at. Create as many as your tests need.", { idScope: S }),

      folder("2. Send an email", [
        request("Send an email", "POST", "/inboxes/{inboxId}/confirm", {
          idScope: S,
          pathVars: { inboxId: "{{senderInboxId}}" },
          description: "Sends an HTML email from the sender inbox to the recipient inbox and returns the sent email. The body includes a link and a six-digit code to extract later.",
          body: {
            to: ["{{emailAddress}}"],
            subject: "Welcome to Example, please verify your email",
            body: "<p>Hi Sam,</p><p>Your verification code is <strong>482913</strong>.</p><p><a href=\"https://example.com/verify?token=abc123\">Verify your email</a></p>",
            isHTML: true,
          },
          tests: [
            ...t.status([201]),
            ...t.json(),
            "pm.test('Sent to the recipient inbox', function () {",
            "  pm.expect(body.to).to.include(pm.collectionVariables.get('emailAddress'));",
            "});",
            "pm.collectionVariables.set('sentEmailId', body.id);",
          ],
        }),
      ], "Send from any inbox to any address. This example sends between two MailSlurp inboxes so the test stays self-contained.", { idScope: S }),

      folder("3. Receive and read it", [
        request("Wait for the email to arrive", "GET", "/waitForLatestEmail", {
          idScope: S,
          query: [
            { key: "inboxId", value: "{{inboxId}}" },
            { key: "timeout", value: 60000, description: "Maximum time to wait in milliseconds" },
            { key: "unreadOnly", value: true, description: "Only return an email that has not been read yet" },
          ],
          description: "Returns the newest unread email in the inbox, waiting up to 60 seconds for one to arrive. Use wait endpoints in tests instead of fixed delays.",
          tests: [
            ...t.status([200]),
            ...t.json(),
            "pm.test('Subject matches the email that was sent', function () {",
            "  pm.expect(body.subject).to.include('verify your email');",
            "});",
            "pm.test('Sent from the sender inbox', function () {",
            "  pm.expect(body.from).to.eql(pm.collectionVariables.get('senderAddress'));",
            "});",
            "pm.collectionVariables.set('emailId', body.id);",
          ],
        }),
        request("Read the full email", "GET", "/emails/{emailId}", {
          idScope: S,
          description: "Fetches the stored email with headers, body, recipients and attachment IDs.",
          tests: [
            ...t.status([200]),
            ...t.json(),
            "pm.test('Body contains the greeting', function () {",
            "  pm.expect(body.body).to.include('Hi Sam');",
            "});",
          ],
        }),
        request("Extract the links", "GET", "/emails/{emailId}/links", {
          idScope: S,
          description: "Returns every link in the HTML body. Follow the verification link in your app test.",
          tests: [
            ...t.status([200]),
            ...t.json(),
            "pm.test('Found the verification link', function () {",
            "  pm.expect(body.links).to.include('https://example.com/verify?token=abc123');",
            "});",
          ],
        }),
        request("Extract the verification code", "POST", "/emails/{emailId}/codes", {
          idScope: S,
          description: "Finds one-time codes in the email. `AUTO` uses pattern matching first and falls back to AI when needed.",
          body: { method: "AUTO", minLength: 4, maxLength: 8 },
          tests: [
            ...t.status([200]),
            ...t.json(),
            "pm.test('Code is 482913', function () {",
            "  pm.expect(body.found).to.eql(true);",
            "  pm.expect(body.code).to.eql('482913');",
            "});",
          ],
        }),
        request("List emails in the inbox", "GET", "/inboxes/{inboxId}/emails", {
          idScope: S,
          query: [{ key: "sort", value: "DESC" }, { key: "limit", value: 10 }],
          description: "Lists email previews in the recipient inbox, newest first.",
          tests: [...t.status([200]), ...t.json(), "pm.test('Inbox holds one email', function () { pm.expect(body.length).to.eql(1); });"],
        }),
      ], "Wait for the message, then read it in whatever form your test needs.", { idScope: S }),

      folder("4. Attachments and replies", [
        request("Upload an attachment", "POST", "/attachments", {
          idScope: S,
          description: "Uploads a file as base64 and returns an attachment ID to send with any email.",
          body: { base64Contents: "SGVsbG8gZnJvbSBQb3N0bWFuIQ==", contentType: "text/plain", filename: "hello.txt" },
          tests: [...t.status([200, 201]), ...t.json(), "pm.test('Returned an attachment ID', function () { pm.expect(body[0]).to.be.a('string'); });", "pm.collectionVariables.set('attachmentId', body[0]);"],
        }),
        request("Send an email with the attachment", "POST", "/inboxes/{inboxId}/confirm", {
          idScope: S,
          pathVars: { inboxId: "{{senderInboxId}}" },
          description: "Sends a second email with the uploaded file attached.",
          body: { to: ["{{emailAddress}}"], subject: "Your invoice", body: "Invoice attached.", attachments: ["{{attachmentId}}"] },
          tests: [...t.status([201])],
        }),
        request("Wait for the email with an attachment", "POST", "/waitForMatchingFirstEmail", {
          idScope: S,
          query: [{ key: "inboxId", value: "{{inboxId}}" }, { key: "timeout", value: 60000 }],
          description: "Waits for the first email whose subject contains `invoice` and that has attachments.",
          body: {
            matches: [{ field: "SUBJECT", should: "CONTAIN", value: "invoice" }],
            conditions: [{ condition: "HAS_ATTACHMENTS", value: "TRUE" }],
          },
          tests: [...t.status([200]), ...t.json(), "pm.test('Has one attachment', function () { pm.expect(body.attachments.length).to.eql(1); });", "pm.collectionVariables.set('invoiceEmailId', body.id);", "pm.collectionVariables.set('receivedAttachmentId', body.attachments[0]);"],
        }),
        request("Get the attachment metadata", "GET", "/emails/{emailId}/attachments/{attachmentId}/metadata", {
          idScope: S,
          pathVars: { emailId: "{{invoiceEmailId}}", attachmentId: "{{receivedAttachmentId}}" },
          description: "Returns the file name, type and size of a received attachment.",
          tests: [...t.status([200]), ...t.json(), "pm.test('File name is hello.txt', function () { pm.expect(body.name).to.eql('hello.txt'); });"],
        }),
        request("Download the attachment", "GET", "/emails/{emailId}/attachments/{attachmentId}", {
          idScope: S,
          accept: "application/octet-stream",
          pathVars: { emailId: "{{invoiceEmailId}}", attachmentId: "{{receivedAttachmentId}}" },
          description: "Downloads the attachment bytes.",
          tests: [...t.status([200]), "pm.test('Contents match the upload', function () { pm.expect(pm.response.text()).to.eql('Hello from Postman!'); });"],
        }),
        request("Reply to the email", "PUT", "/emails/{emailId}", {
          idScope: S,
          description: "Replies to the first email from the recipient inbox, keeping the thread headers.",
          body: { body: "Thanks, verified!", isHTML: false },
          tests: [...t.status([200])],
        }),
        request("Wait for the reply in the sender inbox", "GET", "/waitForLatestEmail", {
          idScope: S,
          query: [{ key: "inboxId", value: "{{senderInboxId}}" }, { key: "timeout", value: 60000 }],
          description: "The reply arrives in the sender inbox.",
          tests: [...t.status([200]), ...t.json(), "pm.test('Reply text arrived in the sender inbox', function () { pm.expect(body.body).to.include('Thanks, verified!'); });", "pm.test('Reply came from the recipient inbox', function () { pm.expect(body.from).to.eql(pm.collectionVariables.get('emailAddress')); });"],
        }),
      ], "Upload a file once and attach it by ID, then download it from the received email.", { idScope: S }),

      folder("5. Clean up", [
        request("Delete the recipient inbox", "DELETE", "/inboxes/{inboxId}", { idScope: S, tests: t.status([204]) }),
        request("Delete the sender inbox", "DELETE", "/inboxes/{inboxId}", { idScope: S + "2", pathVars: { inboxId: "{{senderInboxId}}" }, tests: t.status([204]) }),
      ], "Inboxes expire on their own, but deleting them keeps the account tidy.", { idScope: S }),
    ],
    vars: { senderInboxId: "", senderAddress: "", inboxId: "", emailAddress: "", sentEmailId: "", emailId: "", attachmentId: "", invoiceEmailId: "", receivedAttachmentId: "" },
  }),
};
