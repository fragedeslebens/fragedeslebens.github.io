# FRAGE DES LEBENS

Eine dependency-freie Frontend-Demo für eine öffentliche Abstimmungsplattform. Die Website läuft mit HTML, CSS und JavaScript und speichert Demo-Daten im LocalStorage des Browsers.

## Lokal öffnen

Im Projektordner reicht ein statischer HTTP-Server, weil keine Installation nötig ist. Mit Python 3 kann die Website so gestartet werden:

```bash
python3 -m http.server 3000 --bind 127.0.0.1
```

Danach `http://127.0.0.1:3000` im Browser öffnen. Alternativ kann der Ordner in VS Code mit einer beliebigen Live-Server-Erweiterung gestartet werden. Das direkte Öffnen per `file://` funktioniert in vielen Browsern ebenfalls, ein lokaler HTTP-Server ist für LocalStorage und Vorschau jedoch zuverlässiger.

## Demo ausprobieren

Klicke auf eine der beiden großen Antworten. Die Stimme wird lokal gespeichert, die Gesamtzahl und der Fortschrittsbalken steigen, und eine erneute Abstimmung für dieselbe aktive Frage wird verhindert. Der 72-Stunden-Timer läuft anhand des gespeicherten Startzeitpunkts.

Für eigene Fragen öffnest du „Eigene Frage einreichen“, legst zuerst über „KONTO“ ein Demo-Konto an und füllst danach Frage und zwei Antworten aus. Die Frage landet mit einem Startgebot von 1,00 € in der lokalen Warteschlange. Im Benutzerbereich kann das eigene Gebot in 0,50-€-Schritten erhöht werden. Das Admin-Dashboard bietet Demo-Aktionen zum Beenden der aktiven Runde und zum Hinzufügen einer Demo-Frage.

Alle Konto-, Zahlungs- und Abstimmungsfunktionen sind ausschließlich simuliert. Es wird nichts an einen Server übertragen und keine Zahlung ausgelöst.

## Projektstruktur

`index.html` enthält die semantische Seite und die Dialoge. `style.css` enthält das responsive Design ohne Framework. `script.js` enthält Zustandsverwaltung, LocalStorage, Timer, Rotation, Abstimmungen, Einreichungen, Gebote sowie die Demo-Konto- und Admin-Ansichten. `architecture.md` beschreibt die Design- und Architekturentscheidungen, während `requirements.md` die Produktanforderungen festhält. `public/manus-routes.json` ist das Routenmanifest für die Preview.

## Code bearbeiten

Für Texte bearbeitest du die Inhalte in `index.html` und die Demo-Fragen sowie die Zustandslogik in `script.js`. Farben, Abstände und Breakpoints liegen am Anfang von `style.css` in den CSS-Variablen. Nach Änderungen genügt ein Neuladen des Browsers. Um den Demo-Zustand zurückzusetzen, öffne die Browser-Konsole und führe `localStorage.removeItem('frage-des-lebens-demo-v1')` aus.

## Spätere Cloudflare-Pages-Veröffentlichung

Diese Version ist bereits statisch und benötigt keinen Build-Schritt. Für Cloudflare Pages kannst du ein GitHub- oder GitLab-Repository verbinden, als Build command `true` bzw. keinen Build-Schritt eintragen und als Output directory den Projektordner verwenden. Wenn Cloudflare Pages einen separaten Ausgabeordner verlangt, lege die drei Dateien `index.html`, `style.css` und `script.js` sowie den Ordner `public` in einen dafür gewählten Root oder kopiere sie in einen Ausgabeordner.

Für einen echten Betrieb müssen vor der Veröffentlichung ein Backend und eine Datenbank ergänzt werden. Die serverseitige Ablaufsteuerung, die atomare 1.000-Stimmen-Grenze, Authentifizierung, Stripe-Zahlungen, Gebots- und Erstattungsregeln sowie rechtlich vollständige Impressums- und Datenschutzhinweise dürfen nicht aus dieser Demo als bereits implementiert verstanden werden.
