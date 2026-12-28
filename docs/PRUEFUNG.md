# Prüfstand 27.12.2026

Fassung 1.0.0, `index.html` 5.240.933 Bytes, SHA-256 `89d75d87ee932e05cca8d3f8613dd025f3df91e7f24436c4c14d18cde4ea1e04`.

## Tempo im Vergleich

MacBook mit M5 Max, Chrome, Cockpit, 3200 × 1800, Bildbegrenzung aus.

| | Original | BrowserRace |
| --- | --- | --- |
| Download | 63,6 MB | 5,2 MB |
| Bilder je Sekunde, allein | 157 | 508 |
| 99 % der Bilder schneller als | 14,6 ms | 5,5 ms |
| Zeichenaufrufe | 189 | 111 |
| Dreiecke | 1,35 Mio. | 227.000 |

Mit sechs Autos waren es 467 Bilder je Sekunde. Diese Werte stammen von einem Zwischenstand desselben Tages. Die Endfassung wurde nur noch auf dem stark ausgelasteten Mac gemessen (Last 26): 239 allein mit einem einzelnen Hänger von 425 ms, 262 mit sechs Autos. Eine Messung auf ruhigem Rechner steht aus. An einem 60-Hertz-Bildschirm sind beide Spiele auf diesem Mac flüssig, der Gewinn zeigt sich auf schwächeren Geräten.

## Geprüft

- Rundenzeiten, Bremsweg, Mauer, Berührung und Datenpakete (`npm test`).
- Rennen zu dritt in drei Chrome-Prozessen auf einem Mac, geöffnet als Datei, mit lokaler Vermittlung: gleiches Ergebnis auf allen, größte Abweichung 1,47 m, Ausstieg von Gast und Gastgeber.
- Gäste, deren Begrüßung vor dem zweiten Datenkanal eintrifft. Ohne die Korrektur scheitert dieser Test.
- Safari 27.3 auf dem Mac: Einzelfahrt mit 60 Bildern je Sekunde.
- Touch-Bedienung in Hoch- und Querformat, in Chrome simuliert.
- axe-core in Menü und Dialogen. Ohne Meldung.
- `npm audit` und OSV ohne Treffer.

## Offen

- **Auto und Cockpit sind schlichter als im Original.** Die Umgebung ist auf Augenhöhe, der Wagen noch nicht.
- Rennen zwischen verschiedenen Internetanschlüssen. Über den echten PeerJS-Dienst lief die Endfassung am 28.12.2026 zu dritt, aber alle drei Fahrer saßen am selben Mac (größte Abweichung 1,43 m).
- Mehrspieler über getrennte Internetanschlüsse und in Safari.
- Firefox, echte Handys, Gamepad, Klang nach Gehör.
- Ein ganzes Rennen von Menschen gefahren.
