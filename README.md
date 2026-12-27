# BrowserRace

Autorennen auf der Strecke von Portimão, komplett in einer HTML-Datei. `index.html` herunterladen, in Chrome oder Safari öffnen, fahren. Kein Server, kein Konto.

- **Rennen mit Freunden:** zwei bis sechs Personen, zwei Runden, die Autos berühren sich. Freie Plätze können Computerfahrer übernehmen.
- **Rennen gegen Gegner:** fünf Computerfahrer, zwei Runden.
- **Schnelle Runde:** gegen den Geist des Prüffahrers oder die eigene Bestzeit.
- **Kurve üben:** eine der 15 Kurven immer wieder anfahren.

Gefahren wird mit Tastatur, Gamepad oder per Touch. Die Belegung steht im Spiel unter „Steuerung“.

## Mit Freunden fahren

Das Projekt ist privat, es gibt also keine Webseite zum Verlinken. Schick deinen Freunden die Datei `index.html`. Alle brauchen dieselbe Fassung. Eine Person öffnet den Raum und verschickt den Raumcode, die anderen tragen ihn ein. Wer den Code hat, kann beitreten, solange Plätze frei sind.

PeerJS Cloud vermittelt den Kontakt, Google STUN sucht den direkten Weg. Beide sehen die IP-Adresse, die Mitfahrer auch. Die Renndaten gehen danach verschlüsselt von Gerät zu Gerät. In strengen Firmennetzen kann ein eigener TURN-Server nötig sein. Verlässt der Gastgeber den Raum, ist das Rennen für alle vorbei.

Jedes Gerät berechnet sein eigenes Auto. Das fühlt sich direkt an, schützt aber nicht vor Schummlern.

## Bauen und prüfen

```
npm ci
npm run build
npm test
npm run test:online
```

`test:online` startet drei getrennte Chrome-Prozesse und ersetzt nur die Vermittlung durch eine lokale Nachbildung. `ECHT=1 npm run test:online` nimmt den echten Dienst. Bitte sparsam, er sperrt bei vielen Verbindungen kurz hintereinander.

Die Strecke entsteht mit `werkzeug/strecke.cjs`, die Bilder mit `werkzeug/bilder.cjs`. Beides ist nur nötig, wenn sich die Vorlagen ändern.

Herkunft aller Daten und Bilder: [docs/QUELLEN.md](docs/QUELLEN.md). Prüfstand und offene Punkte: [docs/PRUEFUNG.md](docs/PRUEFUNG.md).
