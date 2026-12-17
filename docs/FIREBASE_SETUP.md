# Firebase-Einrichtung für FRAGE DES LEBENS

Firebase ist für die aktuelle Produktarchitektur geeignet: Firebase Authentication übernimmt Konten und Sitzungen, Cloud Firestore speichert Fragen, Abstimmungen, Ergebnisse, Einreichungen und Nutzerstatus, Security Rules begrenzen den Zugriff, und Firebase Hosting kann die statische Website ausliefern.

## Was bereits vorbereitet ist

Im Projekt liegen `firebase.json`, `firestore.rules`, `firestore.indexes.json`, `functions/index.js` und `functions/package.json`. Die Website lädt die Firebase-Web-SDKs erst, wenn `firebase-config.js` eine echte Web-App-Konfiguration enthält. Ohne diese Konfiguration werden keine lokalen Demo-Daten und keine künstlichen Erfolgsmeldungen erzeugt.

Die Stimme wird über die Callable Function `castVote` geschrieben. Die Function prüft Anmeldung, bestätigte E-Mail-Adresse, aktive Frage, eindeutige Vote-ID und die 1.000-Stimmen-Grenze in einer Firestore-Transaktion. Die Client-App schreibt keine Ergebniszähler selbst. `rotateQuestions` beendet abgelaufene Fragen und aktiviert die nächste Warteschlangenfrage anhand von Prioritätsgebot und Einreichungszeit. `moderateSubmission` ist ausschließlich mit einem serverseitigen `admin`-Custom-Claim aufrufbar und protokolliert Moderationsaktionen.

## Einrichtung

1. In der Firebase Console ein Projekt und eine Web-App anlegen.
2. Authentication öffnen und Email/Password aktivieren. Optional kann später Google Sign-In aktiviert werden.
3. Cloud Firestore im passenden europäischen Standort anlegen.
4. `firebase-config.example.js` nach `firebase-config.js` kopieren und die Web-App-Werte eintragen. Diese Datei darf Web-Konfigurationswerte enthalten, aber niemals Admin-SDK-Schlüssel.
5. Firebase CLI installieren und anmelden: `npm install -g firebase-tools`, danach `firebase login`.
6. Im Projektordner `firebase use <projekt-id>` ausführen.
7. Regeln und Indizes deployen: `firebase deploy --only firestore:rules,firestore:indexes`.
8. Für die serverseitigen Funktionen in `functions/` `npm install` ausführen und danach `firebase deploy --only functions`.
9. Für kostenpflichtige Einreichungen `STRIPE_SECRET_KEY` und `STRIPE_WEBHOOK_SECRET` als Functions Secrets setzen und den signaturgeprüften HTTP-Webhook `stripeWebhook` in Stripe hinterlegen.
10. Erst nach Prüfung von Auth, Regeln, Functions und Budget `firebase deploy --only hosting` ausführen.

## Kosten und Spark/Blaze

Firestore und Authentication können zunächst innerhalb der jeweiligen kostenlosen Kontingente des Spark-Tarifs betrieben werden. Firebase Cloud Functions benötigen laut offizieller Firebase-Dokumentation den Blaze-Pay-as-you-go-Tarif. Daher ist die Rotations- und Abstimmungslogik vollständig vorbereitet, aber ohne eigenes Firebase-Projekt und ausdrückliche Billing-Entscheidung nicht aktivierbar. Vor der Aktivierung sollten Budget Alerts und Ausgabenlimits eingerichtet werden. Es wurden in diesem Projekt keine kostenpflichtigen Dienste aktiviert und kein Billing-Konto eingerichtet.

## Sicherheitsgrenzen

Die Firestore-Regeln verhindern direkte Änderungen an Stimmen, Ergebnisse schreiben nur Admins, und private Einreichungen sind nur für den Einreicher oder Admins lesbar. Für die Produktion müssen zusätzlich App Check, ein Admin-Custom-Claim-Prozess, Rate-Limits, Abuse-Monitoring und Rules-Tests mit dem Emulator eingerichtet werden. Eine Frontend-Rolle oder URL darf niemals als Admin-Nachweis verwendet werden.

## Stripe

Die Einreichungszahlung ist serverseitig vorbereitet: `createQuestionCheckout` legt eine private `payment_pending`-Einreichung an und erzeugt eine Stripe-Checkout-Session. Erst `checkout.session.completed` mit verifiziertem Webhook und `payment_status=paid` setzt die Zahlung auf `paid` und die Einreichung auf `submitted`. Für Priorisierungen sind Datenmodell und Admin-Action vorbereitet, aber keine Kunden-Zahlungsstrecke ohne weitere fachliche Freigabe aktiviert. Benötigt werden Stripe-Secret-Key, Webhook-Signing-Secret, Produktpreise und Erstattungsbedingungen; diese Zugangsdaten gehören ausschließlich in Firebase Functions Secrets.

## Verifizierungscheck

Nach der Einrichtung sollten mindestens folgende Fälle mit Emulator und anschließend in einem Testprojekt geprüft werden: zwei parallele Stimmen desselben Kontos, Abstimmung einer abgelaufenen Frage, Erreichen von exakt 1.000 Stimmen, nicht authentifizierter Zugriff, Zugriff auf fremde Einreichungen, Admin-Claim ohne Frontend-Manipulation, E-Mail-Verifizierung, Passwort-Reset und Wiederherstellung der Sitzung auf einem zweiten Gerät.

Quellen: [Firebase Authentication](https://firebase.google.com/docs/auth/web/password-auth), [Firestore Transactions](https://firebase.google.com/docs/firestore/manage-data/transactions), [Firestore Security Rules](https://firebase.google.com/docs/firestore/security/rules-conditions), [Cloud Functions Quotas](https://firebase.google.com/docs/functions/quotas), [Firebase Hosting](https://firebase.google.com/docs/hosting).
