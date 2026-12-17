import assert from "node:assert/strict";
import fs from "node:fs";

const read = (path) => fs.readFileSync(new URL(`../${path}`, import.meta.url), "utf8");
const html = read("index.html");
const client = read("script.js");
const functions = read("functions/index.js");
const stripe = read("functions/stripe.js");
const rules = read("firestore.rules");
const routes = JSON.parse(read("public/manus-routes.json"));

assert.match(client, /archiveQuestions\.slice\(0, 3\)/, "Startseite ist nicht auf drei aktuelle Ergebnisse begrenzt");
assert.match(client, /httpsCallable\(functions, "castVote"\)/, "Abstimmung nutzt nicht die serverseitige Callable Function");
assert.match(client, /httpsCallable\(functions, "createQuestionCheckout"\)/, "Einreichung nutzt nicht den serverseitigen Checkout");
assert.doesNotMatch(client, /addDoc\([^\n]*votes/, "Der Client darf keine Stimmen direkt schreiben");
assert.match(functions, /exports\.castVote/, "castVote fehlt");
assert.match(functions, /exports\.moderateSubmission/, "Moderation fehlt");
assert.match(functions, /exports\.deleteMyAccount/, "Kontolöschung fehlt");
assert.match(functions, /request\.auth\.token\.email_verified !== true/, "E-Mail-Verifizierung wird serverseitig nicht geprüft");
assert.match(functions, /const voteId = `\$\{request\.auth\.uid\}_\$\{questionId\}`/, "Vote-Eindeutigkeit fehlt");
assert.match(stripe, /checkout\.session\.completed/, "Stripe-Webhook verarbeitet keine Checkout-Bestätigung");
assert.match(stripe, /session\.payment_status === 'paid'/, "Stripe-Zahlungsstatus wird nicht serverseitig geprüft");
assert.match(rules, /allow create, update, delete: if false;/, "Unveränderliche Collections sind nicht gesperrt");
assert.match(rules, /request\.auth\.token\.admin == true/, "Adminzugriff ist nicht claimbasiert");
assert.ok(routes.routes.some((route) => route.path === "/legal.html"), "Rechtsroute fehlt im Manifest");
assert.ok(html.includes('id="cookie-banner"'), "Consent-Hinweis fehlt");

console.log("product-contract-tests: ok");
