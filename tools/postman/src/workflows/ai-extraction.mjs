import { request, folder, collection, md, t, next, ASSET_BASE, SIGNUP_URL, API_KEY_URL } from "../lib.mjs";

const S = "ai-extraction";
const AI = { model: "BALANCED_V1", maxTokens: 6000, maxCandidates: 5, maxOutputTokens: 1000 };

const ORDER_EMAIL =
  "<h1>Thanks for your order, Priya!</h1><p>Order <strong>#A-20931</strong> was placed on 4 December 2026.</p><table><tr><td>Trail running shoes (size 9)</td><td>$129.00</td></tr><tr><td>Merino socks, 3 pack</td><td>$24.00</td></tr><tr><td>Shipping</td><td>$0.00</td></tr><tr><td><strong>Total</strong></td><td><strong>$153.00</strong></td></tr></table><p>Estimated delivery: 9 December 2026. <a href=\"https://example.com/orders/A-20931\">Track your order</a></p>";

const ORDER_SCHEMA = {
  type: "object",
  properties: {
    orderNumber: { type: "string", description: "Order number without the # sign" },
    customerFirstName: { type: "string" },
    total: { type: "number", description: "Order total in dollars" },
    items: {
      type: "array",
      items: { type: "object", properties: { name: { type: "string" }, price: { type: "number" } }, required: ["name", "price"] },
    },
    estimatedDelivery: { type: "string", description: "ISO date" },
  },
  required: ["orderNumber", "customerFirstName", "total", "items"],
};

const skipSmsIfNoPhone = [
  "const numbers = (body.content || []);",
  "if (!numbers.length) {",
  "  console.log('No phone number in this account, so the SMS steps are skipped. Add a number in the MailSlurp dashboard to run them.');",
  `  ${next("Delete the inbox")}`,
  "} else {",
  "  pm.collectionVariables.set('phoneNumberId', numbers[0].id);",
  "  pm.collectionVariables.set('phoneNumber', numbers[0].phoneNumber);",
  "}",
];

