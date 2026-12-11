import { getStarted } from "./get-started.mjs";
import { waitAndExtract } from "./wait-and-extract.mjs";
import { devicePreviews } from "./device-previews.mjs";
import { inboxPlacement } from "./inbox-placement.mjs";
import { aiExtraction } from "./ai-extraction.mjs";
import { otp } from "./otp.mjs";
import { deliverability } from "./deliverability.mjs";
import { tracking } from "./tracking.mjs";
import { mcp } from "./mcp.mjs";

export const workflows = [getStarted, waitAndExtract, otp, devicePreviews, inboxPlacement, aiExtraction, deliverability, tracking, mcp];
