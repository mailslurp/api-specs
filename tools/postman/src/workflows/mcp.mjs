import { request, folder, collection, md, t, ASSET_BASE } from "../lib.mjs";

const S = "mcp";
const MCP_HEADERS = [{ key: "Accept", value: "application/json, text/event-stream" }];

const rpc = (name, method, params, tests, description) =>
  request(name, "POST", "/mcp/docs", {
    idScope: S,
    rawUrl: { raw: "{{baseUrl}}/mcp/docs", host: ["{{baseUrl}}"], path: ["mcp", "docs"] },
    auth: { type: "noauth" },
    headers: MCP_HEADERS,
    accept: "application/json, text/event-stream",
    description,
    body: { jsonrpc: "2.0", id: name.length, method, ...(params ? { params } : {}) },
    tests: [
      ...t.status([200]),
      ...t.json(),
      "pm.test('JSON-RPC result returned', function () { pm.expect(body.error, JSON.stringify(body.error)).to.be.undefined; pm.expect(body.result).to.be.an('object'); });",
      ...tests,
    ],
  });

const toolText = [
  "const text = (body.result.content || []).map(function (c) { return c.text || ''; }).join('');",
  "pm.test('Tool call succeeded', function () { pm.expect(body.result.isError).to.not.eql(true); });",
];

export const mcp = {
  file: "mcp.postman_collection.json",
  collection: collection({
    name: "MailSlurp: MCP server for AI agents",
    description: md([
      `![MailSlurp MCP server](${ASSET_BASE}/banner-mcp.png)`,
      "",
      "MailSlurp runs two Model Context Protocol (MCP) servers that AI clients such as Claude, ChatGPT, Cursor and Postman's own agent can connect to:",
      "",
      "| Server | URL | Sign-in | Tools |",
      "| --- | --- | --- | --- |",
      "| Documentation | `https://api.mailslurp.com/mcp/docs` | None | Search guides, the API reference, SDKs and example code |",
      "| Account | `https://api.mailslurp.com/mcp` | OAuth | Create inboxes, read and send email and SMS, extract codes, render device previews, run inbox placement tests, manage warmup |",
      "",
      "This collection calls the documentation server with plain JSON-RPC requests so you can see exactly what an AI client sends and receives. Run it without an API key.",
      "",
      "## Connect an AI client",
      "",
      "Add `https://api.mailslurp.com/mcp` as a remote MCP server in your client. The client discovers MailSlurp's OAuth server from the `WWW-Authenticate` header, opens a sign-in page, and asks you which inboxes and actions to allow. Add `https://api.mailslurp.com/mcp/docs` for documentation search.",
      "",
      "In Postman, choose **New > MCP**, enter either URL and select **Connect** to browse and call the tools.",
      "",
      "See [MailSlurp MCP setup](https://www.mailslurp.com/docs/mcp/?utm_source=postman&utm_medium=collection) for client-by-client instructions.",
    ]),
    // The documentation server needs no key, so this collection skips the key check.
    auth: { type: "noauth" },
    items: [
      folder("1. Documentation server (no sign-in)", [
        rpc("Initialize", "initialize", { protocolVersion: "2025-06-18", capabilities: {}, clientInfo: { name: "postman", version: "1.0.0" } }, [
          "pm.test('Server identifies itself', function () { pm.expect(body.result.serverInfo.name).to.eql('mailslurp-docs'); });",
        ], "The first message an MCP client sends. The server replies with its name, protocol version and capabilities."),
        rpc("List tools", "tools/list", null, [
          "const names = body.result.tools.map(function (x) { return x.name; });",
          "pm.test('Search tools are available', function () { pm.expect(names).to.include('mailslurp.search_docs'); pm.expect(names).to.include('mailslurp.get_api_operation'); });",
          "console.log('Tools: ' + names.join(', '));",
        ], "Returns every tool with its JSON Schema, which is how an AI client knows what it can call."),
        rpc("Search the docs", "tools/call", { name: "mailslurp.search_docs", arguments: { query: "wait for an email in a test", limit: 5 } }, [
          ...toolText,
          "pm.test('Results link to the docs', function () { pm.expect(text).to.include('mailslurp.com/docs'); });",
        ], "Searches guides, API reference and examples."),
        rpc("Search the API reference", "tools/call", { name: "mailslurp.search_api_reference", arguments: { query: "device preview", kind: "operation", limit: 5 } }, [
          ...toolText,
          "pm.test('Found device preview operations', function () { pm.expect(text.toLowerCase()).to.include('device'); });",
        ], "Finds operations and schemas in the OpenAPI reference."),
        rpc("Get one operation", "tools/call", { name: "mailslurp.get_api_operation", arguments: { operationId: "waitForLatestEmail", language: "javascript" } }, [
          ...toolText,
          "pm.test('Operation contract returned', function () { pm.expect(text).to.include('/waitForLatestEmail'); });",
        ], "Returns the exact HTTP contract and an SDK example for one operation."),
        rpc("Get SDK setup", "tools/call", { name: "mailslurp.get_developer_resources", arguments: { language: "python" } }, [
          ...toolText,
          "pm.test('Python SDK listed', function () { pm.expect(text.toLowerCase()).to.include('pip'); });",
        ], "Lists install commands, package registries and repositories for an SDK."),
      ], "Calls a real MCP server over HTTP with JSON-RPC.", { idScope: S }),

      folder("2. Account server (OAuth)", [
        request("Connect without signing in", "POST", "/mcp", {
          idScope: S,
          auth: { type: "noauth" },
          headers: MCP_HEADERS,
          accept: "application/json, text/event-stream",
          description: "An unauthenticated request returns 401 with a `WWW-Authenticate` header that points to the OAuth metadata. MCP clients use it to start sign-in.",
          body: { jsonrpc: "2.0", id: 1, method: "initialize", params: { protocolVersion: "2025-06-18", capabilities: {}, clientInfo: { name: "postman", version: "1.0.0" } } },
          tests: [
            ...t.status([401]),
            "pm.test('Points to OAuth metadata', function () { pm.expect(pm.response.headers.get('WWW-Authenticate')).to.include('oauth-protected-resource'); });",
          ],
        }),
        request("Read the OAuth metadata", "GET", "/.well-known/oauth-protected-resource/mcp", {
          idScope: S,
          auth: { type: "noauth" },
          description: "Lists the authorization server and the scopes a client can request, such as `mcp:email:read` or `mcp:render:write`.",
          tests: [
            ...t.status([200]),
            ...t.json(),
            "pm.test('Scopes are listed', function () { pm.expect(body.scopes_supported).to.include('mcp:email:read'); });",
          ],
        }),
      ], "How an AI client discovers how to sign in to your MailSlurp account.", { idScope: S }),
    ],
  }),
};

// This collection needs no API key, so drop the shared key check.
mcp.collection.event = mcp.collection.event.map((e) =>
  e.listen === "prerequest" ? { ...e, script: { ...e.script, exec: ["if (!pm.variables.get('baseUrl')) { pm.collectionVariables.set('baseUrl', 'https://api.mailslurp.com'); }"] } } : e,
);
mcp.collection.variable = mcp.collection.variable.filter((v) => v.key !== "apiKey");
