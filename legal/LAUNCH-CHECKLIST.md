# FRAGE DES LEBENS — Launch-Checkliste Recht & Datenschutz

Diese Datei ist eine Arbeitsgrundlage und keine Rechtsberatung. Alle Texte müssen vor einem öffentlichen Start von einer dafür qualifizierten Stelle geprüft und an den tatsächlichen Betreiber angepasst werden.

## Noch einzutragende Betreiberangaben

- [PLATZHALTER: Vollständiger Name/Firma des Betreibers]
- [PLATZHALTER: ladungsfähige Anschrift]
- [PLATZHALTER: vertretungsberechtigte Person]
- [PLATZHALTER: Kontakt-E-Mail]
- [PLATZHALTER: Telefonnummer, falls erforderlich]
- [PLATZHALTER: Registergericht und Registernummer, falls vorhanden]
- [PLATZHALTER: Umsatzsteuer-ID, falls vorhanden]

## Zu prüfende Texte und Prozesse

- Impressum nach aktuell anwendbarem DDG ergänzen.
- Datenschutzerklärung mit Firebase Authentication, Firestore, Hosting, Logs, Cookies, IP-Adressen, Datenübermittlung, Löschfristen und Betroffenenrechten erstellen.
- Consent-Management nur für tatsächlich eingesetzte nicht notwendige Dienste aktivieren.
- AGB für kostenlose Abstimmung, Frageeinreichungen, Prioritätsgebote, Moderation und Kontosperren erstellen.
- Widerrufsbelehrung und Widerrufsformular für kostenpflichtige Leistungen prüfen.
- Preisangaben, Zahlungsbestätigung, Rechnungen und Erstattungsregeln definieren.
- Nutzungs- und Moderationsrichtlinien veröffentlichen.
- Melde-, Beschwerde- und Kontaktprozess definieren, soweit DSA/BFSG anwendbar.
- Barrierefreiheit nach tatsächlichem Anwendungsbereich prüfen; Tastaturbedienung, Fokus, Kontrast und Screenreader-Flows testen.
- Cookie- und Tracking-Konfiguration in Firebase/Hosting dokumentieren.
- Auftragsverarbeitungsverträge und Drittlandtransfer-Prüfung für eingesetzte Anbieter erledigen.
- Löschkonzept für Konten, Stimmen, Einreichungen, Zahlungen und Admin-Logs festlegen.

## Produkt- und Sicherheitsfreigabe

- Firebase-Projekt ist nicht mehr im Testmodus.
- Firestore Rules und Functions sind per Emulator getestet.
- Admin-Custom-Claims werden nur serverseitig vergeben.
- App Check ist konfiguriert, sofern für das Web-Projekt sinnvoll.
- Rate-Limits und Abuse-Monitoring sind aktiv.
- Stripe-Webhooks werden signaturgeprüft.
- Keine Demo-Daten, lokalen Erfolgsmeldungen oder Platzhaltertexte in der Produktion.
- Backups, Wiederherstellung und Incident-Prozess sind dokumentiert.
