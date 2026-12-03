// Free email sender for the take-turns notice, run by Google Apps Script (100 emails a day).
// Setup is in README.md. It sends from the Google account that deploys it.
function doPost(e) {
  const { key, to, link } = JSON.parse(e.postData.contents);
  const expected = PropertiesService.getScriptProperties().getProperty("MAIL_KEY");
  if (!expected || key !== expected) return reply(false);
  MailApp.sendEmail({
    to,
    name: "motio",
    subject: "The other half of your strip is ready",
    body: "Your person finished their half of the photo strip.\n\nSee it here:\n" + link + "\n\nIt is kept online for 14 days, so save a copy.",
  });
  return reply(true);
}

function reply(ok) {
  return ContentService.createTextOutput(JSON.stringify({ ok })).setMimeType(ContentService.MimeType.JSON);
}
