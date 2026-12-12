# MailSlurp Postman collections

Builds, tests and publishes the collections in the public
[MailSlurp Postman workspace](https://www.postman.com/mailslurp-api/mailslurp-email-api).

| Collection | File | Source |
| --- | --- | --- |
| MailSlurp API (reference) | `postman/collections/mailslurp-api.postman_collection.json` | Generated from the live OpenAPI document |
| Get started, send and receive email | `get-started.postman_collection.json` | `src/workflows/get-started.mjs` |
| Wait for email and extract codes and links | `wait-and-extract.postman_collection.json` | `src/workflows/wait-and-extract.mjs` |
| OTP and 2FA testing | `otp.postman_collection.json` | `src/workflows/otp.mjs` + `source/otp.json` (from `mailslurp/examples/postman-newman-otp`) |
| Device previews | `device-previews.postman_collection.json` | `src/workflows/device-previews.mjs` |
| Inbox placement test | `inbox-placement.postman_collection.json` | `src/workflows/inbox-placement.mjs` |
| AI extraction | `ai-extraction.postman_collection.json` | `src/workflows/ai-extraction.mjs` |
| Email audit, DNS checks and domain monitoring | `deliverability.postman_collection.json` | `src/workflows/deliverability.mjs` |
| Open and click tracking | `tracking.postman_collection.json` | `src/workflows/tracking.mjs` |
| MCP server for AI agents | `mcp.postman_collection.json` | `src/workflows/mcp.mjs` |

`postman/environments/mailslurp.postman_environment.json` is the shared **MailSlurp**
environment (`baseUrl`, secret `apiKey`). `openapi/mailslurp-public.json` is the public
OpenAPI document filtered to the same operations as the reference collection.

## Commands

```bash
npm install
npm run build                                   # fetch the live spec and write every collection
MAILSLURP_API_KEY=... npm test                  # run the workflow collections with Newman
MAILSLURP_API_KEY=... npm test -- device        # run one collection
POSTMAN_API_KEY=... npm run publish -- --dry-run
POSTMAN_API_KEY=... npm run publish             # update the workspace
PLAYWRIGHT=/path/to/@playwright/test npm run banners
```

`publish` reads the Postman key from `POSTMAN_API_KEY` or `~/.config/mailslurp/postman/api-key`.
It updates the collections listed in `postman/publish-map.json` in place, so forks, watchers
and links survive; a collection without a `uid` is created and its uid written back.
Commit the map after creating a collection. It also updates the Spec Hub spec from
`openapi/mailslurp-public.json` and the workspace description and summary.

The README on the workspace overview is a separate Postman document (WORKSPACE-README) that
the API cannot edit. `postman/workspace-readme.md` is its source: paste it into the document's
Markdown editor when the collection list changes.

Run `npm test` before publishing. The inbox placement collection uses one placement test and
the device previews collection uses four render credits, so skip them for routine checks:
`SKIP=inbox-placement,device-previews npm test`.

## Reference collection scope

`src/reference.mjs` keeps public product endpoints only. It leaves out authentication,
SCIM and user provisioning, MCP OAuth, consent, guest portal, audit log, prepaid checks,
deprecated operations, anonymous website tools and the legacy `/createInbox`-style aliases.
Every included operation must match a folder rule; the build fails on an unplaced operation,
so new API areas get a deliberate home. Curated request bodies live in
`src/reference-examples.mjs`, and the build fails if one names an operation that no longer exists.

## Auth

Every collection uses collection-level API key auth (`x-api-key: {{apiKey}}`) and a
pre-request check that stops with a clear message when `apiKey` is empty. That check replaces
the old per-request headers that sent empty keys and caused most 401s in forked copies.