export const aiExtraction = {
  file: "ai-extraction.postman_collection.json",
  collection: collection({
    name: "MailSlurp: AI extraction, turn email and SMS into JSON",
    description: md([
      `![AI data extraction with MailSlurp](${ASSET_BASE}/banner-ai-extraction.png)`,
      "",
      "Pull structured data out of real emails, SMS and attachments with a JSON schema you define: order numbers, totals, line items, codes, dates. Then check content with plain-language assertions instead of brittle regular expressions.",
      "",
      "## Run it",
      "",
      `1. [Create a free MailSlurp account](${SIGNUP_URL}) and copy your [API key](${API_KEY_URL}).`,
      "2. Fork this collection and the **MailSlurp** environment, then paste the key into `apiKey`.",
      "3. Run the collection. It sends itself a sample order confirmation, then extracts and checks it several ways.",
      "",
      "The SMS folder runs only when your account has a phone number; otherwise it is skipped.",
      "",
      "## Which endpoint to use",
      "",
      "| You want to | Use |",
      "| --- | --- |",
      "| Get JSON from one email, SMS or attachment | `POST /ai/structured-content/email`, `/sms` or `/attachment` |",
      "| Get JSON plus the source text each value came from | `POST /ai/messages/extract` |",
      "| Check content in plain language in a test | `POST /ai/messages/assert` |",
      "| Wait for the next message that matches a description | `POST /ai/messages/wait` |",
      "| Reuse the same extraction, including from webhooks | `POST /ai/transformer`, then `/ai/transformer/invoke` |",
    ]),
    items: [
      folder("1. Receive a sample email", [
        request("Create an inbox", "POST", "/inboxes/withOptions", {
          idScope: S,
          body: { name: "AI extraction demo", expiresIn: 3600000, tags: ["postman-ai"] },
          tests: [...t.status([201]), ...t.json(), "pm.collectionVariables.set('inboxId', body.id);", "pm.collectionVariables.set('emailAddress', body.emailAddress);"],
        }),
        request("Upload a receipt attachment", "POST", "/attachments", {
          idScope: S,
          description: "Uploads a short text receipt to attach to the email, so the attachment step has something to read.",
          pre: ["pm.variables.set('receiptBase64', btoa('RECEIPT\\nStore: Ridge Outfitters\\nReceipt no: R-55812\\nDate: 2026-12-04\\nAmount paid: 153.00 USD\\nCard: Visa ending 4242'));"],
          body: { base64Contents: "{{receiptBase64}}", contentType: "text/plain", filename: "receipt.txt" },
          tests: [...t.status([200, 201]), ...t.json(), "pm.collectionVariables.set('attachmentId', body[0]);"],
        }),
        request("Send an order confirmation", "POST", "/inboxes/{inboxId}/confirm", {
          idScope: S,
          description: "Sends a sample order confirmation to the inbox. In your own tests, this is the email your app sends.",
          body: { to: ["{{emailAddress}}"], subject: "Your order A-20931 is confirmed", body: ORDER_EMAIL, isHTML: true, attachments: ["{{attachmentId}}"] },
          tests: [...t.status([201])],
        }),
        request("Wait for the email", "GET", "/waitForLatestEmail", {
          idScope: S,
          query: [{ key: "inboxId", value: "{{inboxId}}" }, { key: "timeout", value: 60000 }],
          tests: [
            ...t.status([200]),
            ...t.json(),
            "pm.collectionVariables.set('emailId', body.id);",
            "pm.collectionVariables.set('receivedAttachmentId', (body.attachments || [])[0]);",
          ],
        }),
      ], "Creates an inbox and sends it an order confirmation with a receipt attached.", { idScope: S }),

      folder("2. Extract JSON", [
        request("Extract order details with a schema", "POST", "/ai/structured-content/email", {
          idScope: S,
          description: "Reads the email body and returns JSON that matches `outputSchema`. Describe fields in the schema to guide the model.",
          body: { emailId: "{{emailId}}", contentSelector: "BODY", instructions: "Extract the order details.", outputSchema: ORDER_SCHEMA },
          tests: [
            ...t.status([200]),
            ...t.json(),
            "const order = body.result;",
            "pm.test('Order number extracted', function () { pm.expect(order.orderNumber).to.include('A-20931'); });",
            "pm.test('Customer first name extracted', function () { pm.expect(order.customerFirstName).to.eql('Priya'); });",
            "pm.test('Total extracted as a number', function () { pm.expect(order.total).to.eql(153); });",
            "pm.test('Two line items', function () { pm.expect(order.items.filter(function (i) { return !/shipping/i.test(i.name); }).length).to.eql(2); });",
          ],
        }),
        request("Extract with source evidence", "POST", "/ai/messages/extract", {
          idScope: S,
          description: "Returns the extracted data together with the exact text each value was taken from, so you can show or audit why a value was chosen.",
          body: {
            message: { type: "EMAIL", id: "{{emailId}}" },
            outputSchema: { type: "object", properties: { orderNumber: { type: "string" }, estimatedDelivery: { type: "string" } }, required: ["orderNumber"] },
            instructions: "Extract the order number and the estimated delivery date.",
            timeout: 60000,
            aiOptions: AI,
          },
          tests: [
            ...t.status([200]),
            ...t.json(),
            "pm.test('Extraction succeeded', function () { pm.expect(body.successful).to.eql(true); });",
            "pm.test('Order number in data', function () { pm.expect(body.data.orderNumber).to.include('A-20931'); });",
            "pm.test('Evidence returned', function () { pm.expect(body.extractionEvidence).to.be.an('object'); });",
          ],
        }),
        request("Read the attached receipt", "POST", "/ai/structured-content/attachment", {
          idScope: S,
          description: "Extracts fields from an attachment. Works with PDFs, images (with OCR), spreadsheets and text files.",
          pathVars: {},
          body: {
            attachmentId: "{{receivedAttachmentId}}",
            emailId: "{{emailId}}",
            instructions: "Extract the receipt number and amount paid.",
            outputSchema: { type: "object", properties: { receiptNumber: { type: "string" }, amountPaid: { type: "number" } }, required: ["receiptNumber", "amountPaid"] },
          },
          tests: [
            ...t.status([200]),
            ...t.json(),
            "pm.test('Receipt number extracted', function () { pm.expect(body.result.receiptNumber).to.eql('R-55812'); });",
            "pm.test('Amount extracted', function () { pm.expect(body.result.amountPaid).to.eql(153); });",
          ],
        }),
      ], "Three ways to get structured data out of a message.", { idScope: S }),

      folder("3. Assert in plain language", [
        request("Check the email content", "POST", "/ai/messages/assert", {
          idScope: S,
          description: "Evaluates each assertion against the message and returns PASS, FAIL or INCONCLUSIVE with a reason. Useful for content that changes wording but must keep its meaning.",
          body: {
            message: { type: "EMAIL", id: "{{emailId}}" },
            assertions: [
              { id: "thanks-customer", prompt: "The email thanks the customer by first name." },
              { id: "has-total", prompt: "The email states an order total of $153.00." },
              { id: "free-shipping", prompt: "Shipping is free." },
            ],
            timeout: 60000,
            aiOptions: AI,
          },
          tests: [
            ...t.status([200]),
            ...t.json(),
            "pm.test('All assertions pass', function () { pm.expect(body.assertionStatus, JSON.stringify(body.assertions)).to.eql('PASS'); });",
          ],
        }),
        request("Catch a wrong claim", "POST", "/ai/messages/assert", {
          idScope: S + "-fail",
          description: "The same check with an assertion that is false for this email. The response explains why it failed.",
          body: {
            message: { type: "EMAIL", id: "{{emailId}}" },
            assertions: [{ id: "express", prompt: "The order ships by express overnight delivery." }],
            timeout: 60000,
            aiOptions: AI,
          },
          tests: [
            ...t.status([200]),
            ...t.json(),
            "pm.test('False assertion is reported as FAIL', function () { pm.expect(body.assertionStatus).to.eql('FAIL'); });",
            "pm.test('Failed assertion is named', function () { pm.expect(body.failedAssertionIds).to.include('express'); });",
          ],
        }),
      ], "Describe what must be true and let MailSlurp check it.", { idScope: S }),

      folder("4. Reusable transformers", [
        request("Create a transformer", "POST", "/ai/transformer", {
          idScope: S,
          description: "Saves an extraction (instructions plus schema) so you can apply it by ID, from the API or automatically to a webhook.",
          body: { name: "Order confirmation", instructions: ["Extract the order number, customer first name and total."], outputSchema: ORDER_SCHEMA },
          tests: [...t.status([200, 201]), ...t.json(), "pm.collectionVariables.set('transformerId', body.id);"],
        }),
        request("Run the transformer on the email", "POST", "/ai/transformer/invoke", {
          idScope: S,
          body: { aiTransformId: "{{transformerId}}", entityId: "{{emailId}}", entityType: "EMAIL", contentSelector: "BODY", saveResults: false },
          tests: [
            ...t.status([200]),
            ...t.json(),
            "const result = body.result || body.structuredContent || {};",
            "pm.test('Transformer returned the order number', function () { pm.expect(JSON.stringify(body)).to.include('A-20931'); });",
          ],
        }),
        request("Delete the transformer", "DELETE", "/ai/transformer/{id}", { idScope: S, pathVars: { id: "{{transformerId}}" }, tests: t.status([200, 204]) }),
      ], "Save an extraction once and reuse it.", { idScope: S }),

      folder("5. SMS (needs a phone number)", [
        request("Find a phone number", "GET", "/phone/numbers", {
          idScope: S,
          query: [{ key: "size", value: 1 }],
          description: "Uses the first phone number in your account. If there is none, the collection skips to clean-up.",
          tests: [...t.status([200]), ...t.json(), ...skipSmsIfNoPhone],
        }),
        request("Get the latest SMS", "POST", "/waitForLatestSms", {
          idScope: S,
          description: "Returns the newest text message received by the number, waiting up to 60 seconds. Text the number from your phone to try it.",
          body: { phoneNumberId: "{{phoneNumberId}}", timeout: 60000 },
          tests: [...t.status([200]), ...t.json(), "pm.collectionVariables.set('smsId', body.id);"],
        }),
        request("Extract JSON from the SMS", "POST", "/ai/structured-content/sms", {
          idScope: S,
          body: {
            smsId: "{{smsId}}",
            instructions: "Extract the sender's intent and any code, link or date in the message.",
            outputSchema: { type: "object", properties: { intent: { type: "string" }, code: { type: "string" }, link: { type: "string" }, date: { type: "string" } }, required: ["intent"] },
          },
          tests: [...t.status([200]), ...t.json(), "pm.test('Intent extracted', function () { pm.expect(body.result.intent).to.be.a('string'); });"],
        }),
      ], "The same extraction works on text messages.", { idScope: S }),

      folder("6. Clean up", [
        request("Delete the inbox", "DELETE", "/inboxes/{inboxId}", { idScope: S, tests: t.status([204]) }),
      ], undefined, { idScope: S }),
    ],
    vars: { inboxId: "", emailAddress: "", emailId: "", attachmentId: "", receivedAttachmentId: "", transformerId: "", phoneNumberId: "", phoneNumber: "", smsId: "" },
  }),
};
