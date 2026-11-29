# SVWS-Prognos — Projekt-Memory für neue Sessions

> Diese Datei ersetzt nicht die ADRs, sondern bietet einen schnellen Einstieg.
> Bitte nach jeder größeren Änderung aktualisieren.

---

## Was ist dieses Projekt?

**SVWS-Prognos** ist eine Vue 3 Single-Page-Application (+ Electron-Wrapper) für
Gesamtschulen, Sekundarschulen und Primusschulen in NRW. Die App berechnet automatisch,
welchen Schulabschluss ein Schüler voraussichtlich erreichen wird — gemäß der
**APO-SI20** (Ausbildungsordnung Sek. I, gültig ab 01.08.2020).

Sie verbindet sich direkt mit dem **SVWS-Server** der Schule (NRW-Schulverwaltungssoftware)
und liest Noten-/Lernabschnittsdaten per REST-API. Die Berechnung läuft vollständig
clientseitig — kein eigenes Backend.

---

## ⚠️ Sicherheits-Constraints (absolut einzuhalten)

| Regel | Details |
|---|---|
| **Credentials nur im RAM** | Benutzername + Passwort ausschließlich im Pinia-`authStore`. KEIN localStorage, KEIN sessionStorage. |
| **`delphiSrc/` niemals einchecken** | Enthält alten proprietären Delphi-Quellcode. Steht in `.gitignore`. |
| **Credentials nie loggen** | Weder in Konsole noch in Fehlermeldungen. |

---

## Tech-Stack

| Bereich | Technologie |
|---|---|
| Framework | Vue 3 (`<script setup>`, Composition API) |
| Sprache | TypeScript 5.7 |
| UI-Komponenten | PrimeVue 4 (Aura-Preset) + PrimeIcons |
| State Management | Pinia |
| Routing | Vue Router 4 (Hash-History, wegen Electron) |
| HTTP | Axios |
| Build | Vite 6 |
| Tests | Vitest 3 |
| Desktop | Electron 42 (main: `electron/main.cjs`) |
| Design-System | Eigenes Emerald-Token-Set (ADR 0017, `src/style.css`) |

---

## Projektstruktur

