# FRAGE DES LEBENS — Produktanforderungen v2

## Produktziel
FRAGE DES LEBENS ist eine eigenständige Online-Plattform für eine aktive Alltagsfrage, echte Benutzerkonten, sichere Abstimmungen, ein dauerhaftes Ergebnisarchiv und moderierte Frageeinreichungen. Das bestehende Editorial-Blue-Design bleibt die Grundlage.

## Startseite und Navigation
Die Startseite zeigt genau eine aktive Frage, zwei Antwortmöglichkeiten, Gesamtstimmen, Fortschritt bis 1.000 und Restzeit. Während eine Frage aktiv ist, werden keine Prozentwerte oder Einzelresultate gezeigt. Das Hauptmenü oben links führt zu Startseite, Ergebnisarchiv, Frage einreichen, Benutzerkonto, FAQ und Rechtlichem. Der Einreichungsaufruf bleibt zweimal auf der Startseite sichtbar.

Die Startseite zeigt ausschließlich die drei neuesten abgeschlossenen Fragen als kompakte Ergebnisvorschau. Das vollständige Archiv ist eine getrennte Ansicht mit Suche, Filter und paginationartigem „Mehr laden“.

## Konten und Abstimmungen
Firebase Authentication verwaltet E-Mail-/Passwort-Konten, Sitzungen, E-Mail-Verifizierung, Passwort-Reset, Abmeldung und die serverseitige Kontolöschung eigener privater Daten. Eine Stimme ist an eine authentifizierte UID gebunden und wird pro Frage über die eindeutige ID `uid_questionId` geschützt. Die Client-App ändert keine Ergebniszähler direkt; eine Callable Cloud Function validiert und speichert die Stimme in einer Firestore-Transaktion.

Eine Frage bleibt bis 1.000 gültigen Stimmen oder 72 Stunden aktiv. Die serverseitige Rotation aktiviert anschließend die nächste freigegebene Frage nach Prioritätsgebot und Einreichungszeit. Die Browser-Uhr ist nur Anzeige, niemals Geschäftslogik.

## Ergebnisarchiv und Teilen
Abgeschlossene Fragen werden dauerhaft als `completed` gespeichert und nach `endedAt` absteigend gelesen. Jede Frage erhält eine stabile öffentliche Dokument-ID und Ergebnisroute. Ergebnisse zeigen Antworten, Prozentverteilung, absolute Stimmen, Gesamtzahl, Abschlussdatum und Balkendiagramme. Teilen verwendet Native Share, falls verfügbar, ansonsten wird der permanente Link kopiert. Open-Graph-Grundmetadaten sind im Dokument vorhanden; bei einer späteren SSR-/Edge-Auslieferung sollen titel- und fragebezogene Metadaten pro Ergebnis ergänzt werden.

## Einreichung, Moderation und Priorisierung
Einreichungen werden als private Firestore-Dokumente mit Nutzer-UID und zunächst `payment_pending` gespeichert. Erst nach verifizierter Stripe-Zahlung und signaturgeprüftem Webhook wechselt der Status zu `submitted`. Ohne Stripe-Konfiguration darf keine Erfolgsmeldung und keine Speicherung als bezahlt erfolgen. Moderatoren arbeiten mit serverseitig vergebenen Firebase-Custom-Claims. Nutzer sehen ausschließlich ihre eigenen Einreichungen und Statusinformationen.

Gebote und Zahlungen werden getrennt als unveränderliche Transaktionsdaten gespeichert. Ein Stripe-Webhook bestätigt Zahlungen serverseitig. Erstattungen und Überbietungsregeln bleiben offen, bis sie wirtschaftlich und rechtlich freigegeben sind.

## Recht und Betrieb
Impressum, Datenschutzerklärung, AGB, Widerruf, Preisangaben, Nutzungs-/Moderationsregeln und Kontaktprozesse müssen mit echten Betreiberangaben ergänzt und rechtlich geprüft werden. Platzhalter werden nicht als echte Daten ausgegeben. Eine Launch-Checkliste liegt unter `legal/LAUNCH-CHECKLIST.md`.

## Technische Ausbaustufen
Bereits vorbereitet sind Firebase-Konfiguration, Firestore Rules, Indizes, Hosting-Konfiguration und Cloud Functions. Noch einzurichten sind ein Firebase-Projekt, `firebase-config.js`, Auth-Provider, Firestore, Admin-Custom-Claims, App Check, Emulator-Tests, Functions-Deployment, Stripe und ein rechtlich geprüfter Launch. Ohne diese externen Konfigurationen bleibt die Website bewusst im Einrichtungszustand und verwendet keine Demo-Daten.
