// APO-SI20: Ausbildungsordnung Sekundarschule / Gesamtschule, in Kraft seit 2020
// Referenz: PrognoseUtils.pas aus PM2 (tPrognoseBerechnung), nicht im Repo

import type { Regelwerk, RegelwerkErgebnis, EingabeFach, Nachpruefungen, Nachpruefungsstufe } from './types'
import type { AbschlussTyp, PrognoseHinweis } from '@/models/PrognoseErgebnis'

const APO20_IGNO = new Set(['LBAL', 'AT', 'AH', 'AW', 'PK'])

type Niveau = 'E' | 'G' | 'X'

interface FGFach {
  kuerzel: string
  fgNote: number
  fgNiveau: Niveau
  eKursErsetzt?: boolean  // MSA/MSA-Q: überzähliger E-Kurs, als G-Kurs mit besserer Note gewertet
}

interface Gruppen {
  fg1: FGFach[]
  fg2: FGFach[]
}

interface EESAFaecher extends Gruppen {
  alle: FGFach[]  // beide Gruppen in Eingabereihenfolge (Reihenfolge der Nachprüfungsfächer)
}

function normKuerzel(kuerzel: string): string {
  return /^WP\d/.test(kuerzel) ? 'WPU' : kuerzel
}

function toNiveau(kursart: string): Niveau {
  if (kursart === 'E') return 'E'
  if (kursart === 'G') return 'G'
  return 'X'
}

// Zusätzliche Fremdsprache (istFremdsprache=true, kuerzel≠'E') — nur in ESA/EESA ignoriert
function isZusatzFS(f: EingabeFach): boolean {
  return f.istFremdsprache === true && normKuerzel(f.kuerzel) !== 'E'
}

function countNote(fg: FGFach[], noten: Set<number>, niveau: Niveau | '' = ''): number {
  return fg.filter(f => noten.has(f.fgNote) && (niveau === '' || f.fgNiveau === niveau)).length
}

// ─── ESA / EESA ────────────────────────────────────────────────────────────

function buildFG_ESA(faecher: EingabeFach[]): EESAFaecher | null {
  const fg1: FGFach[] = []
  const fg2: FGFach[] = []
  const alle: FGFach[] = []
  const fg1Keys = new Set(['D', 'M'])

  for (const f of faecher) {
    const kz = normKuerzel(f.kuerzel)
    if (APO20_IGNO.has(kz)) continue
    if (kz === 'LBNW') continue
    if (isZusatzFS(f)) continue

    const niv = toNiveau(f.kursart)
    const fgNote = niv === 'E' && f.note > 1 ? f.note - 1 : f.note
    const fach: FGFach = { kuerzel: kz, fgNote, fgNiveau: niv === 'E' ? 'G' : niv }

    alle.push(fach)
    if (fg1Keys.has(kz)) fg1.push(fach)
    else fg2.push(fach)
  }

  return fg1.length > 0 && fg2.length > 0 ? { fg1, fg2, alle } : null
}

function buildFG_EESA(faecher: EingabeFach[]): EESAFaecher | null {
  if (!faecher.some(f => normKuerzel(f.kuerzel) === 'LBNW')) return null

  const fg1: FGFach[] = []
  const fg2: FGFach[] = []
  const alle: FGFach[] = []
  const fg1Keys = new Set(['D', 'M', 'LBNW'])
  const eesaIgno = new Set(['BI', 'CH', 'PH'])

  for (const f of faecher) {
    const kz = normKuerzel(f.kuerzel)
    if (APO20_IGNO.has(kz)) continue
    if (eesaIgno.has(kz)) continue
    if (isZusatzFS(f)) continue

    const niv = toNiveau(f.kursart)
    const fgNote = niv === 'E' && f.note > 1 ? f.note - 1 : f.note
    const fach: FGFach = { kuerzel: kz, fgNote, fgNiveau: niv === 'E' ? 'G' : niv }

    alle.push(fach)
    if (fg1Keys.has(kz)) fg1.push(fach)
    else fg2.push(fach)
  }

  return fg1.length > 0 && fg2.length > 0 ? { fg1, fg2, alle } : null
}

// Ergebnis einer Prüfung; checkNP (PM2: CheckNP): Nachprüfungsfächer sind zu suchen
interface Pruefung {
  passes: boolean
  checkNP: boolean
}

// Gemeinsame Prüfung für ESA(Jg.9) und EESA — auf post-FLD-Noten angewendet
function isEESA(fg1: FGFach[], fg2: FGFach[]): Pruefung {
  const fg1_5 = countNote(fg1, new Set([5]))
  const fg1_6 = countNote(fg1, new Set([6]))
  const fg2_5 = countNote(fg2, new Set([5]))
  const fg2_6 = countNote(fg2, new Set([6]))
  const fg2_56 = fg2_5 + fg2_6
  const nein = (checkNP: boolean): Pruefung => ({ passes: false, checkNP })
  const ja: Pruefung = { passes: true, checkNP: false }

  if (fg1_6 >= 1) return nein(false)
  if (fg1_5 > 1) return nein(fg1_5 === 2)
  if (fg2_6 >= 2) return nein(false)
  if (fg2_6 === 1 && fg2_5 > 1) return nein(fg2_5 === 2)
  if (fg2_5 > 2) return nein(fg2_5 === 3)

  if (fg1_5 === 0) return fg2_56 <= 2 ? ja : nein(fg2_5 === 3 || (fg2_5 === 2 && fg2_6 === 1))
  return fg2_56 <= 1 ? ja : nein(fg2_5 === 2 || (fg2_5 === 1 && fg2_6 === 1))
}