```
src/
├── main.ts                  # App-Einstiegspunkt, PrimeVue-Config, initTheme()
├── App.vue                  # Nur Toast + RouterView
├── style.css                # Design-Tokens (Light + Dark)
├── components/
│   ├── ThemeToggle.vue      # Button: System/Hell/Dunkel (in jedem View-Header)
│   ├── LegalFooter.vue      # Hilfe-Link, Impressum- und Datenschutz-Modal (ConnectView)
│   └── prognose/
│       └── GruppenprognoseDialog.vue  # Modal der Schülerliste: Optionen, Fortschritt, Ergebnisliste
├── composables/
│   └── useTheme.ts          # Theme-State (preference: Ref<'system'|'light'|'dark'>)
├── utils/
│   └── noten.ts             # Notenkürzel mit Tendenz: parseNote(), notenWert() (+ Test, ADR 0020)
├── models/                  # Reine TypeScript-Interfaces, kein State
│   ├── AppError.ts
│   ├── Fach.ts              # FachDaten (id, kuerzel, kuerzelStatistik, istFremdsprache)
│   ├── GEAbschluss.ts       # Antwort von prognose_leistungsdaten (nur Abgleich, s. u.)
│   ├── Lernabschnitt.ts     # SvwsLernabschnittsdaten, SvwsLeistungsdaten, Leistung …
│   ├── PrognoseErgebnis.ts  # AbschlussTyp, PrognoseErgebnis, PrognoseHinweis
│   └── Schueler.ts          # Schulstammdaten, SvwsSchuelerListeEintrag, Schueler, Klasse …
├── rules/                   # Prognose-Engine (APO-SI20)
│   ├── types.ts             # EingabeFach, RegelwerkInput, RegelwerkErgebnis
│   ├── apoSI20.ts           # Vollständige APO-SI20-Implementierung
│   ├── apoSI20.test.ts      # 78 Testfälle gegen test-json/
│   └── index.ts             # berechnePrognose() — öffentlicher Einstiegspunkt
├── router/index.ts          # Hash-History, Auth-Guard
├── services/
│   ├── apiClient.ts         # Axios-Client (Basic Auth, Electron-/Browser-Proxy)
│   ├── svwsService.ts       # SVWS-REST-Aufrufe inkl. Mapping (lesen + PATCH/DELETE)
│   ├── prognoseBerechnung.ts # Prognose eines Schülers aus SVWS-Daten: laden, Fächer bauen, berechnen,
│   │                        # Prognosetext, Vergleich mit Gespeichertem, speichern (+ Test); für
│   │                        # Einzelansicht und Gruppenprognose
│   ├── gruppenprognose.ts   # Bewertung je Schüler für die Gruppenprognose, paralleler Lauf (+ Test)
│   ├── prognoseEingabe.ts   # Schul-Fachkürzel → Rechenkürzel der Engine (+ Test)
│   ├── schildAbschluss.ts   # AbschlussTyp → Katalog-ID / Schild-Kürzel GE/APO-SI20/… (+ Test)
│   └── errorService.ts      # toAppError(), useErrorService()
├── stores/
│   ├── auth.ts              # Verbindung, Schulform (GE/SK/PS), schulformUnterstuetzt
│   ├── faecher.ts           # Fächerkatalog der Schule (/faecher), ensureLoaded()
│   ├── schueler.ts          # Auswahlliste je Abschnitt + gespeicherte Abschlüsse
│   ├── schuljahresabschnitt.ts
│   └── prognose.ts          # notenbilder/ergebnisse (Map) — derzeit ungenutzt
└── views/
    ├── ConnectView.vue           # Login-Formular → authStore.connect()
    ├── DashboardView.vue         # 6 Kacheln: Schuldaten, Auswertungen, Manuell; darunter Jg 8/9/10
    ├── SchuelerauswahlView.vue   # Schülertabelle je Jahrgang: Abschnitt-, Status-, Klassenfilter,
    │                             # gespeicherter Abschluss/Prognose je Schüler; mit Klassenfilter
    │                             # Markierung + Button „Gruppenprognose“
    ├── PrognoseView.vue          # ⭐ Prognose eines Schülers aus SVWS-Daten: Halbjahr/Quartal,
    │                             # Noten bearbeiten, Speichern (PATCH), Weiter zum nächsten Schüler
    ├── ManuellePrognoseView.vue  # Prognose ohne Server-Daten (Formular / JSON-Import)
    ├── AuswertungenView.vue      # Abschlussübersicht je Klasse/Jahrgang, Sprung zur Prognose
    ├── NotenbildView.vue         # Platzhalter („Implementierung folgt“)
    └── EinstellungenView.vue     # Platzhalter („Implementierung folgt“)
```

---

## Routen

| Name | Pfad | View | Auth |
|---|---|---|---|
| `connect` | `/connect` | ConnectView | Nein |
| `dashboard` | `/` | DashboardView | Ja |
| `jahrgang` | `/jahrgang/:jg` | SchuelerauswahlView | Ja |
| `manuell` | `/manuell` | ManuellePrognoseView | Ja |
| `auswertungen` | `/auswertungen` | AuswertungenView | Ja |
| `notenbilder` | `/schueler/:id/notenbilder` | NotenbildView | Ja |
| `prognose` | `/schueler/:id/prognose` | PrognoseView | Ja |
| `einstellungen` | `/einstellungen` | EinstellungenView | Ja |

---

## Prognose-Engine (APO-SI20) — das Kernstück

### Einstiegspunkt

