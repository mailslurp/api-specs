// Renders the collection and workspace banners in assets/ from MailSlurp product artwork
// in assets/source (copied from the Landing repository's approved artwork).
//   PLAYWRIGHT=/path/to/node_modules/@playwright/test node src/banners.mjs
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const assets = path.resolve(here, "../assets");
const source = path.join(assets, "source");

export const banners = [
  { file: "banner-reference.png", art: "code-sdks.png", title: "MailSlurp API", text: "Real email inboxes and phone numbers on demand, plus device previews, inbox placement, audits and AI extraction." },
  { file: "banner-get-started.png", art: "independent-inboxes-v1.png", title: "Send and receive email", text: "Create real inboxes, send between them, and read every message in your tests." },
  { file: "banner-wait-extract.png", art: "matching-extraction-v1.png", title: "Wait for email, extract what matters", text: "Hold the request until the email arrives, then pull out codes, links and text." },
  { file: "banner-otp.png", art: "otp-extraction-v1.png", title: "OTP and 2FA testing", text: "Sign-up codes, password resets, SMS verification and authenticator codes, end to end." },
  { file: "banner-device-previews.png", art: "devices-lightmode-darkmode.png", title: "Device previews", text: "Screenshots of your email in Gmail, Outlook, Apple Mail, iPhone and Android, light and dark." },
  { file: "banner-inbox-placement.png", art: "folder-outcomes-refined.png", title: "Inbox placement testing", text: "See whether your email lands in the inbox or spam at Gmail, Outlook, Yahoo and business mail." },
  { file: "banner-ai-extraction.png", art: "ai-extraction.png", title: "AI extraction", text: "Turn emails, SMS and attachments into JSON with your own schema." },
  { file: "banner-deliverability.png", art: "findings-concept.png", title: "Email audit and domain health", text: "Broken links and images, client support, SPF, DKIM, DMARC and blacklists, before you send." },
  { file: "banner-tracking.png", art: "webhooks-automations-v1.png", title: "Open and click tracking", text: "Track opens and clicks for email sent with any provider." },
  { file: "banner-mcp.png", art: "ai-agent-clients-cluster.png", title: "MailSlurp MCP server", text: "Give Claude, ChatGPT, Cursor and other AI clients real inboxes, codes and email tests." },
  { file: "banner-workspace.png", art: "devices-lightmode-darkmode.png", title: "Email and SMS testing in Postman", text: "Ready-to-run collections for inboxes, OTP, device previews, inbox placement and AI extraction." },
];

function html(b) {
  const logo = pathToFileURL(path.join(source, "mailslurp-logo-text-dark-transparent.svg")).href;
  const art = pathToFileURL(path.join(source, b.art)).href;
  return `<!doctype html><html><head><meta charset="utf-8"><style>
  html,body{margin:0}
  body{width:1600px;height:480px;background:#ffffff;font-family:"Helvetica Neue",Arial,sans-serif;color:#0f172a;display:flex;align-items:center;box-sizing:border-box;border-bottom:1px solid #e2e8f0}
  .copy{flex:0 0 780px;padding:0 0 0 96px}
  .logo{height:92px;display:block;margin:-20px 0 24px -14px}
  h1{font-size:64px;line-height:1.05;letter-spacing:-1.5px;margin:0 0 22px;font-weight:700}
  p{font-size:28px;line-height:1.4;margin:0;color:#475569;max-width:660px}
  .art{flex:1;height:480px;display:flex;align-items:center;justify-content:center;padding:36px 72px 36px 24px;box-sizing:border-box}
  .art img{max-width:100%;max-height:100%;object-fit:contain;mix-blend-mode:multiply}
  </style></head><body><div class="copy"><img class="logo" src="${logo}" alt=""><h1>${b.title}</h1><p>${b.text}</p></div><div class="art"><img src="${art}" alt=""></div></body></html>`;
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const mod = process.env.PLAYWRIGHT || "playwright";
  const { chromium } = await import(mod.startsWith("/") ? pathToFileURL(path.join(mod, "index.mjs")).href : mod);
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1600, height: 480 } });
  const tmp = path.join(assets, ".banner.html");
  for (const b of banners) {
    fs.writeFileSync(tmp, html(b));
    await page.goto(pathToFileURL(tmp).href);
    await page.waitForLoadState("networkidle");
    await page.screenshot({ path: path.join(assets, b.file) });
    console.log(b.file);
  }
  fs.rmSync(tmp);
  await browser.close();
}