// ─── MSA / MSAQ Fächergruppen ──────────────────────────────────────────────

// Sucht erstes CH/PH/BI mit E- oder G-Kurs
function getFLDNW(faecher: EingabeFach[]): string | null {
  for (const kz of ['CH', 'PH', 'BI']) {
    const f = faecher.find(f => normKuerzel(f.kuerzel) === kz && (f.kursart === 'E' || f.kursart === 'G'))
    if (f) return kz
  }
  return null
}

interface MSAFaecher {
  fg1: FGFach[]
  fg2: FGFach[]
  fldNW: string | null  // kuerzel des FLD-NW-Fachs (nach Konvertierung)
}

// Ohne FLD-NW (Jg. 8, Jg. 9/1. Hj.) rechnet PM2 MSA/MSA-Q trotzdem; ob sie Pflicht ist, prüft vorpruefung()
function buildFG_MSA(faecher: EingabeFach[], forMSAQ: boolean): MSAFaecher | null {
  const fldNWKuerzel = getFLDNW(faecher)

  const fg1Keys = new Set(['D', 'E', 'M', 'WPU'])
  const igno = new Set([...APO20_IGNO, 'LBNW'])

  type RohNote = { note: number; niveau: Niveau; eKursErsetzt?: boolean }
  const raw1 = new Map<string, RohNote>()
  const raw2 = new Map<string, RohNote>()

  for (const f of faecher) {
    const kz = normKuerzel(f.kuerzel)
    if (igno.has(kz)) continue
    const niv = toNiveau(f.kursart)
    if (fg1Keys.has(kz)) raw1.set(kz, { note: f.note, niveau: niv })
    else raw2.set(kz, { note: f.note, niveau: niv })
  }

  // PrepareZusaetzlicheEFaecher: überzählige E-Kurse auf G reduzieren (note-1)
  const threshold = forMSAQ ? 3 : 2
  const eCount1 = [...raw1.values()].filter(f => f.niveau === 'E').length
  const eCount2 = [...raw2.values()].filter(f => f.niveau === 'E').length
  let remaining = eCount1 + eCount2

  if (remaining > threshold) {
    // Schritt 1: FLD-NW aus FG2 konvertieren
    const fldEntry = fldNWKuerzel ? raw2.get(fldNWKuerzel) : undefined
    if (fldEntry && fldEntry.niveau === 'E') {
      fldEntry.note = fldEntry.note > 1 ? fldEntry.note - 1 : 1
      fldEntry.niveau = 'G'
      fldEntry.eKursErsetzt = true
      remaining--
    }
    // Schritt 2: M aus FG1 konvertieren, wenn noch zu viele E-Kurse
    if (remaining > threshold) {
      const m = raw1.get('M')
      if (m && m.niveau === 'E') {
        m.note = m.note > 1 ? m.note - 1 : 1
        m.niveau = 'G'
      }
    }
  }

  const makeFach = (kz: string, f: RohNote): FGFach =>
    ({ kuerzel: kz, fgNote: f.note, fgNiveau: f.niveau, eKursErsetzt: f.eKursErsetzt })

  const fg1 = [...raw1.entries()].map(([kz, f]) => makeFach(kz, f))
  const fg2 = [...raw2.entries()].map(([kz, f]) => makeFach(kz, f))

  if (fg1.length === 0 || fg2.length === 0) return null
  return { fg1, fg2, fldNW: fldNWKuerzel }
}

// ─── IsMSA ─────────────────────────────────────────────────────────────────

function isMSA(f: MSAFaecher): { passes: boolean; checkAusgleich: boolean } {
  const { fg1, fg2 } = f

  const eAnz = fg1.filter(f => f.fgNiveau === 'E').length + fg2.filter(f => f.fgNiveau === 'E').length

  // MSA 1NS-Schwellen: E≥5, G≥4, X≥5
  const def1 = (fg: FGFach[]) =>
    countNote(fg, new Set([5, 6]), 'E') + countNote(fg, new Set([4, 5, 6]), 'G') + countNote(fg, new Set([5, 6]), 'X')
  // MSA 2NS-Schwellen: E≥6, G≥5, X≥6
  const def2 = (fg: FGFach[]) =>
    countNote(fg, new Set([6]), 'E') + countNote(fg, new Set([5, 6]), 'G') + countNote(fg, new Set([6]), 'X')

  const fg1_1NS = def1(fg1), fg2_1NS = def1(fg2)
  const fg1_2NS = def2(fg1), fg2_2NS = def2(fg2)
  const fg2_X3 = countNote(fg2, new Set([1, 2, 3]), 'X')

  // Direkter Pass: ≥2 E-Kurse, keine Defizite, ≥2 Sonstige mit Note≤3
  if (eAnz >= 2 && fg1_1NS === 0 && fg2_1NS === 0 && fg2_X3 >= 2)
    return { passes: true, checkAusgleich: false }

  // Sofortiger Ausschluss
  if (fg1_1NS >= 2 || fg1_2NS >= 1 || fg2_2NS >= 2)
    return { passes: false, checkAusgleich: false }

  return { passes: false, checkAusgleich: eAnz >= 2 }
}