```typescript
// src/rules/index.ts
import { berechnePrognose } from '@/rules'

const ergebnis = berechnePrognose({
  jahrgang: '10',           // '8' | '9' | '10' | null
  schulform: 'GESAMTSCHULE',
  faecher: EingabeFach[],
})
// ergebnis.empfehlung: 'OA' | 'ESA' | 'EESA' | 'MSA' | 'MSA_Q'
// ergebnis.protokoll: string[]  — Berechnungsprotokoll für Beratungslehrer
// ergebnis.nachpruefungen: je nicht erreichter Stufe die NP-Fächer (ggf. leer, mit LBNW)
// ergebnis.nachpruefung: { abschluss, faecher } | null — maßgeblich (nächsthöhere Stufe, ohne LBNW)
```

### EingabeFach-Format (flach, nicht verschachtelt)

```typescript
interface EingabeFach {
  kuerzel: string          // 'D', 'M', 'WP1' → wird zu 'WPU' normiert
  note: number             // 1–6
  kursart: 'E' | 'G' | 'Sonstige'
  bezeichnung?: string
  istFremdsprache?: boolean  // true → ZusatzFS (außer 'E')
}
```

### Berechnungsreihenfolge

```
1. ESA prüfen:
   - Jg. 10 → automatisch ESA (§40 Abs. 3)
   - Sonst: FG_ESA bauen + isEESA() prüfen

2. EESA prüfen (immer, unabhängig von ESA):
   - Nur wenn LBNW vorhanden
   - FG_EESA bauen + isEESA() prüfen

3. MSA/MSA-Q prüfen (nur wenn Prognose ≠ OA):
   - FLD-NW finden (erstes CH/PH/BI mit E- oder G-Kurs)
   - isMSA() → direkter Pass oder Ausgleichsprüfung
   - checkMSAAusgleich() → XOR-Regel (FG1 ODER FG2 gleicht aus)
   - isMSAQ() → strengere Schwellen (E≥4, G≥3 statt E≥5, G≥4)
   - checkMSAQAusgleich() → OR-Regel (FG1 UND FG2 dürfen ausgleichen)

4. Wenn !esaErreicht → Prognose = 'OA' (überschreibt alles)
```

### Wichtige Konstanten und Sonderfälle

| Konstante/Regel | Wert/Verhalten |
|---|---|
| `APO20_IGNO` | `['LBAL', 'AT', 'AH', 'AW', 'PK']` — global ignoriert |
| WP-Normierung | `/^WP\d/` → `'WPU'` (WP1, WP2, … alle gleich) |
| ZusatzFS | `istFremdsprache=true && kuerzel≠'E'` — nur in ESA/EESA ignoriert, NICHT in MSA |
| FLD (E-Kurs) | Note-1 für ESA/EESA; für MSA: max. 2 E-Kurse (3 für MSA-Q), Überschuss → G mit note-1 |
| FLD-NW-Block | E=6 oder G>4 → kein MSA/MSA-Q möglich |
| LoescheMinderleistung | Ein X-Kurs-Defizit in FG2 wird gestrichen (MSA-Ausgleich) |
| EESA: ignoriert BI/CH/PH | Diese Fächer zählen in EESA nicht (nur in MSA via FLD-NW) |

### Tests

```bash
npx vitest run   # 7 Testdateien, 146 Tests grün (apoSI20.test.ts: 99)
```

`apoSI20.test.ts` liest automatisch alle `.json`/`.JSON`-Dateien aus `test-json/`
(eingecheckt, 78 Dateien). Format: `{ input: { jahrgang, faecher }, Prognose: { abschluss } }`.
Dazu kommen `services/prognoseEingabe.test.ts`, `services/schildAbschluss.test.ts` und
`services/prognoseBerechnung.test.ts` (Fachreihenfolge, Rundlauf der Annahmen im Prognosetext) und
`services/gruppenprognose.test.ts`.

---

## ManuellePrognoseView — Layout-Details

Prognose ohne Server-Daten. Zwei-Spalten-Layout:

