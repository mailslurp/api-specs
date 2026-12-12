import { request, folder, collection, md, t, ASSET_BASE, SIGNUP_URL, API_KEY_URL } from "../lib.mjs";

const S = "deliverability";

const CAMPAIGN_HTML =
  "<html><body style=\"font-family:Arial,sans-serif\"><h1>Winter sale: 30% off outerwear</h1><p>Hi Sam, our winter sale starts today.</p><img src=\"https://example.com/images/winter-sale-hero.jpg\" alt=\"Winter sale\" width=\"600\"><p><a href=\"https://example.com/sale\">Shop the sale</a></p><p style=\"font-size:12px;color:#6b7280\"><a href=\"https://example.com/unsubscribe\">Unsubscribe</a></p></body></html>";

export const deliverability = {
  file: "deliverability.postman_collection.json",
  collection: collection({
    name: "MailSlurp: Email audit, DNS checks and domain monitoring",
    description: md([
      `![Email audit and deliverability checks with MailSlurp](${ASSET_BASE}/banner-deliverability.png)`,
      "",
      "Catch problems before you send: broken links and images, HTML errors, client support gaps and spam triggers in the email itself, and SPF, DKIM, DMARC, BIMI and MX problems on the sending domain. Then watch the domain on a schedule so a DNS change does not quietly send your email to spam.",
      "",
      "## Run it",
      "",
      `1. [Create a free MailSlurp account](${SIGNUP_URL}) and copy your [API key](${API_KEY_URL}).`,
      "2. Fork this collection and the **MailSlurp** environment, then paste the key into `apiKey`.",
      "3. Set the collection variable `domain` to your sending domain (it starts as `github.com`), then run the collection.",
      "",
      "The sample campaign has a broken image on purpose, so the audit reports it.",
      "",
      "Repeating the same check on the same domain or HTML within a short time returns `429 Too Many Requests`. Wait a few minutes, or change `domain` or the HTML, and run it again.",
    ]),
    items: [
      folder("1. Audit an email before sending", [
        request("Audit email HTML", "POST", "/tools/check-email-audit", {
          idScope: S,
          description: "Checks links, images, HTML validity, spelling and email client support in one call, and returns a health score with each issue.",
          body: { fromAddress: "news@{{domain}}", subject: "Winter sale: 30% off outerwear", htmlBody: CAMPAIGN_HTML },
          tests: [
            ...t.status([200]),
            ...t.json(),
            "pm.test('Health score returned', function () { pm.expect(body.healthScore).to.be.a('number'); });",
            "pm.test('Broken image found', function () { pm.expect(body.imageIssueCount).to.be.above(0); });",
            "console.log('Health score ' + body.healthScore + ': ' + body.failingChecks + ' failing of ' + body.totalChecks + ' checks');",
          ],
        }),
        request("Save an audit to compare later", "POST", "/email-audits", {
          idScope: S,
          description: "Runs the same audit and stores it, so you can track fixes over time and compare two versions with `/email-audits/{auditId}/compare/{otherAuditId}`.",
          body: { fromAddress: "news@{{domain}}", subject: "Winter sale: 30% off outerwear", htmlBody: CAMPAIGN_HTML },
          tests: [...t.status([200, 201]), ...t.json(), "pm.collectionVariables.set('auditId', body.id);"],
        }),
        request("Get the saved audit", "GET", "/email-audits/{auditId}", {
          idScope: S,
          tests: [...t.status([200]), ...t.json(), "pm.test('Audit has an analysis', function () { pm.expect(body.analysis).to.be.an('object'); });"],
        }),
      ], "Find content problems in the HTML before it reaches anyone.", { idScope: S }),

      folder("2. Check the sending domain", [
        request("Check SPF, DKIM, DMARC, BIMI and MX", "POST", "/tools/check-email-auth-stack", {
          idScope: S,
          description: "Checks every email authentication record for the domain at once and explains each finding. Add `dkimSelector` to check a specific DKIM key.",
          body: { domain: "{{domain}}" },
          tests: [
            ...t.status([200]),
            ...t.json(),
            "pm.test('Domain status returned', function () { pm.expect(body.status).to.be.oneOf(['HEALTHY', 'DEGRADED', 'FAILING', 'UNHEALTHY', 'CRITICAL']); });",
            "console.log(body.domain + ': ' + body.status + ', score ' + body.healthScore);",
          ],
        }),
        request("Look up the DMARC record", "POST", "/tools/lookup-dmarc-domain", {
          idScope: S,
          description: "Parses the DMARC policy, reporting addresses and alignment settings.",
          body: { host: "{{domain}}" },
          tests: [...t.status([200]), ...t.json(), "pm.test('DMARC record found', function () { pm.expect(body.records.length).to.be.above(0); });"],
        }),
        request("Check blacklists", "POST", "/tools/check-email-blacklists", {
          idScope: S,
          description: "Checks the domain against common DNS blocklists.",
          body: { domain: "{{domain}}" },
          tests: [...t.status([200])],
        }),
      ], "Make sure mailbox providers can verify that your email is really from you.", { idScope: S }),

      folder("3. Verify recipient addresses", [
        request("Verify a list of addresses", "POST", "/email-verification/email-address-list", {
          idScope: S,
          description: "Checks whether each address can receive email, without sending to it. Clean lists before a campaign to reduce bounces.",
          body: { emailAddressList: ["support@github.com", "no-such-mailbox-8812@example.com"] },
          tests: [...t.status([200]), ...t.json()],
        }),
      ], "Remove addresses that would bounce.", { idScope: S }),

      folder("4. Monitor the domain", [
        request("Create a domain monitor", "POST", "/domain-monitor/monitors", {
          idScope: S,
          description: "Checks the domain's DNS and authentication every day and records changes. Add an alert sink (Slack, email or webhook) to be told when something breaks.",
          body: { domain: "{{domain}}", name: "{{domain}} sender health", intervalSeconds: 86400, schedulingEnabled: false },
          tests: [...t.status([200, 201]), ...t.json(), "pm.collectionVariables.set('monitorId', body.id);"],
        }),
        request("Run the monitor now", "POST", "/domain-monitor/monitors/{monitorId}/run-now", {
          idScope: S,
          tests: [...t.status([200, 201]), ...t.json()],
        }),
        request("Get the monitor summary", "GET", "/domain-monitor/monitors/{monitorId}/summary", {
          idScope: S,
          tests: [...t.status([200]), ...t.json()],
        }),
        request("Delete the monitor", "DELETE", "/domain-monitor/monitors/{monitorId}", { idScope: S, tests: t.status([200, 204]) }),
      ], "Keep checking after launch. This example deletes the monitor at the end; keep yours.", { idScope: S }),
    ],
    vars: { domain: "github.com", auditId: "", monitorId: "" },
  }),
};