// ─── CheckMSAAusgleich ─────────────────────────────────────────────────────

// npFach: Fach, dessen Nachprüfung getestet wird; es zählt nicht als Ausgleichsfach
function checkMSAAusgleich(f: MSAFaecher, npFach?: FGFach): Pruefung {
  const { fg1, fg2 } = f
  // Außer bei Unterschreitungen um 3 (bzw. FG1: 2) Notenstufen kann eine Nachprüfung helfen
  const ohneNP: Pruefung = { passes: false, checkNP: false }
  const mitNP: Pruefung = { passes: false, checkNP: true }
  const ohneNPFach = (fg: FGFach[]) => fg.filter(x => x !== npFach)

  // 3NS: G-Kurs note=6 → kein Ausgleich
  if (countNote(fg1, new Set([6]), 'G') + countNote(fg2, new Set([6]), 'G') > 0) return ohneNP

  // FG1-Analyse
  const fg1_1NS = countNote(fg1, new Set([5, 6]), 'E') + countNote(fg1, new Set([4, 5, 6]), 'G') + countNote(fg1, new Set([5, 6]), 'X')
  const fg1_2NS = countNote(fg1, new Set([6]), 'E') + countNote(fg1, new Set([5, 6]), 'G') + countNote(fg1, new Set([6]), 'X')
  if (fg1_1NS > 1) return mitNP
  if (fg1_2NS > 0) return ohneNP

  // FG1-Ausgleiche: E≤3, G≤2, X≤3
  const fg1AusFaecher = ohneNPFach(fg1)
  const fg1Aus = countNote(fg1AusFaecher, new Set([1, 2, 3]), 'E') + countNote(fg1AusFaecher, new Set([1, 2]), 'G') + countNote(fg1AusFaecher, new Set([1, 2, 3]), 'X')
  if (fg1_1NS === 1 && fg1Aus === 0) return mitNP

  let fg1Ausgleich = fg1_1NS === 1

  // LoescheMinderleistung: ein X-Defizit in FG2 entfernen (note=6 vor note=5)
  let fg2Rest = [...fg2]
  for (const note of [6, 5]) {
    const idx = fg2Rest.findIndex(f => f.fgNiveau === 'X' && f.fgNote === note)
    if (idx !== -1) { fg2Rest = [...fg2Rest.slice(0, idx), ...fg2Rest.slice(idx + 1)]; break }
  }

  // FG2-Defizite nach Entfernung
  const fg2_1NS = countNote(fg2Rest, new Set([5, 6]), 'E') + countNote(fg2Rest, new Set([4, 5, 6]), 'G') + countNote(fg2Rest, new Set([5, 6]), 'X')
  const fg2_2NS = countNote(fg2Rest, new Set([6]), 'E') + countNote(fg2Rest, new Set([5, 6]), 'G') + countNote(fg2Rest, new Set([6]), 'X')
  const fg2_X3 = countNote(fg2Rest, new Set([1, 2, 3]), 'X')
  const fehlX3 = Math.max(0, 2 - fg2_X3)

  if (fg2_1NS > 1 || fg2_2NS > 0) return mitNP
  if (fg2_1NS + fehlX3 > 1) return mitNP

  // FG2-Ausgleiche: alle Note≤2 + überzählige X-Note=3 über den 2 notwendigen
  const fg2AusFaecher = ohneNPFach(fg2Rest)
  const fg2Aus = countNote(fg2AusFaecher, new Set([1, 2]), '') + Math.max(0, countNote(fg2AusFaecher, new Set([3]), 'X') - 2)

  let fg2Ausgleich = false

  if (fehlX3 > 0) {
    // "1x3-Defizit": ausgleichbar durch X≤2, FLD-NW (E≤3, G≤2), oder freien FG1-Surplus
    const xLe2 = countNote(fg2Rest, new Set([1, 2]), 'X')
    const fldNWAus = countNote(fg2Rest, new Set([1, 2, 3]), 'E') + countNote(fg2Rest, new Set([1, 2]), 'G')
    const fg1Frei = fg1Aus > 0 && !fg1Ausgleich
    if (xLe2 === 0 && fldNWAus === 0 && !fg1Frei) return mitNP
    if (xLe2 > 0 || fldNWAus > 0) fg2Ausgleich = true
    else fg1Ausgleich = true
  }

  if (fg2_1NS > 0) {
    if (fg2Aus > 0) fg2Ausgleich = true
    else if (fg1Aus > 0 && !fg1Ausgleich) fg1Ausgleich = true
    else return mitNP
  }

  // XOR: genau eine Gruppe darf ausgleichen (oder keine Defizite)
  if (fg1Ausgleich && fg2Ausgleich) return mitNP
  const passes = (fg1_1NS === 0 && fg2_1NS === 0 && fehlX3 === 0) || fg1Ausgleich || fg2Ausgleich
  return passes ? { passes, checkNP: false } : mitNP
}

