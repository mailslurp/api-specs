import { request, folder, collection, md, t, next, ASSET_BASE, SIGNUP_URL, API_KEY_URL } from "../lib.mjs";

const S = "device-previews";

const HTML = `<!doctype html>
<html><head><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light dark"></head>
<body style="margin:0;background:#f4f5f7;font-family:Arial,Helvetica,sans-serif">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:24px">
<table role="presentation" width="600" cellpadding="0" cellspacing="0" style="max-width:600px;width:100%;background:#ffffff;border-radius:6px">
<tr><td style="padding:32px 32px 8px"><h1 style="margin:0;font-size:24px;color:#111827">Your order has shipped</h1></td></tr>
<tr><td style="padding:8px 32px;color:#374151;font-size:16px;line-height:24px">Hi Sam, order #10482 is on its way and should arrive on Thursday.</td></tr>
<tr><td style="padding:16px 32px 32px"><a href="https://example.com/track/10482" style="display:inline-block;background:#0f766e;color:#ffffff;padding:12px 20px;text-decoration:none;border-radius:4px;font-weight:bold">Track your parcel</a></td></tr>
</table></td></tr></table></body></html>`;

// Postman Visualizer: a grid of screenshots, one per client.
const visualizer = [
  "const template = `",
  "<style>body{font-family:Arial,sans-serif;margin:16px;color:#111827} .grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(220px,1fr));gap:16px} figure{margin:0;border:1px solid #e5e7eb;border-radius:6px;overflow:hidden;background:#fff} img{width:100%;display:block;max-height:420px;object-fit:cover;object-position:top} figcaption{padding:8px 10px;font-size:13px;border-top:1px solid #e5e7eb} .muted{color:#6b7280}</style>",
  "<h2 style='margin:0 0 4px'>{{subject}}</h2><p class='muted' style='margin:0 0 16px'>{{count}} screenshots. Links expire after 30 minutes; send this request again to refresh them.</p>",
  "<div class='grid'>{{#each shots}}<figure><a href='{{url}}' target='_blank'><img src='{{url}}' alt='{{label}}'></a><figcaption><strong>{{label}}</strong><br><span class='muted'>{{detail}}</span></figcaption></figure>{{/each}}</div>`;",
  "const targets = {};",
  "(body.targets || []).forEach(function (x) { targets[x.id] = x; });",
  "const shots = (body.screenshots || []).filter(function (s) { return s.isPrimary && s.accessUrl; }).map(function (s) {",
  "  const target = targets[s.targetId] || {};",
  "  const names = { gmail_chromium_web: 'Gmail web', outlook_chromium_web: 'Outlook web', yahoo_chromium_web: 'Yahoo Mail web', ios_mail_physical_device: 'Apple Mail, iPhone', ipados_mail_physical_device: 'Apple Mail, iPad', gmail_ios_physical_device: 'Gmail app, iPhone', outlook_ios_physical_device: 'Outlook app, iPhone', gmail_android_emulator: 'Gmail app, Android', outlook_android_emulator: 'Outlook app, Android', apple_mail_macos: 'Apple Mail, Mac', outlook_classic_windows: 'Outlook classic, Windows', outlook_new_windows: 'New Outlook, Windows' };",
  "  const key = String(target.clientProfile || '').replace(/_dark$/, '');",
  "  const label = (names[key] || target.clientProfile || s.title) + (target.colorScheme === 'dark' ? ', dark mode' : '');",
  "  return { url: s.accessUrl, label: label, detail: ({ ios: 'iOS', ipados: 'iPadOS', android: 'Android', macos: 'macOS', windows: 'Windows', linux: 'Web browser' }[target.platform] || target.platform || '') + (s.width ? ' · ' + s.width + 'x' + s.height : '') };",
  "});",
  "pm.visualizer.set(template, { subject: body.run && body.run.sourceSubject, count: shots.length, shots: shots });",
];

