# FRAGE DES LEBENS — Architektur & Design v3

## Visuelle Leitplanken
Die bestehende Editorial-Blue-Ästhetik bleibt die Leitplanke: tiefes Marineblau, elektrisches Blau, Off-White, klare Linien, große Frage-Typografie, asymmetrische Seitenmarken und viel Weißraum. Neue Bereiche verwenden dieselben Komponenten; Archiv, Fragenliste, Konto und Rechtliches sind Ergänzungen, kein Redesign.

## Frontend
`index.html` ist eine semantische, statische Shell mit hash-/query-basierten Ansichten für Startseite, Alle Fragen, Archiv und Ergebnisdetail. `legal.html` ist eine eigenständige, mobile rechtliche Entwurfsseite. `style.css` hält die vorhandenen Layoutregeln und ergänzt nur benötigte Produktkomponenten. `script.js` lädt Firebase-Web-SDKs als ESM-Module erst bei gültiger Konfiguration.

Ohne Firebase-Konfiguration zeigt die Website ausdrücklich den Einrichtungszustand und erzeugt weder Demo-Fragen noch lokale Stimmen, Zahlungen oder Erfolgsmeldungen. Die Startseite rendert höchstens die drei zuletzt geladenen abgeschlossenen Ergebnisse; das vollständige Archiv nutzt Firestore-Pagination. Die Suche filtert die bereits geladenen Seiten und bleibt damit ohne externe Suchmaschine kostengünstig.

## Firebase-Datenmodell

- `users/{uid}`: nicht sensible Profilmetadaten, getrennt von Firebase Auth.
- `questions/{questionId}`: Text, zwei Antworten, Kategorie, Status, Sichtbarkeit, Zeitpunkte, `totalVotes`, `answerCounts`, Prioritätsgebot und Referenzen.
- `votes/{uid_questionId}`: unveränderliche Stimme mit UID, Frage, Antwort und Zeitstempel.
- `results/{questionId}`: servergepflegte Aggregation; Firestore-Lesen erst nach Abschluss.
- `submissions/{submissionId}`: private Einreichung mit Owner, Zahlungsstatus, Moderationsstatus und Ergebnisreferenz.
- `queue/{questionId}`: serverseitige Warteschlangenposition, nur für Admins lesbar.
- `bids/{bidId}`: unveränderliche, später payment-backed Priorisierungsvorgänge.
- `payments/{paymentId}`: serverbestätigte Stripe-Transaktion.
- `adminLogs/{logId}`: unveränderliches serverseitiges Moderationsprotokoll.

## Serverseitige Geschäftslogik
`functions/index.js` enthält `castVote`, `moderateSubmission` und die geplante `rotateQuestions`. Stimmen werden in einer Firestore-Transaktion über die ID `uid_questionId` dedupliziert; der Client schreibt keine Zähler. Bei 1.000 Stimmen oder nach 72 Stunden wird eine Runde abgeschlossen. Die Rotation aktiviert die nächste freigegebene Frage nach Prioritätsgebot und Einreichungsdatum.

`functions/stripe.js` erstellt eine private Zahlungsausstehende Einreichung, erzeugt die Stripe-Checkout-Session und markiert sie ausschließlich über den signaturgeprüften Webhook als `submitted`. Webhook- und Zahlungsupdates sind idempotent. Ohne Stripe-Secrets bleibt die Funktion nicht verfügbar; der Browser simuliert keinen Erfolg.

## Sicherheit
Firestore Rules trennen öffentliche veröffentlichte Fragen, private Einreichungen, Kontodaten, Stimmen, Zahlungsdaten und Admin-Daten. Admin-Aktionen erfordern einen serverseitig ausgestellten Firebase-Custom-Claim `admin`. Stimmen, Zahlungen und Logs können von normalen Nutzern weder erstellt noch geändert werden. Für den Betrieb zusätzlich erforderlich: App Check, Emulator-Rules-Tests, Rate-Limits, Abuse-Monitoring und ein sicherer Claim-Prozess.

## Kosten und Konfiguration
Browserseitig wird nur die öffentliche Firebase-Webkonfiguration benötigt. Admin-Schlüssel und Stripe-Secrets gehören ausschließlich in Firebase/Cloud Functions Secrets. Authentication und Firestore können im Spark-Rahmen starten; Cloud Functions und Stripe-Checkout benötigen die in der Firebase-Dokumentation beschriebene kostenpflichtige Umgebung. Es wurde kein kostenpflichtiges Konto aktiviert.