```
Toolbar: [← Manuelle Prognose] [spacer] [Jahrgang ▼] [Schulform ▼] [ThemeToggle]
─────────────────────────────────────────────────────────────────────────────────
│ Fächerkarte (2fr)                      │ Prognosepanel (1fr)                  │
│ ┌────┬────────┬────┬────────┬──┬──┐    │ ┌──────────────────────────────────┐ │
│ │Kürz│Bezeichn│Note│Kursart │FS│ ✕│    │ │ farbiger Header: Badge + Name    │ │
│ ├────┼────────┼────┼────────┼──┼──┤    │ ├──────────────────────────────────┤ │
│ │... │ ...    │ .. │ ...    │☐ │  │    │ │ Protokoll (scrollbar, Monospace)  │ │
│ └────┴────────┴────┴────────┴──┴──┘    │ │  Prüfe ESA                        │ │
│ Buttons: [Fach hinzufügen][JSON laden] │ │  ─────────                        │ │
│          [Entfernen]                   │ │    FG1: D(3), M(3), ...           │ │
└────────────────────────────────────────└──────────────────────────────────────┘
```

### Wichtige Implementierungsdetails

- **Reaktivität**: Alle Tabellen-Inputs nutzen `:model-value` + `@update:model-value`
  mit explizitem `faecher[idx].field = v` (nicht `v-model="fach.field"`), um sicheres
  reaktives Schreiben in `ref<FormFach[]>` zu gewährleisten.
- **JSON-Import**: Unterstützt `{ input: { jahrgang, faecher } }` (test-json-Format)
  sowie flache Arrays/Objekte.
- **Protokoll**: `ergebnis.protokoll` enthält die Berechnungsschritte als `string[]`,
  generiert in `apoSI20.ts`. Zeilenklassen nach Präfix: `✓` grün, `✗` rot, `⚠` gelb,
  `Prüfe`/`──` fett, `══` Primärfarbe.
- **Grid**: `grid-template-columns: 2fr 1fr; align-items: stretch` — beide Spalten
  gleich hoch; Protokoll füllt mit `flex: 1; min-height: 0`.

---

## Theme-System

- **Klasse**: PrimeVue konfiguriert mit `darkModeSelector: '.dark'`
- **Toggle**: `src/components/ThemeToggle.vue` — Zyklus System → Hell → Dunkel
- **Persistence**: `localStorage['dark-mode']` (kein Sicherheitsbedenken, kein Credential)
- **Systemänderungen**: `matchMedia`-Listener in `useTheme.ts` aktiv
- **Platzierung**: In jedem View-Header integriert (kein globaler Floating-Button)

---

## API-Client (Dual-Mode: Electron vs. Browser)

```typescript
// Electron: direkte HTTPS-Verbindung zum SVWS-Server
resolvedBase = `${baseUrl}/db/${schema}`

// Browser (Dev): Vite-eigener Proxy unter /svws-proxy
// Header X-Proxy-Target leitet den Vite-Middleware-Proxy weiter
resolvedBase = `/svws-proxy/db/${schema}`
```

Der Proxy läuft nur im Vite Dev-Server (`vite.config.ts` → `dynamicProxy()`-Plugin).
Im Production-Build (Electron) wird direkt per HTTPS verbunden.

---

## SVWS-Schnittstelle: OpenAPI + Kataloge (`data/openAPI/`)

Snapshots der Server-Schnittstelle — **erste Quelle**, bevor Endpunkte oder Feldnamen geraten werden.
Beide Dateien sind eingecheckt, damit Server-Änderungen per `git diff` verfolgt werden können.

