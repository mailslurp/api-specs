import { stableId } from "./lib.mjs";

export function environment() {
  return {
    id: stableId("environment", "MailSlurp"),
    name: "MailSlurp",
    values: [
      { key: "baseUrl", value: "https://api.mailslurp.com", type: "default", enabled: true },
      { key: "apiKey", value: "", type: "secret", enabled: true },
      { key: "phoneNumberId", value: "", type: "default", enabled: true },
      { key: "senderInboxId", value: "", type: "default", enabled: true },
    ],
    _postman_variable_scope: "environment",
  };
}
