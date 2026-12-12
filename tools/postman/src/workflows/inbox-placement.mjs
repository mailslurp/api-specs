import { request, folder, collection, md, t, next, ASSET_BASE, SIGNUP_URL, API_KEY_URL } from "../lib.mjs";

const S = "inbox-placement";

const resultsVisualizer = [
  "const template = `",
  "<style>body{font-family:Arial,sans-serif;margin:16px;color:#111827} table{border-collapse:collapse;width:100%;font-size:14px} th,td{text-align:left;padding:8px 10px;border-bottom:1px solid #e5e7eb} th{color:#6b7280;font-weight:normal} .INBOX{color:#047857;font-weight:bold} .SPAM,.JUNK{color:#b91c1c;font-weight:bold} .WAITING{color:#9ca3af} .PROMOTIONS,.UPDATES,.OTHER{color:#92400e;font-weight:bold}</style>",
  "<h2 style='margin:0 0 4px'>Inbox placement</h2>",
  "<p style='margin:0 0 16px'>{{inbox}} inbox · {{spam}} spam · {{missing}} not received · {{total}} seed inboxes</p>",
  "<table><tr><th>Provider</th><th>Seed inbox</th><th>Folder</th></tr>{{#each rows}}<tr><td>{{provider}}</td><td>{{address}}</td><td class='{{folder}}'>{{folder}}</td></tr>{{/each}}</table>`;",
  "const run = body.run || {};",
  "const remote = body.results || {};",
  "const list = remote.targets || [];",
  "const rows = list.map(function (r) { return { provider: r.provider || '', address: r.seedAddress || '', folder: String(r.placementFolder || r.placementVerdict || 'WAITING').toUpperCase().replace('JUNKEMAIL', 'JUNK') }; });",
  "pm.visualizer.set(template, { inbox: run.inboxTargets, spam: run.spamTargets, missing: run.notReceivedTargets, total: run.totalTargets, rows: rows });",
];