| Datei | Inhalt | Quelle (lokaler SVWS-Server) |
|---|---|---|
| `server.json` | OpenAPI 3.0.1, `info.version` = Serverversion (Stand: `1.5.0-SNAPSHOT`, 774 Pfade, 543 Schemas) | `https://localhost:8443/openapi/server.json` |
| `allinone.json` | 74 Kataloge als `{ <Name>: { version, daten: [{ bezeichner, historie: [{ id, kuerzel, text, gueltigVon, gueltigBis }] }] } }` | `https://localhost:8443/types/allinone.json` |

```bash
curl -k -o data/openAPI/server.json    https://localhost:8443/openapi/server.json
curl -k -o data/openAPI/allinone.json  https://localhost:8443/types/allinone.json
git diff --stat data/openAPI/
```

Nach einem Update prüfen, ob sich etwas für Prognos geändert hat:

- **Genutzte Endpunkte** (in `server.json` alle unter `/db/{schema}`):
  `/schule/stammdaten`, `/faecher`, `/schueler/abschnitt/{abschnitt}/auswahlliste`,
  `/schueler/lernabschnittsdaten/{idSchueler}/{idSchuljahresabschnitt}` (GET),
  `/schueler/lernabschnittsdaten/{id}` (PATCH), `/schueler/leistungsdaten/{id}` (PATCH/DELETE),
  `/abschluesse/schueler/lernabschnittsdaten/{id}` (GET/PATCH, Abschluss speichern, ADR 0018),
  `/schild3/pruefungsordnungen`. Nur als Referenz/Abgleich:
  `/schild3/pruefungsordnungen/optionen` (Abschluss-Kürzel, `scripts/explore-pruefungsordnungen.mjs`)
  und `/gesamtschule/schueler/{id}/prognose_leistungsdaten/abschnitt/{abschnittID}`.
- **Relevante Kataloge** in `allinone.json`:
  - `SchulabschlussAllgemeinbildend` — liefert die `idAbschluss`-Werte für den Abschluss-PATCH
    (OA `0`, ESA `2001`, EESA `5001`, MSA `10000`, MSA-Q `11000`; `KATALOG_ID` in
    `services/schildAbschluss.ts`). Ändern sich dort IDs, muss `KATALOG_ID` nachgezogen werden.
  - `ZulaessigeKursart` (z. B. `E`, `G`, `WPI`, `EGSN` — siehe `prognoseEingabe.ts`),
    `Fach` (Statistik-Kürzel), `Note`, `Schulform`, `Jahrgaenge`.

---

## Schuljahresabschnitt

Schülerliste, Auswertungen und Dashboard zeigen immer den **aktuellen** Abschnitt aus den
Schulstammdaten (`schuljahresabschnittStore.ausgewaehltId`, wird nur beim Anmelden gesetzt).
Nur die PrognoseView kann für einen Schüler einen anderen Abschnitt wählen — lokal, angeboten
werden nur seine Abschnitte in Jg. 8–10 (`/schueler/{id}/lernabschnitte`, mit damaligem
Jahrgang/Klasse). Ein früherer Abschnitt ist dort **nur zum Ansehen** (`nurAnsehen`): gespeicherte
Prüfungsordnung und „Ist Prognose“ werden unverändert angezeigt, Speichern ist gesperrt, kein
Nachfrage-Dialog; Noten lassen sich zum Durchrechnen ändern. Der nächste Schüler bzw. jede andere
Ansicht startet wieder im aktuellen Abschnitt. Hintergrund: Die Auswahlliste füllt frühere Abschnitte mit den aktuellen Daten auf
(Schüler ohne Lernabschnitt erscheinen mit heutigem Jahrgang).

---

## Pinia-Stores — Überblick

