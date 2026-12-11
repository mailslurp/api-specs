import { request, folder, collection, md, t, ASSET_BASE, SIGNUP_URL, API_KEY_URL } from "../lib.mjs";

const S = "tracking";

export const tracking = {
  file: "tracking.postman_collection.json",
  collection: collection({
    name: "MailSlurp: Open and click tracking for any email",
    description: md([
      `![Email open and click tracking with MailSlurp](${ASSET_BASE}/banner-tracking.png)`,
      "",
      "Add open and click tracking to email you send with any provider. MailSlurp rewrites the links and adds an open pixel for each recipient and returns the HTML; you send it however you already send email, then read opens and clicks per recipient, link and client.",
      "",
      "## Run it",
      "",
      `1. [Create a free MailSlurp account](${SIGNUP_URL}) and copy your [API key](${API_KEY_URL}).`,
      "2. Fork this collection and the **MailSlurp** environment, then paste the key into `apiKey`.",
      "3. Run the collection. It sends the tracked email to a MailSlurp inbox, then loads the pixel and the link the way a mail client would, so events appear straight away.",
      "",
      "Opens are a signal, not proof: some clients load images automatically and some block them. Clicks and replies are stronger evidence of engagement.",
    ]),
    items: [
      folder("1. Create a tracked email", [
        request("Create an inbox to receive it", "POST", "/inboxes/withOptions", {
          idScope: S,
          body: { name: "Tracking demo", expiresIn: 3600000, tags: ["postman-tracking"] },
          tests: [...t.status([201]), ...t.json(), "pm.collectionVariables.set('inboxId', body.id);", "pm.collectionVariables.set('emailAddress', body.emailAddress);"],
        }),
        request("Add tracking to the email HTML", "POST", "/email-tracking/emails", {
          idScope: S,
          description: "Returns HTML for each recipient with tracked links and an open pixel. Nothing is sent: send `emails[].html` with your own provider.",
          body: {
            subject: "Your order has shipped",
            html: "<p>Hi Sam, order #10482 is on its way.</p><p><a href=\"https://example.com/track/10482\">Track your parcel</a></p>",
            recipients: [{ email: "{{emailAddress}}", externalId: "crm-123" }],
            campaign: "postman-demo",
            trackOpens: true,
            trackClicks: true,
            output: "PER_RECIPIENT",
          },
          tests: [
            ...t.status([200, 201]),
            ...t.json(),
            "const email = body.emails[0];",
            "pm.test('Links were rewritten', function () { pm.expect(email.html).to.include(body.trackingHost); });",
            "pm.collectionVariables.set('trackedEmailId', email.id);",
            "pm.collectionVariables.set('trackedHtml', JSON.stringify(email.html));",
            "pm.collectionVariables.set('pixelUrl', email.pixelUrl);",
            "pm.collectionVariables.set('clickUrl', email.html.match(/href=\\\"([^\\\"]+\\/c\\/[^\\\"]+)\\\"/)[1]);",
          ],
        }),
        request("Send it", "POST", "/inboxes/{inboxId}/confirm", {
          idScope: S,
          description: "Sends the tracked HTML. Any provider works; this example uses the inbox itself.",
          bodyRaw: { mode: "raw", raw: "{\n  \"to\": [\"{{emailAddress}}\"],\n  \"subject\": \"Your order has shipped\",\n  \"body\": {{trackedHtml}},\n  \"isHTML\": true\n}", options: { raw: { language: "json" } } },
          body: null,
          tests: [...t.status([201])],
        }),
      ], "Instrument the HTML, then send it with any provider.", { idScope: S }),

      folder("2. Open and click", [
        request("Load the open pixel", "GET", "", {
          idScope: S + "-pixel",
          rawUrl: "{{pixelUrl}}",
          auth: { type: "noauth" },
          accept: "image/gif,image/*",
          description: "What a mail client does when it shows images. Normally your recipient's client makes this request.",
          tests: [...t.status([200])],
        }),
        request("Click the tracked link", "GET", "", {
          idScope: S + "-click",
          rawUrl: "{{clickUrl}}",
          auth: { type: "noauth" },
          accept: "text/html",
          protocolProfileBehavior: { followRedirects: false },
          description: "Tracked links record the click and redirect to the original URL.",
          tests: [...t.status([301, 302, 303, 307]), "pm.test('Redirects to the original link', function () { pm.expect(pm.response.headers.get('Location')).to.eql('https://example.com/track/10482'); });"],
        }),
      ], "Simulate the recipient so the next folder has events to show.", { idScope: S }),

      folder("3. Read engagement", [
        request("Get events for the email", "GET", "/email-tracking/emails/{id}/events", {
          idScope: S,
          pathVars: { id: "{{trackedEmailId}}" },
          pre: ["setTimeout(function () {}, 3000);"],
          description: "Lists opens and clicks for one recipient's email, with time, link and client details.",
          tests: [...t.status([200]), ...t.json(), "const events = body.content || body.events || body;", "pm.test('Click was recorded', function () { pm.expect(JSON.stringify(events)).to.match(/CLICK/i); });"],
        }),
        request("Get the recipient list", "GET", "/email-tracking/recipients", {
          idScope: S,
          query: [{ key: "campaign", value: "postman-demo" }],
          description: "One row per recipient with first open, last click and counts. Filter by campaign or tag.",
          tests: [...t.status([200])],
        }),
        request("Get the summary", "GET", "/email-tracking/summary", {
          idScope: S,
          query: [{ key: "campaign", value: "postman-demo" }],
          tests: [...t.status([200])],
        }),
      ], "See who opened and clicked.", { idScope: S }),

      folder("4. Clean up", [
        request("Delete the inbox", "DELETE", "/inboxes/{inboxId}", { idScope: S, tests: t.status([204]) }),
      ], undefined, { idScope: S }),
    ],
    vars: { inboxId: "", emailAddress: "", trackedEmailId: "", trackedHtml: "", pixelUrl: "", clickUrl: "" },
  }),
};