// ─── IsMSAQ ────────────────────────────────────────────────────────────────

function isMSAQ(f: MSAFaecher): { passes: boolean; checkAusgleich: boolean; checkNP: boolean } {
  const { fg1, fg2 } = f

  const eAnz = fg1.filter(f => f.fgNiveau === 'E').length + fg2.filter(f => f.fgNiveau === 'E').length

  // MSAQ 1NS-Schwellen: E≥4, G≥3, X≥4
  const def1 = (fg: FGFach[]) =>
    countNote(fg, new Set([4, 5, 6]), 'E') + countNote(fg, new Set([3, 4, 5, 6]), 'G') + countNote(fg, new Set([4, 5, 6]), 'X')
  // MSAQ 2NS-Schwellen: E≥5, G≥4, X≥5
  const def2 = (fg: FGFach[]) =>
    countNote(fg, new Set([5, 6]), 'E') + countNote(fg, new Set([4, 5, 6]), 'G') + countNote(fg, new Set([5, 6]), 'X')

  const fg1_1NS = def1(fg1), fg2_1NS = def1(fg2)
  const fg1_2NS = def2(fg1), fg2_2NS = def2(fg2)

  // Direkter Pass: ≥3 E-Kurse, keine Defizite
  if (eAnz >= 3 && fg1_1NS === 0 && fg2_1NS === 0)
    return { passes: true, checkAusgleich: false, checkNP: false }

  // Sofortiger Ausschluss
  if (fg1_1NS >= 2 || fg1_2NS >= 1 || fg2_2NS >= 2) {
    const wpu4 = fg1.some(x => x.kuerzel === 'WPU' && x.fgNote === 4)
    return { passes: false, checkAusgleich: false, checkNP: fg2_2NS === 2 || wpu4 }
  }

  return { passes: false, checkAusgleich: eAnz >= 3, checkNP: false }
}

// ─── CheckMSAQAusgleich ────────────────────────────────────────────────────

function checkMSAQAusgleich(f: MSAFaecher, npFach?: FGFach): Pruefung {
  const { fg1, fg2 } = f
  const ohneNP: Pruefung = { passes: false, checkNP: false }
  const mitNP: Pruefung = { passes: false, checkNP: true }
  const ohneNPFach = (fg: FGFach[]) => fg.filter(x => x !== npFach)

  // 3NS: E≥6, G≥5, X≥6 → kein Ausgleich
  const def3 = (fg: FGFach[]) =>
    countNote(fg, new Set([6]), 'E') + countNote(fg, new Set([5, 6]), 'G') + countNote(fg, new Set([6]), 'X')
  if (def3(fg1) + def3(fg2) > 0) return ohneNP

  // FG1-Analyse (MSAQ: 1NS = E≥4, G≥3, X≥4)
  const fg1_1NS = countNote(fg1, new Set([4, 5, 6]), 'E') + countNote(fg1, new Set([3, 4, 5, 6]), 'G') + countNote(fg1, new Set([4, 5, 6]), 'X')
  const fg1_2NS = countNote(fg1, new Set([5, 6]), 'E') + countNote(fg1, new Set([4, 5, 6]), 'G') + countNote(fg1, new Set([5, 6]), 'X')
  if (fg1_1NS > 1 || fg1_2NS > 0) return mitNP

  // FG1-Ausgleiche: E≤2, G≤1, X≤2
  const fg1AusFaecher = ohneNPFach(fg1)
  let fg1Aus = countNote(fg1AusFaecher, new Set([1, 2]), 'E') + countNote(fg1AusFaecher, new Set([1]), 'G') + countNote(fg1AusFaecher, new Set([1, 2]), 'X')
  // Ohne Ausgleich lohnt die Suche nur, wenn das WP-Fach durch die Nachprüfung 3 erreicht
  if (fg1_1NS === 1 && fg1Aus === 0) {
    return { passes: false, checkNP: fg1.some(x => x.kuerzel === 'WPU' && x.fgNote === 4) }
  }

  let fg1Ausgleich = false
  if (fg1_1NS === 1) { fg1Ausgleich = true; fg1Aus-- }

  // FG2-Analyse (MSAQ: 1NS = E≥4, G≥3, X≥4)
  const fg2_1NS = countNote(fg2, new Set([4, 5, 6]), 'E') + countNote(fg2, new Set([3, 4, 5, 6]), 'G') + countNote(fg2, new Set([4, 5, 6]), 'X')
  if (fg2_1NS > 3) return mitNP

  // FG2-Ausgleiche: E≤2, G≤1, X≤2
  const fg2AusFaecher = ohneNPFach(fg2)
  const fg2Aus = countNote(fg2AusFaecher, new Set([1, 2]), 'E') + countNote(fg2AusFaecher, new Set([1]), 'G') + countNote(fg2AusFaecher, new Set([1, 2]), 'X')

  let fg2Ausgleich = false
  if (fg2_1NS > 0) {
    const totalAus = fg2Aus + fg1Aus
    if (totalAus < fg2_1NS) return mitNP
    fg2Ausgleich = true
  }

  // OR-Regel: FG1 und FG2 dürfen unabhängig voneinander ausgleichen
  const passes = (fg1_1NS === 0 && fg2_1NS === 0) || fg1Ausgleich || fg2Ausgleich
  return { passes, checkNP: false }
}