| Store | Inhalt | Besonderheit |
|---|---|---|
| `authStore` | `baseUrl`, `schema`, `username`, `schulformKuerzel`, `schulform`, `schulformUnterstuetzt`, `isConnected` | **Kein Passwort gespeichert** — nur im apiClient-Closure. `connect()` lädt `/schule/stammdaten`; nur GE/SK/PS gelten als unterstützt (sonst Jahrgangskacheln gesperrt) |
| `schuljahresabschnittStore` | `abschnitte[]`, `ausgewaehltId`, `ausgewaehlt` | `setFromStammdaten()` setzt `istAktuell` und wählt den aktuellen Abschnitt |
| `schuelerStore` | `klassen[]`, `schueler[]`, `ausgewaehltId`, `laedt`, `fehler`, `abschlussLaedt` | Zwischenspeicher je Abschnitt (Auswahlliste + Abschluss/PO/Prognose-Flag je Schüler). `ladeAbschlussDaten(abschnitt, ids)` lädt nur Fehlendes der übergebenen Schüler nach (Schülerliste: gefilterte Zeilen, Auswertungen: aktive Jg. 8–10), 10 Anfragen parallel (eine pro Schüler, kein Sammel-Endpunkt), Übernahme in die Liste gesammelt alle 300 ms; ein neuer Aufruf bricht den alten ab. Die Auswahlliste enthält auch alle Ehemaligen (Schema ge1: 4129 Einträge, 799 aktiv); Status 8 (Abschluss), 9 (Abgang) und 10 (Ehemalige) filtert der Store daher ganz heraus. Für übrige Schüler ohne Lernabschnitt im Abschnitt liefert der Server ein leeres Array → als „kein Lernabschnitt“ zwischengespeichert. `loadFuerAbschnitt(…, neu = true)` = „Neu laden“. PrognoseView hält den Eintrag per `aktualisiereAbschluss()` aktuell. Wird beim Abmelden geleert |
| `faecherStore` | `faecher[]`, `faecherMap` (id → FachDaten) | Einmalig per `ensureLoaded()`, beim Abmelden geleert |
| `prognoseStore` | `notenbilder`, `ergebnisse` (Maps), Flags `laedt`/`schreibt` | Derzeit von keinem View genutzt |

---

## Was ist noch Platzhalter / TODO

| View/Bereich | Status |
|---|---|
| `NotenbildView` | Platzhalter („Implementierung folgt“), Route `notenbilder` existiert |
| `EinstellungenView` | Platzhalter („Implementierung folgt“), Route `einstellungen` existiert |
| `prognoseStore` | Vorhanden, aber ungenutzt |
| `svwsService.ts` Legacy | `loadKlassen`, `loadSchueler`, `loadNotenbild` (für NotenbildView vorgesehen) und `loadPrognoseLeistungsdaten` (nur Abgleich gegen den Server) ohne Aufrufer |

---

## Konventionen im Code

- **Sprache**: UI-Text und Kommentare auf Deutsch; TypeScript-Interfaces/Variablen
  in camelCase auf Deutsch (z.B. `jahrgang`, `schulform`, `faecher`)
- **Keine Comments**: Nur wenn der *Warum* nicht offensichtlich ist
- **Keine Features auf Vorrat**: Kein Over-Engineering
- **Imports**: `@/` alias für `src/`, kein relativer Import über Verzeichnisgrenzen
- **PrimeVue-Größen**: `size="small"` in kompakten Views; Header von Schülerliste und PrognoseView in Standardgröße (Titel 1.35rem, Theme-Button 2.5rem)
- **v-for Reaktivität**: Immer `faecher[idx].field = v` statt `fach.field = v`
- **Kein localStorage für Credentials**: Strikt — authStore ist RAM-only

---

## Schnellstart-Befehle

```bash
npm run dev          # Vite Dev-Server (mit CORS-Proxy für SVWS)
npm run test         # Vitest (146 Tests)
npx tsc --noEmit     # TypeScript-Check ohne Build
npm run electron:dev # Electron-App (erfordert vorherigen Build)
npm run build        # Produktions-Build nach dist/
```

---

## Bekannte Stolperfallen

1. **Volar-Cache**: IDE zeigt manchmal stale Typ-Fehler (z.B. `protokoll` nicht gefunden).
   `npx tsc --noEmit` ist die Wahrheit. Lösung: TS-Server in VS Code neustarten.

