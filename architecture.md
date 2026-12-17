# FRAGE DES LEBENS — Architektur & Design

## Produkt
FRAGE DES LEBENS ist eine dependency-freie Frontend-Demo für eine öffentliche Abstimmungsplattform. Es gibt genau eine aktive Frage, zwei Antworten und keine Ergebnisverteilung während der laufenden Runde. Demo-Zustand wird in `localStorage` gehalten; ein späteres Backend kann die Domänen getrennt übernehmen.

## Designentscheidung
Drei mögliche Stilrichtungen:

1. **Editorial Blue / präzise Zeitungsseite** — 0,07 Wahrscheinlichkeit.
2. **Soft Civic / freundliche Community-App** — 0,05 Wahrscheinlichkeit.
3. **Swiss Signal / plakative Abstimmungsmarke** — 0,04 Wahrscheinlichkeit.

Gewählt: **Editorial Blue / präzise Zeitungsseite**.

### Design Movement
Eine zeitgenössische, schweizerisch-editoriale Webästhetik: klare Linien, große typografische Frage, sachliche Datenpunkte und bewusst gesetzte blaue Signalfarbe.

### Core Principles
- Die aktive Frage ist das visuelle und inhaltliche Zentrum.
- Wenige, hochkontrastige Elemente statt Dashboard-Überladung.
- Typografische Hierarchie ersetzt dekorative Bilder.
- Demo-Funktionen sind sichtbar, ehrlich und nicht als echte Zahlungen oder Konten dargestellt.

### Color Philosophy
Tiefes Marineblau gibt der Plattform Vertrauen und Ruhe; ein klares elektrisches Blau markiert Aktion, Aktivität und Fortschritt. Warmes Off-White verhindert sterile Härte, während blasse Blauflächen nur für Zustände und Hinweise eingesetzt werden.

### Layout Paradigm
Ein asymmetrischer Editorial-Aufbau: links eine vertikale Seitenmarke, in der Mitte die Frage, rechts nur eine dezente Randnotiz. Sektionen brechen dieses Raster bewusst mit horizontalen Teilern und großzügigem Weißraum.

### Signature Elements
1. Der kleine, gedrehte quadratische Markenstempel.
2. Die vertikale No.-Markierung neben der Hauptfrage.
3. Blaue 1px-Linien als wiederkehrende Abstimmungs-/Redaktionssignale.

### Interaction Philosophy
Interaktionen sind unmittelbar und ruhig: Buttons verschieben sich nur leicht, Zustände werden per klarer Bestätigung mitgeteilt, Ergebnisse bleiben während der Abstimmung verborgen. Modals halten Nebenprozesse vom Kern der Abstimmung fern.

### Animation
Kurze Einblendung beim Öffnen von Dialogen, leichte Translation bei Hover und eine sanfte Veränderung des Fortschrittsbalkens. Keine dauerhafte Bewegung, keine dekorativen Loops.

### Typography System
System-Sans für Navigation, Meta-Informationen und Formulare. Eine enge, fette Display-Systemschrift für Fragen und Headlines. Groß-/Kleinschreibung dient als Informationshierarchie: uppercase für Labels, Satzfall für Inhalte.

### Brand Essence
Die Plattform für Menschen, die aus kleinen Alltagsfragen einen gemeinsamen Moment machen wollen. Persönlichkeit: direkt, neugierig, eigenständig.

### Brand Voice
Kurze, klare, leicht pointierte Texte.
- „Eine Frage. Zwei Seiten. Deine Stimme zählt.“
- „Kleine Fragen. Große Diskussionen.“

### Wordmark & Logo
Der Schriftzug ist mit einem gedrehten quadratischen Stempel kombiniert. Zwei weiße Linien im Stempel erinnern an die zwei Antwortseiten und funktionieren auch ohne Bilddatei als CSS-Marke.

### Signature Brand Color
`#145DE6` — ein elektrisches, sachliches Blau für Aktivität, CTA und Fortschritt.

## Technische Architektur
- `index.html`: semantische Single-Page-Struktur, Modals und Inhaltssektionen.
- `style.css`: responsive Mobile-First-Styling ohne Framework.
- `script.js`: UI-Zustand, LocalStorage, Abstimmungen, Timer, Rotation, Einreichungen, Gebote, Demo-Auth und Admin-Demo.
- `public/manus-routes.json`: Route-Manifest für die Preview.
- `requirements.md`: Produktanforderungen und spätere Backend-Grenzen.

### Datenmodell für spätere Migration
Die Demo hält ein gemeinsames Objekt, trennt darin aber logisch `user`, `questions`, `votes`, `submitted` und Status-/Queue-Felder. Für Supabase sollten daraus separate Tabellen werden: `users`, `questions`, `votes`, `queue_entries`, `priority_bids`, `payments`, `publication_events`. Die 1.000-Stimmen-Grenze und Queue-Reihenfolge müssen serverseitig transaktional abgesichert werden.

## Laufzeit
Der Preview-Dienst ist ein statischer Python-HTTP-Server auf Port 3000. Keine externen Abhängigkeiten, keine echten Zahlungen, kein echter Login und keine serverseitige Zeitsteuerung sind in dieser ersten Frontend-Version aktiviert.
