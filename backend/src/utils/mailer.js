import { config } from "../config/env.js";
import { HttpError } from "./http.js";

// Tests read sent codes from here.
export const outbox = [];

export async function sendCode(email, code) {
  if (config.isTest) return void outbox.push({ email, code });
  // Local and Codespaces: no mail setup needed, read the code from the logs.
  if (!config.mailUrl) return void console.log(`Verification code for ${email}: ${code}`);

  // A Google Apps Script web app sends the mail (see docs/mail-script.gs).
  // It answers 200 even on failure, so the body decides.
  try {
    const response = await fetch(config.mailUrl, {
      method: "POST",
      body: JSON.stringify({ secret: config.mailSecret, to: email, code }),
      signal: AbortSignal.timeout(20000),
    });
    const result = await response.json();
    if (!result.ok) throw new Error(result.error);
  } catch (error) {
    console.error("Mail error:", error.message);
    throw new HttpError(502, "Could not send the email, try again later");
  }
}
