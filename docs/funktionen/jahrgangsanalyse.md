<div align="center">
<svg xmlns="http://www.w3.org/2000/svg" width="220" height="52" viewBox="0 0 220 52" role="img" aria-label="SVWS Prognos">
  <defs>
    <linearGradient id="hg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#1A2E5A"/>
      <stop offset="100%" stop-color="#2D5FA6"/>
    </linearGradient>
    <linearGradient id="gd" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#F7B32B"/>
      <stop offset="100%" stop-color="#F28F3B"/>
    </linearGradient>
  </defs>
  <rect width="52" height="52" rx="12" fill="url(#hg)"/>
  <rect x="10" y="36" width="6" height="8"  rx="1.5" fill="white" fill-opacity="0.40"/>
  <rect x="19" y="28" width="6" height="16" rx="1.5" fill="white" fill-opacity="0.40"/>
  <rect x="28" y="18" width="6" height="26" rx="1.5" fill="white" fill-opacity="0.40"/>
  <polyline points="13,40 22,32 31,22 39,13" fill="none" stroke="white" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
  <circle cx="39" cy="13" r="4.5" fill="url(#gd)"/>
  <circle cx="39" cy="13" r="2"   fill="white"/>
  <text x="64" y="22" font-family="system-ui,-apple-system,sans-serif" font-size="16" font-weight="700" fill="#111827">SVWS Prognos</text>
  <text x="64" y="38" font-family="system-ui,-apple-system,sans-serif" font-size="11" fill="#6b7280">Abschlussprognose · NRW Sek. I</text>
</svg>
</div>

---

# Jahrgangsprognose (Jahrgang 8 / 9 / 10)

[← Funktionen](index.md) · [← Übersicht](../index.md)

Über die Jahrgangs-Kacheln auf dem Dashboard gelangen Sie zur Schülerübersicht für Jahrgang 8, 9 oder 10. Hier sehen Sie alle Schülerinnen und Schüler des gewählten Jahrgangs aus Ihrem SVWS-System und können deren Abschlussprognosen einsehen.

> **Hinweis:** Für diese Funktion muss eine aktive Verbindung zum SVWS-Server bestehen. Die Daten werden direkt aus dem SVWS-System geladen.

---

## Aufbau der Ansicht

```
Toolbar: [← Zurück]  Jahrgang 10  [Schuljahresabschnitt ▼]  [Klasse ▼]
────────────────────────────────────────────────────────────────────────
  42 Schüler

  Nachname     Vorname      Klasse    Prognose    …
  ─────────────────────────────────────────────────
  Mustermann   Anna         10a       MSA-Q       →
  Beispiel     Max          10b       MSA         →
  …
```

---

## Schuljahresabschnitt wählen

In der Kopfzeile können Sie den **Schuljahresabschnitt** wählen (z. B. „2024/25 · 1. Halbjahr" oder „2024/25 · 2. Halbjahr"). Die Prognose wird jeweils auf Basis der Noten des gewählten Abschnitts berechnet.

Nach dem Verbinden ist automatisch der aktuelle Abschnitt ausgewählt.

---

## Klasse filtern

Mit dem Klassen-Filter können Sie die Ansicht auf eine bestimmte Klasse einschränken. Wählen Sie **„Alle Klassen"**, um den gesamten Jahrgang zu sehen.

---

## Schülerübersicht

Die Tabelle zeigt für jeden Schüler und jede Schülerin:

| Spalte | Inhalt |
|---|---|
| **Nachname** | Nachname aus SVWS |
| **Vorname** | Vorname aus SVWS |
| **Klasse** | Klassenbezeichnung |
| **Prognose** | Berechnete Abschlussprognose (OA / EESA / ESA / MSA / MSA-Q) |

Ein Klick auf eine Zeile öffnet die Detailansicht für diesen Schüler mit dem vollständigen Notenbild und dem Berechnungsprotokoll.

Noten lassen sich dort auch per Tastatur eingeben: Notenfeld anklicken, Ziffer **1–6** tippen, bei Bedarf danach **+** oder **-** für die Tendenz (Entf oder Rücktaste leert das Feld) und mit **Enter** ins Notenfeld darunter springen. So geben Sie alle Noten schnell von oben nach unten ein.

Tendenznoten (**1+** bis **5-**) werden angezeigt und in SVWS gespeichert. Die **Prognose berücksichtigt die Tendenz nicht**: 3+, 3 und 3- zählen als 3, und auch das Berechnungsprotokoll nennt die Note ohne Tendenz. Für die 6 und die LBNW-Note gibt es keine Tendenz.

---

## Spaltenwidths anpassen

Die Breite jeder Spalte kann durch Ziehen des Trennstrichs am Spaltenrand verändert werden.

---

## Jahrgangsspezifische Besonderheiten

### Jahrgang 8

Im achten Jahrgang ist die Prognose eine **Frühprognose**. Die Berechnung zeigt, welchen Abschluss der Schüler oder die Schülerin erreichen würde, wenn die aktuellen Noten zum Abschlusszeitpunkt bestehen bleiben.

- ESA und EESA werden geprüft
- MSA und MSA-Q werden geprüft
- Da der Abschluss noch nicht unmittelbar bevorsteht, dient die Prognose der frühzeitigen Beratung und Förderplanung

### Jahrgang 9

Die Prognose für Jahrgang 9 ist ebenfalls eine Hochrechnung.

- EESA wird geprüft (kann am Ende von Jahrgang 9 erteilt werden)
- MSA und MSA-Q werden geprüft
- Die Ergebnisse eignen sich gut für Beratungsgespräche zur Schullaufbahnplanung

### Jahrgang 10

Für Jahrgang 10 gilt:

- **ESA** wird automatisch gewährt (gemäß APO-SI20 §40 Abs. 3 — unabhängig von den Noten)
- MSA und MSA-Q werden geprüft

Die Prognose in Jahrgang 10 ist am unmittelbarsten relevant, da der Abschluss am Ende des Schuljahres erteilt wird.

---

## Abschlüsse verstehen

Eine ausführliche Erklärung der Abschlüsse und der Berechnungslogik:

→ [Schulabschlüsse verstehen](../abschluesse.md)

---

[← Zurück zur Übersicht](../index.md)