// ─── Stufenprüfung mit Ausgleich ───────────────────────────────────────────

interface Stufenpruefung extends Pruefung {
  direkt: boolean
  checkAusgleich: boolean
}

function pruefeMSA(f: MSAFaecher, npFach?: FGFach): Stufenpruefung {
  const { passes, checkAusgleich } = isMSA(f)
  if (passes || !checkAusgleich) return { passes, direkt: passes, checkAusgleich, checkNP: false }
  return { ...checkMSAAusgleich(f, npFach), direkt: false, checkAusgleich }
}

function pruefeMSAQ(f: MSAFaecher, npFach?: FGFach): Stufenpruefung {
  const { passes, checkAusgleich, checkNP } = isMSAQ(f)
  if (passes || !checkAusgleich) return { passes, direkt: passes, checkAusgleich, checkNP }
  return { ...checkMSAQAusgleich(f, npFach), direkt: false, checkAusgleich }
}

// ─── Nachprüfungen (§ 44 Abs. 2, 3 APO-SI; PM2: TesteNachPruefung) ─────────

const ZP10_FAECHER = new Set(['D', 'E', 'M'])

// Prüft eine Stufe erneut, nachdem die Note eines Fachs um eine Stufe verbessert wurde
function mitNachpruefung<T extends Gruppen>(
  f: T,
  fach: FGFach,
  bestanden: (verbessert: T, npFach: FGFach) => boolean,
): boolean {
  const npFach = { ...fach, fgNote: fach.fgNote - 1 }
  const ersetze = (fg: FGFach[]) => fg.map(x => x === fach ? npFach : x)
  return bestanden({ ...f, fg1: ersetze(f.fg1), fg2: ersetze(f.fg2) }, npFach)
}

function sucheNachpruefungen<T extends Gruppen>(
  f: T,
  kandidaten: FGFach[],
  bestanden: (verbessert: T, npFach: FGFach) => boolean,
): string[] {
  return [...new Set(kandidaten.filter(k => mitNachpruefung(f, k, bestanden)).map(k => k.kuerzel))]
}

// ESA/EESA: jedes Fach mit der Fachgruppen-Note 5
function npEESA(f: EESAFaecher, ausgenommen: Set<string> = new Set()): string[] {
  const kandidaten = f.alle.filter(x => x.fgNote === 5 && !ausgenommen.has(x.kuerzel))
  return sucheNachpruefungen(f, kandidaten, g => isEESA(g.fg1, g.fg2).passes)
}

function npMSA(f: MSAFaecher): string[] {
  const bestanden = (g: MSAFaecher, npFach: FGFach) => pruefeMSA(g, npFach).passes

  // Fehlt eine "3" in den anderen Fächern, kommen nur diese in Frage
  if (countNote(f.fg2, new Set([1, 2, 3]), 'X') < 2) {
    return sucheNachpruefungen(f, f.fg2.filter(x => x.fgNiveau === 'X' && x.fgNote === 4), bestanden)
  }

  // Ein als G-Kurs 4 gewerteter FLD-NW-Kurs wird wieder als E-Kurs 5 geprüft
  const fg2 = f.fg2.map((x): FGFach =>
    x.kuerzel === f.fldNW && x.eKursErsetzt && x.fgNote === 4 ? { ...x, fgNote: 5, fgNiveau: 'E' } : x)
  const kandidaten = [
    ...f.fg1.filter(x => x.kuerzel === 'WPU' && x.fgNote === 5),
    ...fg2.filter(x => x.fgNote === 5),
    ...fg2.filter(x => x.fgNiveau === 'G' && x.fgNote === 4),
  ]
  return sucheNachpruefungen({ ...f, fg2 }, kandidaten, bestanden)
}

// MSA-Q: jedes Fach mit Defizit außer D, E, M; wie PM2 erst E-, dann G-Kurse, dann die übrigen
function npMSAQ(f: MSAFaecher): string[] {
  const alle = [...f.fg1, ...f.fg2]
  const kandidaten = (['E', 'G', 'X'] as const).flatMap(niveau =>
    alle.filter(x => x.fgNiveau === niveau && msaqDef1(x) && !ZP10_FAECHER.has(x.kuerzel)))
  return sucheNachpruefungen(f, kandidaten, (g, npFach) => pruefeMSAQ(g, npFach).passes)
}

