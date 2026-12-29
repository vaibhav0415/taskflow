// Paste into https://script.google.com and deploy as a web app.
// Use a long random text, the same value as MAIL_WEBHOOK_SECRET on the server.
const SECRET = "CHANGE_ME";

function doPost(e) {
  try {
    const data = JSON.parse(e.postData.contents);
    if (SECRET === "CHANGE_ME" || data.secret !== SECRET) return reply({ ok: false, error: "forbidden" });
    // The text is fixed here, so this URL can only ever send verification codes.
    if (!/^\d{6}$/.test(data.code)) return reply({ ok: false, error: "bad code" });

    MailApp.sendEmail({
      to: data.to,
      name: "TaskFlow",
      subject: "Your TaskFlow verification code",
      body: "Your code is " + data.code + ". It expires in 10 minutes.\n\nIf you did not sign up, ignore this email.",
    });
    return reply({ ok: true });
  } catch (error) {
    return reply({ ok: false, error: String(error) });
  }
}

function reply(body) {
  return ContentService.createTextOutput(JSON.stringify(body)).setMimeType(ContentService.MimeType.JSON);
}

// Run once from the editor to give the script permission to send mail.
function authorize() {
  MailApp.getRemainingDailyQuota();
}
