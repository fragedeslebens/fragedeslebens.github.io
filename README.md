# FRAGE DES LEBENS

FRAGE DES LEBENS ist eine minimalistische Online-Plattform für echte, sichere Abstimmungen über Alltagsfragen. Das bestehende Editorial-Blue-Design bleibt erhalten. Ohne Firebase- oder Stripe-Konfiguration gibt es keine Demo-Fragen, lokalen Stimmen, simulierten Zahlungen oder künstlichen Erfolgsmeldungen.

## Schnellstart der Preview

Für eine lokale statische Vorschau reicht Python 3:

```bash
python3 -m http.server 3000 --bind 127.0.0.1
```

Danach `http://127.0.0.1:3000` öffnen. Die Anwendung zeigt ohne Firebase bewusst den Einrichtungszustand.

## Was implementiert ist

- Startseite mit genau einer aktiven Frage und höchstens drei zuletzt geladenen Ergebnissen.
- Eigenständige Ansichten für Alle Fragen, Ergebnisarchiv und permanente Ergebnisdetails.
- Firestore-Pagination, Archivsuche und Kategorienfilter.
- Firebase Authentication für Registrierung, Anmeldung, Abmeldung, E-Mail-Verifizierung, Passwort-Reset und Sitzungswiederherstellung.
- Serverseitige Kontolöschung über `deleteMyAccount` mit Bereinigung eigener privater Daten.
- Servergebundene Abstimmung über `castVote`: eine Stimme pro Benutzer und Frage, Transaktion, 1.000-Stimmen-Grenze und keine direkten Client-Zähler.
- Callable `createQuestionCheckout` mit Stripe Checkout; Einreichungen werden erst nach signaturgeprüftem Webhook als `submitted` markiert.
- Admin-Callable `moderateSubmission` für Freigeben, Ablehnen, Bearbeiten, Löschen und serverseitige Protokollierung.
- Geplante Rotation von abgeschlossenen/abgelaufenen Runden und der nächsten Warteschlangenfrage.
- Native Share API und permanenter Ergebnislink mit Open-Graph-Grundmetadaten.
- Eigenständige rechtliche Entwurfsseite `legal.html` mit Platzhaltern und Launch-Checkliste.
- Mobile Layout-Erweiterungen und ein Consent-Hinweis ohne aktivierte optionale Tracker.

## Firebase und Stripe einrichten

1. `firebase-config.example.js` nach `firebase-config.js` kopieren und die Web-App-Werte eintragen.
2. In Firebase Authentication Email/Password aktivieren.
3. Cloud Firestore anlegen und `firestore.rules` sowie `firestore.indexes.json` deployen.
4. Admin-Custom-Claims ausschließlich serverseitig über einen geschützten Prozess vergeben.
5. App Check, Emulator-Rules-Tests, Rate-Limits und Abuse-Monitoring einrichten.
6. In `functions/` `npm install` ausführen und die Functions deployen.
7. Für die kostenpflichtige Einreichung `STRIPE_SECRET_KEY` und `STRIPE_WEBHOOK_SECRET` als Firebase Functions Secrets konfigurieren. Der Stripe-Webhook muss auf die deployte `stripeWebhook`-HTTP-Funktion zeigen.
8. Erst nach Testprojekt, Budgetfreigabe und rechtlicher Prüfung Firebase Hosting veröffentlichen.

Cloud Functions benötigen laut Firebase-Dokumentation den Blaze-Tarif. Es wurde kein Billing-Konto aktiviert. Ohne Secrets bleibt Stripe deaktiviert und es wird nichts als bezahlt gespeichert.

Die ausführliche Anleitung mit Testfällen und Kostenhinweisen steht in [docs/FIREBASE_SETUP.md](docs/FIREBASE_SETUP.md). Rechtliche Platzhalter und Freigaben stehen in [legal.html](legal.html) und [legal/LAUNCH-CHECKLIST.md](legal/LAUNCH-CHECKLIST.md).

## Projektstruktur

`index.html`, `style.css` und `script.js` bilden die bestehende Website-Shell. `legal.html` ist die rechtliche Entwurfsseite. `firebase-config.js` enthält nur die lokale öffentliche Web-Konfiguration. `firestore.rules` und `firestore.indexes.json` schützen und optimieren Firestore-Abfragen. `functions/index.js` enthält sichere Abstimmungs-, Moderations- und Rotationslogik; `functions/stripe.js` enthält Checkout und Webhook-Verarbeitung. `firebase.json`, `manus-routes.json` und `public/manus-routes.json` bereiten Hosting und Routen vor.

## Status

**Vollständig implementiert:** Frontend-Routen, Auth-UI, Archiv-/Ergebnis-UI, Sharing, serverseitige Vote- und Moderationslogik, Firestore Rules/Indizes, Stripe-Checkout-/Webhook-Vorbereitung, rechtliche Entwurfsseite und mobile Erweiterungen.

**Technisch vorbereitet:** konkretes Firebase-Projekt, Auth-Provider-Konfiguration, Firestore-Deployment, Admin-Custom-Claims, App Check, Functions-Deployment, Stripe-Secrets/Webhook, Hosting, Backups und Abuse-Monitoring.

**Noch einzurichten:** Betreiberangaben, Kontaktweg, Firebase-Projektwerte, Zahlungsdaten und alle produktiven Secrets.

**Noch rechtlich zu prüfen:** Impressum, Datenschutzerklärung, AGB, Widerruf, Preisangaben, Moderationsrichtlinien, DSA-/BFSG-Anwendbarkeit und Löschkonzept.