// Wie SchILD 3 gelten die Nachprüfungsfächer der nächsthöheren Stufe; die Lernbereichsnote ist kein Fach
function naechsteNachpruefung(
  abschluss: AbschlussTyp,
  jahrgang: string | null,
  stufen: Nachpruefungen,
): { abschluss: Nachpruefungsstufe; faecher: string[] } | null {
  const naechste: Record<AbschlussTyp, Nachpruefungsstufe | null> = {
    OA: jahrgang === '10' ? 'EESA' : 'ESA',
    ESA: 'EESA',
    EESA: 'MSA',
    MSA: 'MSA_Q',
    MSA_Q: null,
  }
  const ziel = naechste[abschluss]
  if (!ziel) return null
  const faecher = (stufen[ziel] ?? []).filter(kz => kz !== 'LBNW')
  return faecher.length > 0 ? { abschluss: ziel, faecher } : null
}

// ─── Protokoll-Hilfsfunktionen ─────────────────────────────────────────────

function fachLabel(f: FGFach): string {
  return f.fgNiveau === 'X' ? `${f.kuerzel}(${f.fgNote})` : `${f.kuerzel}(${f.fgNiveau},${f.fgNote})`
}

function fgStr(fg: FGFach[]): string {
  return fg.length > 0 ? fg.map(fachLabel).join(', ') : '–'
}

function ignoriertStr(faecher: EingabeFach[], extraIgno: Set<string> = new Set()): string {
  const ign = faecher
    .filter(f => {
      const kz = normKuerzel(f.kuerzel)
      return APO20_IGNO.has(kz) || extraIgno.has(kz) || isZusatzFS(f)
    })
    .map(f => normKuerzel(f.kuerzel))
  return ign.length > 0 ? ign.join(', ') : ''
}

function defStr(fg: FGFach[], schwelle1NS: (f: FGFach) => boolean): string {
  const defs = fg.filter(schwelle1NS)
  return defs.map(fachLabel).join(', ')
}

const esaDef = (f: FGFach) =>
  f.fgNote >= 5

const msaDef1 = (f: FGFach) =>
  (f.fgNiveau === 'E' && f.fgNote >= 5) || (f.fgNiveau === 'G' && f.fgNote >= 4) || (f.fgNiveau === 'X' && f.fgNote >= 5)

const msaqDef1 = (f: FGFach) =>
  (f.fgNiveau === 'E' && f.fgNote >= 4) || (f.fgNiveau === 'G' && f.fgNote >= 3) || (f.fgNiveau === 'X' && f.fgNote >= 4)

// ─── Vorprüfung (PM2: AddDokuPreCheck) ─────────────────────────────────────

const hatKurs = (f: EingabeFach) => f.kursart === 'E' || f.kursart === 'G'

interface Vorpruefung {
  faecher: EingabeFach[]      // ggf. ohne EK/GE/WP (bei GL-Note)
  hinweise: PrognoseHinweis[]
  abbruchAlle: string | null  // PM2 bricht jede Prüfung ab (außer ESA nach Jg. 10)
  abbruchMSA: string | null   // PM2 bricht MSA/MSA-Q ab
}

function vorpruefung(jahrgang: string | null, halbjahr: 1 | 2 | null, eingabe: EingabeFach[]): Vorpruefung {
  const hinweise: PrognoseHinweis[] = []
  const hat = (kz: string) => eingabe.some(f => normKuerzel(f.kuerzel) === kz)
  let faecher = eingabe
  let abbruchAlle: string | null = null
  let abbruchMSA: string | null = null

  // PM2 meldet einen Fehler; wie in SetFaecherGruppen zählen EK/GE/WP neben GL nicht mit
  const glEinzel = ['EK', 'GE', 'WP'].filter(hat)
  if (hat('GL') && glEinzel.length > 0) {
    faecher = eingabe.filter(f => !glEinzel.includes(normKuerzel(f.kuerzel)))
    hinweise.push({
      schwere: 'warnung',
      regelId: 'VOR-GL-EINZELNOTEN',
      text: `GL-Note vorhanden: Einzelnoten in ${glEinzel.join(', ')} sind nicht zulässig und werden ignoriert.`,
    })
  }

  const nwKurse = ['CH', 'PH', 'BI'].filter(kz => eingabe.some(f => normKuerzel(f.kuerzel) === kz && hatKurs(f)))
  if (nwKurse.length > 1) {
    abbruchAlle = `FLD nur in einem der Fächer CH, PH oder BI zulässig (vorhanden: ${nwKurse.join(', ')})`
    hinweise.push({ schwere: 'kritisch', regelId: 'VOR-FLD-NW-MEHRFACH', text: `${abbruchAlle}.` })
  }

  // Ab Jg. 9/2. Hj. FLD in D, E, M und einem NW-Fach, davor nur in E und M.
  // Jg. 9 ohne Halbjahresangabe: PM2 prüft dann keine FLD.
  const abHj2Jg9 = jahrgang === '10' || (jahrgang === '9' && halbjahr === 2)
  const vorHj2Jg9 = jahrgang === '8' || (jahrgang === '9' && halbjahr === 1)
  const pflichtFLD = abHj2Jg9 ? ['D', 'E', 'M'] : vorHj2Jg9 ? ['E', 'M'] : []
  const ohneFLD = pflichtFLD.filter(kz => !eingabe.some(f => normKuerzel(f.kuerzel) === kz && hatKurs(f)))
  if (ohneFLD.length > 0) {
    abbruchMSA = `FLD (E-/G-Kurs) fehlt in ${ohneFLD.join(', ')}`
    hinweise.push({ schwere: 'kritisch', regelId: 'VOR-FLD-DEM', text: `${abbruchMSA} → MSA/MSA-Q nicht prüfbar.` })
  }
  if (abHj2Jg9 && nwKurse.length === 0) {
    const text = 'FLD (E-/G-Kurs) fehlt in CH, PH und BI'
    abbruchMSA = abbruchMSA ? `${abbruchMSA}; ${text}` : text
    hinweise.push({ schwere: 'kritisch', regelId: 'VOR-FLD-NW', text: `${text} → MSA/MSA-Q nicht prüfbar.` })
  }

  return { faecher, hinweise, abbruchAlle, abbruchMSA }
}

