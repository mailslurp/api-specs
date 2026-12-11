// OTP and 2FA testing. Built from the tested Newman example in mailslurp/examples
// (postman-newman-otp), with this workspace's auth, setup check and SMS skip added.
import fs from "node:fs";
import { collection, md, next, stableId, ASSET_BASE, SIGNUP_URL, API_KEY_URL } from "../lib.mjs";

const source = JSON.parse(fs.readFileSync(new URL("./source/otp.json", import.meta.url), "utf8"));
const S = "otp";

function convert(items, scope) {
  return items.map((item) => {
    const id = stableId(S, scope, item.name);
    if (item.item) return { ...item, id, item: convert(item.item, `${scope}/${item.name}`) };
    const req = { ...item.request };
    const url = typeof req.url === "string" ? req.url : req.url.raw;
    req.header = (req.header || []).filter((h) => h.key.toLowerCase() !== "x-api-key");
    // The playground apps are Amazon Cognito user pools; they must not receive the MailSlurp key.
    if (url.startsWith("{{cognitoUrl}}")) req.auth = { type: "noauth" };
    const out = { ...item, id, request: req };
    if (item.name === "Find a US phone number") {
      out.event = [
        {
          listen: "test",
          script: {
            type: "text/javascript",
            exec: [
              "pm.test('Status is 200', function () { pm.response.to.have.status(200); });",
              "const numbers = pm.response.json().content || [];",
              "const pinned = pm.environment.get('phoneId');",
              "const phone = pinned ? numbers.find(function (n) { return n.id === pinned; }) : numbers[0];",
              "if (!phone) {",
              "  console.log('No US phone number in this account, so the SMS folder is skipped. Add a number in the MailSlurp dashboard to run it.');",
              `  ${next(null)}`,
              "} else {",
              "  pm.collectionVariables.set('phoneId', phone.id);",
              "  pm.collectionVariables.set('phoneNumber', phone.phoneNumber);",
              "}",
            ],
          },
        },
      ];
    }
    return out;
  });
}

const base = collection({
  name: "MailSlurp: OTP and 2FA testing, email, SMS and authenticator codes",
  description: md([
    `![OTP and 2FA testing with MailSlurp](${ASSET_BASE}/banner-otp.png)`,
    "",
    "Test sign-up confirmation, password reset, SMS verification and authenticator (TOTP) codes end to end. The collection signs up a real user in a demo app with a MailSlurp email address, waits for the confirmation email, extracts the code and confirms the account, then resets the password the same way.",
    "",
    "## Run it",
    "",
    `1. [Create a free MailSlurp account](${SIGNUP_URL}) and copy your [API key](${API_KEY_URL}).`,
    "2. Fork this collection and the **MailSlurp** environment, then paste the key into `apiKey`.",
    "3. Run the collection. The **SMS sign-up** folder runs only when your account has a US phone number.",
    "",
    "## How the demo app works",
    "",
    "The sign-up, sign-in and reset requests call two public MailSlurp playground apps built on Amazon Cognito. Cognito proves passwords with SRP, so the collection's pre-request script does that math for the two sign-in requests. Your own app's login is probably one plain POST: replace the Cognito requests with your endpoints and keep the MailSlurp steps as they are.",
    "",
    "## The MailSlurp steps",
    "",
    "- `POST /inboxes/withOptions` creates a real address to sign up with.",
    "- `GET /waitForLatestEmail` with `since` waits for the email sent after a given time, so a reset email is never confused with the sign-up email.",
    "- `POST /emails/{emailId}/codes` and `POST /sms/{smsId}/codes` return the one-time code.",
    "- `POST /mfa/totp/device/base32SecretKey` and `GET /mfa/totp/device/{id}/code` act as an authenticator app for 2FA tests.",
  ]),
  items: [],
});

const vars = source.variable.filter((v) => !["baseUrl", "apiKey"].includes(v.key));
export const otp = {
  file: "otp.postman_collection.json",
  collection: {
    ...base,
    event: [
      { listen: "prerequest", script: { type: "text/javascript", exec: [...base.event[0].script.exec, "", ...(source.event.find((e) => e.listen === "prerequest")?.script.exec || [])] } },
      { listen: "test", script: { type: "text/javascript", exec: [...base.event[1].script.exec, "", ...(source.event.find((e) => e.listen === "test")?.script.exec || [])] } },
    ],
    variable: [...base.variable, ...vars],
    item: convert(source.item, ""),
  },
};