export const devicePreviews = {
  file: "device-previews.postman_collection.json",
  collection: collection({
    name: "MailSlurp: Device previews, email screenshots on real clients",
    description: md([
      `![Email device previews with MailSlurp](${ASSET_BASE}/banner-device-previews.png)`,
      "",
      "See how an email looks in Gmail, Outlook, Apple Mail, iPhone, iPad and Android, in light and dark mode, before you send it. Send HTML to the API, wait for the run to finish, then open the **Visualize** tab on the results request to see every screenshot side by side.",
      "",
      "## Run it",
      "",
      `1. [Create a free MailSlurp account](${SIGNUP_URL}) and copy your [API key](${API_KEY_URL}).`,
      "2. Fork this collection and the **MailSlurp** environment, then paste the key into `apiKey`.",
      "3. Edit the HTML in **Create a preview run from HTML** (or keep the sample), then run the collection.",
      "4. Open **Get the results** and choose **Visualize** in the response pane.",
      "",
      "Each run uses device preview credits, one per client. The sample asks for four clients; edit `targets` in the request body or set `allTargets` to `true` for every client.",
      "",
      "## Other ways to start a run",
      "",
      "- **From an email you sent to MailSlurp**: `POST /emails/{emailId}/device-previews` renders an email received by any inbox, so you can test what your own app or ESP sends.",
      "- **From an `.eml` file or raw MIME**: `POST /emails/device-previews/import/file` or `/import/raw`.",
      "- **From your ESP**: send a campaign to your preview address and read runs from `/emails/device-previews/email-runs`.",
      "",
      "Results stay in your [MailSlurp dashboard](https://app.mailslurp.com/device-previews/) as well, where teammates can comment, approve and share them.",
    ]),
    items: [
      folder("1. Choose clients", [
        request("List available clients", "GET", "/device-preview-targets", {
          idScope: S,
          description: "Lists every email client you can render on, with its platform, light or dark appearance and credit cost. Use the `target` values in the next request.",
          tests: [
            ...t.status([200]),
            ...t.json(),
            "const targets = Array.isArray(body) ? body : body.targets;",
            "pm.test('Clients are listed', function () { pm.expect(targets.length).to.be.above(0); });",
            "console.log('Available clients: ' + targets.map(function (x) { return x.target; }).join(', '));",
          ],
        }),
      ], "Every target is a real client: a browser session for webmail, an emulator for Android and a physical device for iOS.", { idScope: S }),

      folder("2. Render an email", [
        request("Create a preview run from HTML", "POST", "/emails/device-previews/import/html", {
          idScope: S,
          description: "Wraps the HTML in a MIME message and starts rendering it on the requested clients. Returns a run ID straight away; rendering continues in the background.",
          body: {
            html: HTML,
            subject: "Your order has shipped",
            from: "orders@example.com",
            sourceAlias: "postman",
            options: { targets: ["gmail_chromium_web", "outlook_chromium_web", "ios_mail_physical_device", "gmail_android_emulator"] },
          },
          tests: [
            ...t.status([200, 201]),
            ...t.json(),
            "pm.test('Run was created', function () { pm.expect(body.run.runId).to.be.a('string'); });",
            "pm.collectionVariables.set('runId', body.run.runId);",
            "pm.collectionVariables.set('waitAttempts', 0);",
          ],
        }),
        request("Wait for the run to finish", "GET", "/emails/device-previews/{runId}/wait", {
          idScope: S,
          query: [
            { key: "timeoutMillis", value: 55000, description: "Up to 60000 per call. The collection calls again until the run finishes." },
            { key: "pollIntervalMillis", value: 3000 },
          ],
          description: "Holds the request for up to 55 seconds while the clients render. If the run is still going, the test script runs this request again, up to 8 times. Most runs finish in one to three minutes.",
          tests: [
            ...t.status([200]),
            ...t.json(),
            "const attempts = Number(pm.collectionVariables.get('waitAttempts') || 0) + 1;",
            "pm.collectionVariables.set('waitAttempts', attempts);",
            "if (body.timedOut && attempts < 8) {",
            "  console.log('Run ' + body.run.status + ', ' + body.run.screenshotCount + ' screenshots so far. Waiting again.');",
            `  ${next("Wait for the run to finish")}`,
            "} else {",
            "  pm.test('Run finished', function () { pm.expect(body.timedOut).to.eql(false); });",
            "  pm.test('Run completed', function () { pm.expect(body.run.status).to.be.oneOf(['COMPLETE', 'PARTIAL']); });",
            "}",
          ],
        }),
        request("Get the results", "GET", "/emails/device-previews/{runId}/results", {
          idScope: S,
          description: "Returns each client target and its screenshots. Open **Visualize** to see the screenshot grid. Each screenshot has a signed `accessUrl` that works for 30 minutes.",
          tests: [
            ...t.status([200]),
            ...t.json(),
            "pm.test('Every client has a screenshot', function () {",
            "  pm.expect(body.screenshots.filter(function (s) { return s.isPrimary; }).length).to.eql(body.targets.length);",
            "});",
            "const primary = body.screenshots.find(function (s) { return s.isPrimary; });",
            "if (primary) { pm.collectionVariables.set('screenshotId', primary.screenshotId); }",
            ...visualizer,
          ],
        }),
        request("Download one screenshot", "GET", "/emails/device-previews/{runId}/screenshots/{screenshotId}/image", {
          idScope: S,
          accept: "image/png",
          description: "Downloads a screenshot as a PNG. Postman shows it in the response pane; save it with **Save response to file**.",
          tests: [...t.status([200]), "pm.test('Response is a PNG', function () { pm.expect(pm.response.headers.get('Content-Type')).to.include('image/png'); });"],
        }),
      ], "Start a run, wait for it, then look at the screenshots.", { idScope: S }),

      folder("3. Share and approve", [
        request("Create a share link", "POST", "/emails/device-previews/{runId}/share-links", {
          idScope: S,
          description: "Creates a public link to the results that anyone can open without a MailSlurp account, for example a client or a teammate in Slack.",
          body: { label: "Shared from Postman" },
          tests: [...t.status([200, 201]), ...t.json(), "pm.test('Share URL returned', function () { pm.expect(body.shareUrl || body.token).to.be.a('string'); });", "pm.collectionVariables.set('shareToken', body.token);", "if (body.shareUrl) { console.log('Share link: ' + body.shareUrl); }"],
        }),
        request("Approve the run", "POST", "/emails/device-previews/{runId}/review", {
          idScope: S,
          description: "Records an approval or a change request on the run. Reviews show in the dashboard history.",
          body: { decision: "APPROVED", comment: "Looks good on every client." },
          tests: [...t.status([200, 201])],
        }),
        request("Get the review history", "GET", "/emails/device-previews/{runId}/review", {
          idScope: S,
          tests: [...t.status([200])],
        }),
      ], "Share results with people outside MailSlurp and record a sign-off.", { idScope: S }),

      folder("4. Check client support before rendering", [
        request("Check HTML and CSS support by client", "POST", "/tools/check-email-features-client-support", {
          idScope: S,
          description: "Scans the HTML for features some clients do not support, such as `border-radius` in Outlook for Windows. Free and instant, so it is a good first check before a render.",
          body: { emailBody: HTML },
          tests: [...t.status([200])],
        }),
      ], "A static check of the HTML, without rendering.", { idScope: S }),
    ],
    vars: { runId: "", screenshotId: "", shareToken: "", waitAttempts: "0" },
  }),
};
