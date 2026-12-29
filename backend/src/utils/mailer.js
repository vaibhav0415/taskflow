import { config } from "../config/env.js";
import { HttpError } from "./http.js";

// Tests read sent codes from here.
export const outbox = [];

export async function sendCode(email, code) {
  if (config.isTest) return void outbox.push({ email, code });
  // Local and Codespaces: no mail service needed, read the code from the logs.
  if (!config.brevoApiKey) return void console.log(`Verification code for ${email}: ${code}`);

  const response = await fetch("https://api.brevo.com/v3/smtp/email", {
    method: "POST",
    headers: { "api-key": config.brevoApiKey, "content-type": "application/json" },
    body: JSON.stringify({
      sender: { name: "TaskFlow", email: config.mailFrom },
      to: [{ email }],
      subject: "Your TaskFlow verification code",
      textContent: `Your code is ${code}. It expires in 10 minutes.\n\nIf you did not sign up, ignore this email.`,
    }),
    signal: AbortSignal.timeout(10000),
  });
  if (!response.ok) {
    console.error("Brevo error", response.status, await response.text());
    throw new HttpError(502, "Could not send the email, try again later");
  }
}