2. **test-json Pfad**: In `apoSI20.test.ts` ist `TEST_JSON_DIR` zwei Ebenen über
   `src/rules/` → `resolve(__dirname, '../../test-json')`.

3. **WP-Normierung**: `WP1`, `WP2`, etc. werden intern zu `WPU`. Im Eingabeformular
   kann der Nutzer `WP1` eingeben — die Normierung passiert in `normKuerzel()`.
   SVWS-Daten tragen Schulkürzel (`F6 WP1`, `E5`, `REL` …): `services/prognoseEingabe.ts`
   ordnet sie wie PM2 zu — WP-Fach über Kursart `WPI` → `WPU`, `EGSN` über Kursart,
   Kernfächer/NW/AL/GL über das Statistik-Kürzel. Gegen `prognose_leistungsdaten`
   des SVWS-Servers geprüft (239 Schüler Jg 9/10, identische Prognosen).

4. **ZusatzFS**: Nur `istFremdsprache=true && kuerzel≠'E'` gilt als Zusatz-FS.
   Englisch (`E`) ist KEIN ZusatzFS, auch wenn `istFremdsprache=true` gesetzt ist.

5. **Keine FLD-NW-Sperre in `isMSA`/`isMSAQ`**: In PM2 ist sie toter Code (`FLD_NW_Fach` wird
   dort nie belegt), die Fälle scheitern ohnehin an der 2NS/3NS-Prüfung. Nicht wieder einbauen:
   Sie ändert zwar keinen Abschluss, aber die Nachprüfungssuche (Test „2x2NS in FG2“).

6. **MSAQ fg2DefAnz**: Zählt nur `fg2_1NSAnz` (nicht `+ fg2_2NSAnz`), weil 2NS-Fächer
   bereits in 1NS enthalten sind.

7. **MSA-Ausgleich fehlende "3"**: FLD-NW gleicht nur mit E≤3 oder **G≤2** aus
   (PM2 `CheckMSAAusgleich`), nicht mit G=3.

8. **Vorprüfung** (`vorpruefung()` in `apoSI20.ts`, PM2 `AddDokuPreCheck`): Befunde landen in
   `hinweise`, `vollstaendig` wird `false`, Speichern bleibt erlaubt.
   - GL-Note + Einzelnoten EK/GE/WP → Warnung, EK/GE/WP werden ignoriert (PM2 bricht ab).
   - Mehr als ein NW-Fach mit E-/G-Kurs → alle Prüfungen abgebrochen (außer ESA Jg. 10).
   - FLD-Pflicht (`RegelwerkInput.halbjahr` = Abschnitt 1/2): Jg. 8 und Jg. 9/1. Hj. nur
     E, M; ab Jg. 9/2. Hj. D, E, M und ein NW-Fach (CH/PH/BI). Fehlt eine → MSA/MSA-Q
     abgebrochen. Vorher rechnet MSA auch ohne NW-Kurs. Jg. 9 ohne Halbjahr: keine FLD-Pflicht.
     Der SVWS-Server kennt keinen Quartalsbetrieb mehr: Abschnitt = Halbjahr, pro Abschnitt
     gibt es eine Quartals- und eine Halbjahresnote (`noteQuartal`/`note`). Die Umrechnung
     von vier Abschnitten in PM2 (`GetPM2Halbjahr`) ist daher bewusst nicht übernommen.

