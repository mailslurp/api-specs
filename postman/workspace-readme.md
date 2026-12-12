![Email and SMS testing in Postman](https://raw.githubusercontent.com/mailslurp/api-specs/main/tools/postman/assets/banner-workspace.png)

## MailSlurp email and SMS API

Create real email addresses and phone numbers on demand, then send, receive and test messages from Postman. Wait for an email, pull out the code or link, render it on real email clients, check whether it reaches the inbox and turn it into JSON.

### Start in two minutes

1. [Create a free MailSlurp account](https://app.mailslurp.com/sign-up/?utm_source=postman&utm_medium=collection) and copy your [API key](https://app.mailslurp.com/account/api-keys/?utm_source=postman&utm_medium=collection).
2. Fork a collection below together with the **MailSlurp** environment.
3. Paste your key into the environment's `apiKey` variable and run the collection.

Every request authenticates with the `x-api-key` header, set once on the collection. If the key is missing, the first request stops with a message telling you where to add it.

### Workflow collections

Each one runs top to bottom with tests, in the Collection Runner or with Newman in CI.

| Collection | What it shows |
| --- | --- |
| [Get started, send and receive email](https://www.postman.com/mailslurp-api/mailslurp-email-api/collection/20377432-2a8f3f5d-ec69-4916-8098-11f1c4a81e28) | Create two inboxes, send an email with an attachment, wait for it, read it and reply. |
| [Wait for email and extract codes and links](https://www.postman.com/mailslurp-api/mailslurp-email-api/collection/20377432-d2de26c9-419b-4f5d-a26e-459d8405b58d) | Every wait-for function, then codes, links, CSS selectors, regex matches and text lines. |
| [OTP and 2FA testing](https://www.postman.com/mailslurp-api/mailslurp-email-api/collection/20377432-141edc5b-ac02-46b0-a5c1-0c030ed12218) | Sign-up codes by email, SMS verification and authenticator (TOTP) codes, end to end. |
| [Device previews](https://www.postman.com/mailslurp-api/mailslurp-email-api/collection/20377432-fe9c408f-e998-47f8-83c9-699fa58f56fd) | Render HTML on Gmail, Outlook, Apple Mail on iPhone and Gmail on Android, then see the screenshots in a grid. |
| [Inbox placement test](https://www.postman.com/mailslurp-api/mailslurp-email-api/collection/20377432-a54d714a-5da8-4321-9cc1-2645d2706b9e) | Send to seed inboxes and see which folder your email reached at each provider. |
| [AI extraction](https://www.postman.com/mailslurp-api/mailslurp-email-api/collection/20377432-e5a4f5bf-ac95-4184-a17a-974a72401a52) | Turn emails, attachments and SMS into JSON with your own schema, and assert on the result. |
| [Email audit, DNS checks and domain monitoring](https://www.postman.com/mailslurp-api/mailslurp-email-api/collection/20377432-7d52d34f-982b-4bab-8c9b-d129ac6956ca) | Audit an email before sending, check SPF, DKIM, DMARC and blacklists, and monitor a domain. |
| [Open and click tracking](https://www.postman.com/mailslurp-api/mailslurp-email-api/collection/20377432-615de800-97c1-4d11-8990-d5dfd6e926ec) | Add tracking to email you send with any provider and read the events. |
| [MCP server for AI agents](https://www.postman.com/mailslurp-api/mailslurp-email-api/collection/20377432-600a7d88-ad28-4e00-9121-2b8c9e850a6d) | Call the MailSlurp MCP server over JSON-RPC with tests and see how agents connect with OAuth. For Postman's own MCP client, open the [docs MCP server request](https://www.postman.com/mailslurp-api/mailslurp-email-api/mcp-request/6b1c906552ae8f1b5ad6eb35). |

### API reference

[MailSlurp API](https://www.postman.com/mailslurp-api/mailslurp-email-api/collection/20377432-3058e7a8-4b57-4fac-bf5f-253285b9b75e) has every public endpoint, grouped by product: inboxes, sending, receiving, wait-for, extraction, phone numbers and SMS, webhooks, device previews, inbox placement, audits, domain monitoring, warmup, tracking, AI extraction and domains. Requests that create something save its ID for the next request in the folder.

### Run in CI

```bash
newman run collection.json -e mailslurp.postman_environment.json --env-var apiKey=$MAILSLURP_API_KEY
```

The collections are generated and tested in [mailslurp/api-specs](https://github.com/mailslurp/api-specs/tree/main/tools/postman).

### More

- [Documentation](https://www.mailslurp.com/docs/?utm_source=postman&utm_medium=collection) and SDKs for JavaScript, Python, Java, C#, Go, Ruby and PHP
- [Video: testing a sign-up flow with MailSlurp and Postman](https://youtube.com/watch?v=AvW6up-mmXc)
- Questions: support@mailslurp.dev
