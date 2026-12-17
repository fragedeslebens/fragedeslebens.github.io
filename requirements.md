# FRAGE DES LEBENS — Anforderungen

## Ziel
Eine moderne, minimalistische, lokal ausführbare Frontend-Demo für eine öffentliche Plattform mit genau einer aktiven Alltagsfrage und zwei Antwortmöglichkeiten.

## Startseite
- Sichtbarer Schriftzug „FRAGE DES LEBENS“.
- Eine aktive Startfrage: „Nutella mit oder ohne Butter?“.
- Genau zwei deutlich erkennbare Antworten.
- Abstimmen ohne Registrierung.
- Gesamtstimmen, Fortschritt bis 1.000 und Restzeit sichtbar.
- Keine Prozentverteilung und keine Einzelresultate während der laufenden Runde.
- Mehrfachabstimmung im Browser pro Frage verhindern.
- Bestätigung nach erfolgreicher Abstimmung.

## Fragerotation
- Frage endet bei 1.000 gültigen Stimmen oder nach 72 Stunden.
- Demo-Timer läuft über `Date.now()` und wird durch LocalStorage-Zustand wiederhergestellt.
- Nach Ablauf bzw. bei Erreichen des Limits wird die nächste Demo-Warteschlangenfrage aktiv.
- Wenn keine Frage wartet, bleibt die aktuelle Frage bestehen.
- Die produktive Zeitsteuerung muss später serverseitig umgesetzt werden.

## Eigene Fragen
- Einreichungsdialog mit Frage und genau zwei Antworttexten.
- Demo-Konto vor Einreichung.
- Vorschau und Grundentgelt von 1 € sichtbar.
- Keine echte Zahlung; Hinweis wird explizit angezeigt.
- Frage wird lokal mit Status `queued`, Einreichendem und Startgebot von 1 € gespeichert.

## Priorisierung
- Demo-Warteschlange nach Gebot absteigend.
- Bei identischem Gebot nach älterem Einreichungszeitpunkt.
- Gebotserhöhung um 0,50 € für eigene Fragen.
- Keine automatische Erstattung oder echte Zahlungslogik.

## Benutzer- und Admin-Demo
- Lokales Anmelden/Registrieren mit Demo-Hinweis.
- Benutzerbereich: eigene Fragen, Warteschlangenposition, Gebot, Gebot erhöhen.
- Admin-Dashboard: aktuelle Frage, Abstimmungszahl, Warteschlange, Frage beenden, Demo-Frage hinzufügen.
- Alle simulierten Funktionen sind als Demo gekennzeichnet.

## Inhalte
- So-funktioniert’s-Sektion.
- FAQ mit sechs geforderten Fragen.
- Über uns, Kontakt, Impressum, Datenschutz als Dialoge.
- Keine kaputten Links; E-Mail-Link ist bewusst ein lokaler `mailto:`-Aufruf.

## Technische Grenzen der ersten Version
- Nur HTML, CSS und JavaScript; keine kostenpflichtigen Abhängigkeiten.
- Datenhaltung ausschließlich im LocalStorage.
- Keine echte Authentifizierung, Zahlung, Backend-API oder verbindliche Abstimmung.
- Spätere Zielarchitektur: Supabase, Stripe, Cloudflare Workers und Cloudflare Pages/Vercel.
