import { request, folder, collection, md, t, next, ASSET_BASE, SIGNUP_URL, API_KEY_URL } from "../lib.mjs";

const S = "wait-and-extract";

const send = (name, subject, html, extra = {}) =>
  request(name, "POST", "/inboxes/{inboxId}/confirm", {
    idScope: S,
    pathVars: { inboxId: "{{senderInboxId}}" },
    body: { to: ["{{emailAddress}}"], subject, body: html, isHTML: true, ...extra },
    tests: [...t.status([201])],
  });

export const waitAndExtract = {
  file: "wait-and-extract.postman_collection.json",
  collection: collection({
    name: "MailSlurp: Wait for email and extract codes and links",
    description: md([
      `![Wait for email and extract content with MailSlurp](${ASSET_BASE}/banner-wait-extract.png)`,
      "",
      "Tests that involve email fail most often on timing: the test checks the inbox before the email arrives. MailSlurp's wait endpoints hold the request open until the right message arrives, then return it. This collection sends three emails and shows each wait endpoint, then every way to pull content out: codes, links, regular expressions, CSS selectors and text lines.",
      "",
      "## Run it",
      "",
      `1. [Create a free MailSlurp account](${SIGNUP_URL}) and copy your [API key](${API_KEY_URL}).`,
      "2. Fork this collection and the **MailSlurp** environment, then paste the key into `apiKey`.",
      "3. Run the collection.",
      "",
      "## Choosing a wait endpoint",
      "",
      "| Wait for | Endpoint |",
      "| --- | --- |",
      "| The newest email | `GET /waitForLatestEmail` |",
      "| The first email whose subject, sender or headers match | `POST /waitForMatchingFirstEmail` |",
      "| A number of emails | `GET /waitForEmailCount` |",
      "| The email at a position in the inbox | `GET /waitForNthEmail` |",
      "| Several matching emails | `POST /waitForMatchingEmails` |",
      "| Any combination of count, matches and time window | `POST /waitFor` |",
      "| The newest SMS on a phone number | `POST /waitForLatestSms` |",
      "",
      "Keep Postman's request timeout above the `timeout` you send (Settings > General > Request timeout), or set it to 0.",
    ]),
    items: [
      folder("1. Set up and send three emails", [
        request("Create a sender inbox", "POST", "/inboxes/withOptions", {
          idScope: S,
          body: { name: "Wait demo sender", expiresIn: 3600000, tags: ["postman-wait"] },
          tests: [...t.status([201]), ...t.json(), "pm.collectionVariables.set('senderInboxId', body.id);", "pm.collectionVariables.set('senderAddress', body.emailAddress);"],
        }),
        request("Create a test inbox", "POST", "/inboxes/withOptions", {
          idScope: S,
          body: { name: "Wait demo inbox", expiresIn: 3600000, tags: ["postman-wait"] },
          tests: [...t.status([201]), ...t.json(), "pm.collectionVariables.set('inboxId', body.id);", "pm.collectionVariables.set('emailAddress', body.emailAddress);"],
        }),
        send("Send a welcome email", "Welcome to Example", "<p>Hi Sam, welcome aboard.</p><p><a href=\"https://example.com/getting-started\">Get started</a></p>"),
        send(
          "Send a password reset email",
          "Reset your Example password",
          "<p>We received a request to reset your password.</p><p>Your reset code is <span class=\"code\">731905</span>. It expires in 15 minutes.</p><p><a class=\"reset-link\" href=\"https://example.com/reset?token=6f1c2a\">Reset password</a></p><p><a href=\"https://example.com/help\">Help centre</a></p>",
        ),
        send("Send a receipt", "Your Example receipt", "<p>Receipt R-1042 for $49.00 is attached.</p>"),
      ], "One sender inbox, one test inbox and three emails, sent without waiting.", { idScope: S }),

      folder("2. Wait for emails", [
        request("Wait for all three emails", "GET", "/waitForEmailCount", {
          idScope: S,
          query: [{ key: "inboxId", value: "{{inboxId}}" }, { key: "count", value: 3 }, { key: "timeout", value: 60000 }],
          description: "Returns once the inbox holds at least three emails.",
          tests: [...t.status([200]), ...t.json(), "pm.test('Three emails received', function () { pm.expect(body.length).to.eql(3); });"],
        }),
        request("Wait for the email with a matching subject", "POST", "/waitForMatchingFirstEmail", {
          idScope: S,
          query: [{ key: "inboxId", value: "{{inboxId}}" }, { key: "timeout", value: 60000 }],
          description: "Returns the first email whose subject contains `password`, ignoring the others.",
          body: { matches: [{ field: "SUBJECT", should: "CONTAIN", value: "password" }] },
          tests: [...t.status([200]), ...t.json(), "pm.test('Got the reset email', function () { pm.expect(body.subject).to.eql('Reset your Example password'); });", "pm.collectionVariables.set('emailId', body.id);"],
        }),
        request("Wait for the first email in the inbox", "GET", "/waitForNthEmail", {
          idScope: S,
          query: [{ key: "inboxId", value: "{{inboxId}}" }, { key: "index", value: 0 }, { key: "timeout", value: 60000 }, { key: "sort", value: "ASC" }],
          description: "Returns the email at a zero-based position, oldest first.",
          tests: [...t.status([200]), ...t.json(), "pm.test('First email is the welcome email', function () { pm.expect(body.subject).to.eql('Welcome to Example'); });"],
        }),
        request("Wait with combined conditions", "POST", "/waitFor", {
          idScope: S,
          description: "The most flexible wait: a count, match rules and a time window in one request. Returns the matching email previews.",
          body: {
            inboxId: "{{inboxId}}",
            count: 1,
            countType: "ATLEAST",
            timeout: 60000,
            matches: [
              { field: "FROM", should: "EQUAL", value: "{{senderAddress}}" },
              { field: "SUBJECT", should: "CONTAIN", value: "receipt" },
            ],
          },
          tests: [...t.status([200]), ...t.json(), "pm.test('Found the receipt', function () { pm.expect(body[0].subject).to.eql('Your Example receipt'); });"],
        }),
        request("Get the latest email", "GET", "/waitForLatestEmail", {
          idScope: S,
          query: [{ key: "inboxId", value: "{{inboxId}}" }, { key: "timeout", value: 60000 }],
          description: "Returns the newest email straight away when the inbox already has one.",
          tests: [...t.status([200]), ...t.json(), "pm.test('Latest email returned', function () { pm.expect(body.id).to.be.a('string'); });"],
        }),
      ], "Each wait returns as soon as its condition is met.", { idScope: S }),

      folder("3. Extract content", [
        request("Extract the reset code", "POST", "/emails/{emailId}/codes", {
          idScope: S,
          description: "Finds one-time codes. Pattern matching handles most emails; `AUTO` falls back to AI for unusual layouts.",
          body: { method: "AUTO", minLength: 4, maxLength: 8 },
          tests: [...t.status([200]), ...t.json(), "pm.test('Code is 731905', function () { pm.expect(body.code).to.eql('731905'); });", "pm.collectionVariables.set('resetCode', body.code);"],
        }),
        request("Extract all links", "GET", "/emails/{emailId}/links", {
          idScope: S,
          tests: [...t.status([200]), ...t.json(), "pm.test('Two links found', function () { pm.expect(body.links.length).to.eql(2); });"],
        }),
        request("Extract links with a selector", "GET", "/emails/{emailId}/links", {
          idScope: S + "-selector",
          query: [{ key: "selector", value: "a.reset-link", description: "CSS selector for the links to return" }],
          description: "Returns only links that match a CSS selector, so marketing footers and help links do not get in the way.",
          tests: [...t.status([200]), ...t.json(), "pm.test('Only the reset link', function () { pm.expect(body.links).to.eql(['https://example.com/reset?token=6f1c2a']); });"],
        }),
        request("Match a regular expression", "POST", "/emails/{emailId}/contentMatch", {
          idScope: S,
          description: "Runs a Java-style regular expression against the body and returns the match groups.",
          body: { pattern: "expires in ([0-9]+) minutes" },
          tests: [...t.status([200]), ...t.json(), "pm.test('Captured the expiry', function () { pm.expect(body.matches[1]).to.eql('15'); });"],
        }),
        request("Query the HTML with a CSS selector", "GET", "/emails/{emailId}/htmlQuery", {
          idScope: S,
          query: [{ key: "htmlSelector", value: ".code" }],
          description: "Returns the text of elements that match a CSS selector.",
          tests: [...t.status([200]), ...t.json(), "pm.test('Selector found the code', function () { pm.expect(body.lines).to.include('731905'); });"],
        }),
        request("Get the body as text lines", "GET", "/emails/{emailId}/textLines", {
          idScope: S,
          query: [{ key: "decodeHtmlEntities", value: true }],
          description: "Strips the HTML and returns each line of text, which is easy to assert on.",
          tests: [...t.status([200]), ...t.json(), "pm.test('Has the reset request line', function () { pm.expect(body.lines.join(' ')).to.include('reset your password'); });"],
        }),
        request("Get links to view the email", "GET", "/emails/{emailId}/urls", {
          idScope: S,
          description: "Returns URLs for the rendered HTML and the raw message, handy for test reports.",
          tests: [...t.status([200]), ...t.json(), "pm.test('HTML URL returned', function () { pm.expect(body.plainHtmlBodyUrl).to.match(/^https:/); });"],
        }),
      ], "Pull out exactly what your test needs from the reset email.", { idScope: S }),

      folder("4. SMS (needs a phone number)", [
        request("Find a phone number", "GET", "/phone/numbers", {
          idScope: S,
          query: [{ key: "size", value: 1 }],
          description: "Uses the first phone number in your account. If there is none, the collection skips to clean-up.",
          tests: [
            ...t.status([200]),
            ...t.json(),
            "const numbers = body.content || [];",
            "if (!numbers.length) {",
            "  console.log('No phone number in this account, so the SMS steps are skipped.');",
            `  ${next("Delete the test inbox")}`,
            "} else { pm.collectionVariables.set('phoneNumberId', numbers[0].id); }",
          ],
        }),
        request("Wait for the latest SMS", "POST", "/waitForLatestSms", {
          idScope: S,
          description: "Returns the newest text message received by the number, waiting up to 60 seconds.",
          body: { phoneNumberId: "{{phoneNumberId}}", timeout: 60000 },
          tests: [...t.status([200]), ...t.json(), "pm.collectionVariables.set('smsId', body.id);"],
        }),
        request("Extract the SMS code", "POST", "/sms/{smsId}/codes", {
          idScope: S,
          body: { method: "AUTO", minLength: 4, maxLength: 8 },
          tests: [...t.status([200])],
        }),
      ], "The same waits and code extraction work for text messages.", { idScope: S }),

      folder("5. Clean up", [
        request("Delete the test inbox", "DELETE", "/inboxes/{inboxId}", { idScope: S, tests: t.status([204]) }),
        request("Delete the sender inbox", "DELETE", "/inboxes/{inboxId}", { idScope: S + "2", pathVars: { inboxId: "{{senderInboxId}}" }, tests: t.status([204]) }),
      ], undefined, { idScope: S }),
    ],
    vars: { senderInboxId: "", senderAddress: "", inboxId: "", emailAddress: "", emailId: "", resetCode: "", phoneNumberId: "", smsId: "" },
  }),
};