// ─── Hauptlogik ────────────────────────────────────────────────────────────

function berechneApoSI20(
  jahrgang: string | null,
  halbjahr: 1 | 2 | null,
  eingabe: EingabeFach[],
): { abschluss: AbschlussTyp; protokoll: string[]; hinweise: PrognoseHinweis[]; nachpruefungen: Nachpruefungen } {
  const log: string[] = []
  const L = (s: string) => log.push(s)
  const nachpruefungen: Nachpruefungen = {}
  // Nach jeder nicht bestandenen Stufe
  const merkeNP = (stufe: Nachpruefungsstufe, kuerzel: string[]) => {
    nachpruefungen[stufe] = kuerzel
    L(kuerzel.length > 0
      ? `  Nachprüfungsmöglichkeit in ${kuerzel.join(', ')} (§ 44 Abs. 2, 3 APO-SI)`
      : '  Keine Nachprüfungsmöglichkeit (§ 44 Abs. 2, 3 APO-SI)')
  }

  const { faecher, hinweise, abbruchAlle, abbruchMSA } = vorpruefung(jahrgang, halbjahr, eingabe)
  if (hinweise.length > 0) {
    L('Vorprüfung')
    L('──────────')
    for (const h of hinweise) L(`  ⚠ ${h.text}`)
    L('')
  }

  let esaErreicht = false
  let prognose: AbschlussTyp = 'OA'

  // ── ESA ────────────────────────────────────────────────────────────────
  L('Prüfe ESA')
  L('─────────')
  if (jahrgang === '10') {
    esaErreicht = true
    prognose = 'ESA'
    L('  Jg. 10 → automatisch (§40 Abs. 3)')
    L('  ✓ ESA')
  } else if (abbruchAlle) {
    L(`  ✗ Abbruch: ${abbruchAlle}`)
  } else {
    const igno = ignoriertStr(faecher, new Set(['LBNW']))
    if (igno) L(`  Ignoriere: ${igno}`)
    const esaFG = buildFG_ESA(faecher)
    if (esaFG === null) {
      L('  FG1 oder FG2 leer → nicht prüfbar')
    } else {
      L(`  FG1: ${fgStr(esaFG.fg1)}`)
      L(`  FG2: ${fgStr(esaFG.fg2)}`)
      const d1 = defStr(esaFG.fg1, esaDef)
      const d2 = defStr(esaFG.fg2, esaDef)
      if (d1) L(`  Defizite FG1: ${d1}`)
      if (d2) L(`  Defizite FG2: ${d2}`)
      const { passes, checkNP } = isEESA(esaFG.fg1, esaFG.fg2)
      if (passes) {
        esaErreicht = true
        prognose = 'ESA'
        L('  ✓ ESA')
      } else {
        L('  ✗ ESA nicht erreicht')
        merkeNP('ESA', checkNP ? npEESA(esaFG) : [])
      }
    }
  }

  // ── EESA ───────────────────────────────────────────────────────────────
  L('')
  L('Prüfe EESA')
  L('──────────')
  const ignoEESA = ignoriertStr(faecher, new Set(['BI', 'CH', 'PH']))
  if (ignoEESA && !abbruchAlle) L(`  Ignoriere: ${ignoEESA}`)
  const eesaFG = abbruchAlle ? null : buildFG_EESA(faecher)
  if (abbruchAlle) {
    L(`  ✗ Abbruch: ${abbruchAlle}`)
  } else if (eesaFG === null) {
    L('  Kein LBNW → nicht prüfbar')
  } else {
    L(`  FG1: ${fgStr(eesaFG.fg1)}`)
    L(`  FG2: ${fgStr(eesaFG.fg2)}`)
    const d1 = defStr(eesaFG.fg1, esaDef)
    const d2 = defStr(eesaFG.fg2, esaDef)
    if (d1) L(`  Defizite FG1: ${d1}`)
    if (d2) L(`  Defizite FG2: ${d2}`)
    const { passes, checkNP } = isEESA(eesaFG.fg1, eesaFG.fg2)
    if (passes) {
      prognose = 'EESA'
      L('  ✓ EESA')
    } else {
      L('  ✗ EESA nicht erreicht')
      // D, E, M sind Fächer der zentralen Prüfung
      merkeNP('EESA', checkNP ? npEESA(eesaFG, ZP10_FAECHER) : [])
    }
  }

  // ── MSA / MSAQ ─────────────────────────────────────────────────────────
  if (prognose !== 'OA') {
    L('')
    L('Prüfe MSA')
    L('─────────')
    const abbruch = abbruchAlle ?? abbruchMSA
    const msaF = abbruch ? null : buildFG_MSA(faecher, false)
    if (abbruch) {
      L(`  ✗ Abbruch: ${abbruch}`)
    } else if (msaF === null) {
      L('  FG1 oder FG2 leer → nicht prüfbar')
    } else {
      const fldFach = faecher.find(f => normKuerzel(f.kuerzel) === msaF.fldNW)
      L(msaF.fldNW ? `  FLD-NW: ${msaF.fldNW} (${fldFach?.kursart ?? '?'}-Kurs)` : '  FLD-NW: keine')
      L(`  FG1: ${fgStr(msaF.fg1)}`)
      L(`  FG2: ${fgStr(msaF.fg2)}`)
      const d1 = defStr(msaF.fg1, msaDef1)
      const d2 = defStr(msaF.fg2, msaDef1)
      if (d1) L(`  Defizite FG1: ${d1}`)
      if (d2) L(`  Defizite FG2: ${d2}`)

      const msa = pruefeMSA(msaF)
      if (msa.passes) {
        prognose = 'MSA'
        L(msa.direkt ? '  ✓ MSA (direkter Pass)' : '  ✓ MSA (mit Ausgleich)')
      } else {
        L(msa.checkAusgleich ? '  ✗ MSA: Ausgleich nicht möglich' : '  ✗ MSA: Defizite zu hoch')
        merkeNP('MSA', msa.checkNP ? npMSA(msaF) : [])
      }

      if (prognose === 'MSA') {
        L('')
        L('Prüfe MSA-Q')
        L('───────────')
        const msaqF = buildFG_MSA(faecher, true)
        if (msaqF !== null) {
          L(`  FG1: ${fgStr(msaqF.fg1)}`)
          L(`  FG2: ${fgStr(msaqF.fg2)}`)
          const qd1 = defStr(msaqF.fg1, msaqDef1)
          const qd2 = defStr(msaqF.fg2, msaqDef1)
          if (qd1) L(`  Defizite FG1: ${qd1}`)
          if (qd2) L(`  Defizite FG2: ${qd2}`)

          const eAnzQ = msaqF.fg1.filter(f => f.fgNiveau === 'E').length + msaqF.fg2.filter(f => f.fgNiveau === 'E').length
          const msaq = pruefeMSAQ(msaqF)
          if (msaq.passes) {
            prognose = 'MSA_Q'
            L(msaq.direkt ? '  ✓ MSA-Q (direkter Pass)' : '  ✓ MSA-Q (mit Ausgleich)')
          } else {
            if (msaq.checkAusgleich) {
              L('  ✗ MSA-Q: Ausgleich nicht möglich')
            } else if (eAnzQ < 3) {
              L(`  ✗ MSA-Q: Zu wenig E-Kurs-Fächer (${eAnzQ} von 3 benötigt)`)
            } else {
              L('  ✗ MSA-Q: Defizite zu hoch')
            }
            merkeNP('MSA_Q', msaq.checkNP ? npMSAQ(msaqF) : [])
          }
        }
      }
    }
  }

  // ── ESA nicht erreicht → OA ────────────────────────────────────────────
  if (!esaErreicht) {
    prognose = 'OA'
    L('')
    L('  ⚠ ESA nicht erreicht → Ohne Abschluss')
  }

  L('')
  L(`══ Ergebnis: ${prognose} ══`)

  return { abschluss: prognose, protokoll: log, hinweise, nachpruefungen }
}

// ─── Regelwerk-Export ──────────────────────────────────────────────────────

export const apoSI20Regelwerk: Regelwerk = (input): RegelwerkErgebnis => {
  const { abschluss, protokoll, hinweise, nachpruefungen } = berechneApoSI20(input.jahrgang, input.halbjahr ?? null, input.faecher)
  return {
    empfehlung: abschluss,
    alternativen: [],
    hinweise,
    vollstaendig: hinweise.length === 0,
    protokoll,
    nachpruefungen,
    nachpruefung: naechsteNachpruefung(abschluss, input.jahrgang, nachpruefungen),
  }
}