export const inboxPlacement = {
  file: "inbox-placement.postman_collection.json",
  collection: collection({
    name: "MailSlurp: Inbox placement test, inbox or spam",
    description: md([
      `![Inbox placement testing with MailSlurp](${ASSET_BASE}/banner-inbox-placement.png)`,
      "",
      "Find out whether your email reaches the inbox or the spam folder at Gmail, Outlook, Yahoo and business mail providers. MailSlurp gives you a list of seed addresses and a tracking token; you send your real email to the seeds, and MailSlurp reports which folder each copy landed in.",
      "",
      "## Run it",
      "",
      `1. [Create a free MailSlurp account](${SIGNUP_URL}) and copy your [API key](${API_KEY_URL}).`,
      "2. Fork this collection and the **MailSlurp** environment, then paste the key into `apiKey`.",
      "3. Run the collection. It prepares a test, sends a sample email from a MailSlurp inbox to the seed list, confirms the send, and checks results every 20 seconds for up to 5 minutes.",
      "4. Open **Get the results** and choose **Visualize** for a per-provider table.",
      "",
      "Preparing a test is free. Confirming the send uses one inbox placement test from your plan.",
      "",
      "## Test your own email",
      "",
      "The sample sends from a MailSlurp address, which tests MailSlurp's sending reputation, not yours. To test your own domain and content:",
      "",
      "1. Run **Prepare a placement test**, then **Download the seed list** and import the CSV into your email platform (Mailchimp, Klaviyo, Braze, SendGrid, Customer.io or any other).",
      "2. Put the `trackingToken` from the prepare response in the subject or body of the email.",
      "3. Send it to the seed list with your normal sender, then run **Confirm the email was sent** and the results requests.",
      "",
      "Or skip the manual step with **Scheduled placement tests** in the reference collection, which connects your sending provider and runs tests on a schedule.",
    ]),
    items: [
      folder("1. Prepare a test", [
        request("Prepare a placement test", "POST", "/inbox-placement-tests/prepare", {
          idScope: S,
          description: "Reserves seed addresses for one test and returns them with a tracking token. Nothing is sent and nothing is charged yet. The reservation lasts 30 minutes.",
          body: { requestedSegment: "ALL_INBOXES", addressFormat: "COMMA", publicShareRequested: false },
          tests: [
            ...t.status([200, 201]),
            ...t.json(),
            "pm.test('Seed addresses returned', function () { pm.expect(body.seedAddresses.length).to.be.above(0); });",
            "pm.test('Tracking token returned', function () { pm.expect(body.trackingToken).to.be.a('string'); });",
            "pm.collectionVariables.set('placementTestId', body.id);",
            "pm.collectionVariables.set('trackingToken', body.trackingToken);",
            "pm.collectionVariables.set('seedAddresses', JSON.stringify(body.seedAddresses));",
            "console.log(body.seedAddresses.length + ' seed inboxes, token ' + body.trackingToken + ', expires ' + body.expiresAt);",
          ],
        }),
        request("Download the seed list", "GET", "/inbox-placement-tests/{id}/seed-list.csv", {
          idScope: S,
          accept: "text/csv",
          pathVars: { id: "{{placementTestId}}" },
          description: "Downloads the seed addresses as a CSV you can import into your email platform as a list or segment.",
          tests: [...t.status([200]), "pm.test('CSV has a row per seed', function () { pm.expect(pm.response.text().trim().split('\\n').length).to.be.above(JSON.parse(pm.collectionVariables.get('seedAddresses')).length - 1); });"],
        }),
      ], "Reserve seed inboxes and get the token that identifies your email.", { idScope: S }),

      folder("2. Send a sample email", [
        request("Create a sender inbox", "POST", "/inboxes/withOptions", {
          idScope: S,
          description: "Creates a MailSlurp inbox to send the sample from. Skip this folder when you send with your own platform.",
          body: { name: "Placement test sender", expiresIn: 3600000, tags: ["postman-placement"] },
          tests: [...t.status([201]), ...t.json(), "pm.collectionVariables.set('senderInboxId', body.id);"],
        }),
        request("Send the email to the seed list", "POST", "/inboxes/{inboxId}/confirm", {
          idScope: S,
          pathVars: { inboxId: "{{senderInboxId}}" },
          description: "Sends one email to every seed address. The tracking token goes in the subject so MailSlurp can match each copy to this test.",
          pre: ["pm.variables.set('seedList', pm.collectionVariables.get('seedAddresses'));"],
          bodyRaw: {
            mode: "raw",
            raw: JSON.stringify(
              {
                to: "{{seedList}}",
                subject: "Your December statement is ready {{trackingToken}}",
                body: "<p>Hi there,</p><p>Your December statement is ready to view in your account.</p><p><a href=\"https://example.com/account\">View statement</a></p><p>Thanks,<br>The Example team</p>",
                isHTML: true,
              },
              null,
              2,
            ).replace('"{{seedList}}"', "{{seedList}}"),
            options: { raw: { language: "json" } },
          },
          body: null,
          tests: [...t.status([201]), ...t.json(), "pm.test('Sent to every seed', function () { pm.expect(body.to.length).to.eql(JSON.parse(pm.collectionVariables.get('seedAddresses')).length); });"],
        }),
        request("Confirm the email was sent", "POST", "/inbox-placement-tests/{id}/confirm-sent", {
          idScope: S,
          pathVars: { id: "{{placementTestId}}" },
          description: "Tells MailSlurp the email went out, which starts result collection. This uses one placement test from your plan. Confirm only after the send succeeds.",
          tests: [...t.status([200]), ...t.json(), "pm.test('Test is running', function () { pm.expect(body.status).to.not.eql('STAGED'); });", "pm.collectionVariables.set('placementChecks', 0);"],
        }),
      ], "This folder sends a sample from a new MailSlurp address. New addresses on shared domains have no sending history, so many providers file them as spam: the result shows how the test reports that. Send from your own domain and platform for a result that reflects your email.", { idScope: S }),

      folder("3. Read the results", [
        request("Check progress", "GET", "/inbox-placement-tests/{id}", {
          idScope: S,
          pathVars: { id: "{{placementTestId}}" },
          description: "Returns counts of seeds that received the email so far. The test script waits 20 seconds and checks again until every seed has reported or 5 minutes pass.",
          pre: [
            "const checks = Number(pm.collectionVariables.get('placementChecks') || 0);",
            "if (checks > 0) { setTimeout(function () {}, 20000); }",
          ],
          tests: [
            ...t.status([200]),
            ...t.json(),
            "const checks = Number(pm.collectionVariables.get('placementChecks') || 0) + 1;",
            "pm.collectionVariables.set('placementChecks', checks);",
            "const reported = (body.inboxTargets || 0) + (body.spamTargets || 0);",
            "console.log('Check ' + checks + ': ' + body.status + ', ' + reported + ' of ' + body.totalTargets + ' seeds reported');",
            "const done = Boolean(body.completedAt) || reported + (body.notReceivedTargets || 0) >= body.totalTargets;",
            "if (!done && checks < 15) {",
            `  ${next("Check progress")}`,
            "} else {",
            "  pm.test('Seed inboxes reported a folder', function () { pm.expect(reported).to.be.above(0); });",
            "}",
          ],
        }),
        request("Get the results", "GET", "/inbox-placement-tests/{id}/results", {
          idScope: S,
          pathVars: { id: "{{placementTestId}}" },
          description: "Returns the folder each seed copy landed in (inbox, spam or not received) and a placement score from 0 to 10, where higher is better. Open **Visualize** for a table.",
          tests: [...t.status([200]), ...t.json(), "pm.test('Results include the run', function () { pm.expect(body.run.id).to.eql(pm.collectionVariables.get('placementTestId')); });", ...resultsVisualizer],
        }),
        request("Get the analysis", "GET", "/inbox-placement-tests/{id}/analysis", {
          idScope: S,
          pathVars: { id: "{{placementTestId}}" },
          description: "Explains the result: sender setup (SPF, DKIM, DMARC) and content checks that commonly affect placement.",
          tests: [...t.status([200]), ...t.json(), "pm.test('Setup checks returned', function () { pm.expect(body.setupItems).to.be.an('array'); });"],
        }),
        request("Export the results as CSV", "GET", "/inbox-placement-tests/{id}/results/export", {
          idScope: S,
          accept: "*/*",
          pathVars: { id: "{{placementTestId}}" },
          description: "Downloads one row per seed inbox with provider, folder and timing.",
          tests: [...t.status([200])],
        }),
      ], "Watch the seeds report in, then read the per-provider results.", { idScope: S }),

      folder("4. Clean up", [
        request("Delete the sender inbox", "DELETE", "/inboxes/{inboxId}", { idScope: S, pathVars: { inboxId: "{{senderInboxId}}" }, tests: t.status([204]) }),
      ], undefined, { idScope: S }),
    ],
    vars: { placementTestId: "", trackingToken: "", seedAddresses: "[]", senderInboxId: "", placementChecks: "0" },
  }),
};