9. **Abschluss speichern** (ADR 0018): Zwei PATCHes — erst `/schueler/lernabschnittsdaten/{id}`
   (Prüfungsordnung in Langform `GE/APO-SI20/5-10`, Prognose-Flag, LBNW), dann
   `/abschluesse/schueler/lernabschnittsdaten/{id}` mit `idAbschluss` (Katalog-ID, kein Kürzel).
   Mit Quartalsnoten gerechnet → `idAbschlussQuartalsprognose`/`textErgebniseQuartalsprognose`.
   Der neue Endpunkt nimmt die PO bewusst nur in Kurzform (`APO-SI20`, Langform → 400); die DB
   bleibt Schild3-kompatibel. Geplant: später atomar in einem PATCH über `/abschluesse/…`.
   Server-Eigenheit: ungültige ID → still `null`
   (daher Antwort des PATCH prüfen, 200 mit `Abschlussdaten`).
   Jg. 8: GET/PATCH → 400 „Abschlussberechnung nicht unterstützt“ — Ansicht lädt trotzdem,
   Abschluss wird dort nicht gespeichert (`abschlussNichtUnterstuetzt` in PrognoseView); der
   Prognosetext geht dann über die Lernabschnittsdaten. Angenommene Kursarten (nicht in SVWS
   gespeichert) stehen im Prognosetext und werden beim Öffnen wieder angenommen
   (`faecherMitAnnahmen()` in `services/prognoseBerechnung.ts`), ebenso per Haken ausgeschlossene Fächer.

10. **Fachreihenfolge im Prognosetext**: Das Protokoll listet die Fächer in Eingabereihenfolge.
    Der Server liefert die Leistungsdaten eines Lernabschnitts in wechselnder Reihenfolge, daher
    sortiert `baueRohFaecher()` (`services/prognoseBerechnung.ts`) sie fest nach `FachDaten.sortierung` (dann Leistungs-ID), und
    `kernfaecherNachOben()` bricht Gleichstände über diese Position. Sonst weicht der Text nach
    Speichern und Neuladen vom gespeicherten ab und der Speichern-Dialog kommt erneut.

11. **Gruppenprognose** (Schülerliste, nur mit Klassenfilter): markierte Schüler werden mit
    demselben Service wie die Einzelansicht berechnet (`ladePrognoseKontext`, `faecherMitAnnahmen`,
    `berechne`, `protokollText`, `speicherePrognose`), damit die Einzelansicht danach keinen
    abweichenden Prognosetext meldet. Noten werden nie geändert, „Ist Prognose“ nach
    `standardIstPrognose()`, Prüfungsordnung APO-SI20. Übersprungen: AOSF, ohne Noten, Jg. 8 mit
    Quartal, endgültiger Abschluss (außer Option „überschreiben“). Gespeichert wird nur bei Änderung.

12. **Tendenznoten** (ADR 0020): Bis zur Engine ist eine Note das SVWS-Kürzel als String
    (`'2+'`), nie eine Zahl. Nicht direkt vergleichen (`note >= 5`), sondern über `notenWert()`.
    LBNW bleibt eine Zahl ohne Tendenz.

13. **Nachprüfungen** (PM2: `CheckNP`, `TesteNachPruefung`): Ob gesucht wird, liefert die
    jeweilige Prüfung als `checkNP`. Je Kandidat wird die Note um eine Stufe verbessert und die
    Stufe neu geprüft. Referenz sind die Protokollzeilen in `test-json/` (64 Prüfungen, gleiche
    Reihenfolge), **nicht** das Feld `npFaecher`. Zwei PM2-Regeln sind übernommen, ändern aber
    praktisch keine Fächermenge: das NP-Fach zählt nicht als Ausgleich; der umgewandelte
    FLD-NW-Kurs wird wieder als E 5 geprüft. Quelle: `PrognoseUtils.pas` (nicht im Repo).

14. **Felder leeren per PATCH**: Der SVWS-Server ändert nur die gesendeten Felder; `null` leert
    ein Feld. `null`-Werte daher nie aus dem PATCH-Body filtern, sonst bleiben gelöschte Noten
    (auch LBNW) gespeichert. Bei Noten wird nur `note` bzw. `noteQuartal` gesendet. Geprüft am
    Quellcode des SVWS-Servers (Zweig `dev`: `SchuelerLeistungsdatenMapper.patch`).
