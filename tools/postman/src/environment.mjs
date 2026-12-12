import { stableId } from "./lib.mjs";

// Only baseUrl and apiKey belong here. Environment variables override collection variables,
// so an empty ID in the environment would hide the IDs that requests save on the collection.
export function environment() {
  return {
    id: stableId("environment", "MailSlurp"),
    name: "MailSlurp",
    values: [
      { key: "baseUrl", value: "https://api.mailslurp.com", type: "default", enabled: true },
      { key: "apiKey", value: "", type: "secret", enabled: true },
    ],
    _postman_variable_scope: "environment",
  };
}
