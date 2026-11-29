import { describe, it, expect } from 'vitest'
import { readdirSync, readFileSync } from 'fs'
import { join, resolve } from 'path'
import { berechnePrognose } from './index'
import type { EingabeFach, Nachpruefungsstufe, RegelwerkInput } from './types'

const TEST_JSON_DIR = resolve(__dirname, '../../test-json')

interface TestFach {
  kuerzel: string
  note: number
  kursart: 'E' | 'G' | 'Sonstige'
  bezeichnung?: string
  istFremdsprache?: boolean
}

interface TestCase {
  input: {
    jahrgang: string | null
    abschnitt: 1 | 2 | null
    'apo-s1': string
    faecher: TestFach[]
  }
  Prognose: {
    abschluss: string
    log: string[]
  }
}

const NP_ZEILE = /kein (ESA|EESA|MSAQ|MSA)\b.*?(?:KEINE Nachprüfungsmöglichkeit|Nachprüfungsmöglichkeit in ([A-Za-z0-9,]+))/g
const NP_STUFE: Record<string, Nachpruefungsstufe> = { ESA: 'ESA', EESA: 'EESA', MSA: 'MSA', MSAQ: 'MSA_Q' }

const files = readdirSync(TEST_JSON_DIR).filter(f => f.endsWith('.JSON') || f.endsWith('.json'))

describe('APO-SI20 gegen 78 Testfälle', () => {
  for (const file of files) {
    it(file.replace(/\.(JSON|json)$/, ''), () => {
      const raw = readFileSync(join(TEST_JSON_DIR, file), 'utf-8')
      const tc: TestCase = JSON.parse(raw)

      const faecher: EingabeFach[] = tc.input.faecher.map(f => ({
        kuerzel: f.kuerzel,
        note: f.note,
        kursart: f.kursart,
        bezeichnung: f.bezeichnung,
        istFremdsprache: f.istFremdsprache,
      }))

      const input: RegelwerkInput = {
        jahrgang: tc.input.jahrgang,
        halbjahr: tc.input.abschnitt,
        schulform: 'GESAMTSCHULE',
        faecher,
      }

      const result = berechnePrognose(input)
      expect(result.empfehlung).toBe(tc.Prognose.abschluss)

      // Referenz sind die Protokollzeilen von PM2; das Feld npFaecher passt nicht immer dazu
      const referenz = new Map(
        [...tc.Prognose.log.join('\n').matchAll(NP_ZEILE)].map(m => [NP_STUFE[m[1]], m[2]?.split(',') ?? []]),
      )
      for (const [stufe, np] of referenz) {
        expect(result.nachpruefungen[stufe] ?? [], stufe).toEqual(np)
      }
      for (const [stufe, np] of Object.entries(result.nachpruefungen)) {
        if (np.length > 0) expect([...referenz.keys()], 'nicht in PM2').toContain(stufe)
      }
    })
  }
})

// Kurzform: 'KZ:Note[:E|G][:FS]', z.B. 'D:4:E E:4:E:FS WP1:4'
function faecherAus(s: string): EingabeFach[] {
  return s.split(' ').map(t => {
    const [kuerzel, note, kursart, fs] = t.split(':')
    return {
      kuerzel,
      note: Number(note),
      kursart: kursart === 'E' || kursart === 'G' ? kursart : 'Sonstige',
      istFremdsprache: fs === 'FS' || undefined,
    }
  })
}

function prognose(jahrgang: string, faecher: string) {
  return berechnePrognose({ jahrgang, schulform: 'GESAMTSCHULE', faecher: faecherAus(faecher) }).empfehlung
}

// Erwartungen aus PrognoseUtils.pas (CheckMSAAusgleich) abgeleitet, nicht aus Delphi-Exporten
describe('MSA-Ausgleich einer fehlenden "3" in FG2', () => {
  const basis = 'D:4:E E:4:E:FS M:3:G WP1:4 LBNW:3 GL:4 RePP:4 SP:3'

  it('FLD-NW G-Kurs mit Note 3 gleicht nicht aus', () => {
    expect(prognose('10', `${basis} BI:3:G`)).toBe('EESA')
  })

  it('FLD-NW G-Kurs mit Note 2 gleicht aus', () => {
    expect(prognose('10', `${basis} BI:2:G`)).toBe('MSA')
  })

  it('FLD-NW E-Kurs mit Note 3 gleicht aus', () => {
    expect(prognose('10', 'D:4:E E:4:E:FS M:3:G WP1:4 LBNW:3 GL:4 RePP:4 SP:3 BI:3:E')).toBe('MSA')
  })
})

// Erwartungen aus PrognoseUtils.pas (AddDokuPreCheck, SetFaecherGruppen) abgeleitet
describe('Vorprüfung', () => {
  const berechne = (jahrgang: string, faecher: string) =>
    berechnePrognose({ jahrgang, schulform: 'GESAMTSCHULE', faecher: faecherAus(faecher) })

  it('ohne Befund ist das Ergebnis vollständig', () => {
    const r = berechne('10', 'D:2:E E:2:E:FS M:2:E WP1:2 LBNW:2 BI:2:G GL:2 RePP:2 SP:2')
    expect(r.vollstaendig).toBe(true)
    expect(r.hinweise).toEqual([])
  })

  it('GL-Note: EK/GE werden ignoriert, Ergebnis unvollständig', () => {
    const r = berechne('9', 'D:3:G E:3:G:FS M:3:G WP1:3 LBNW:3 BI:3:G GL:3 GE:6 EK:6 RePP:3 SP:3')
    expect(r.empfehlung).toBe('EESA')
    expect(r.vollstaendig).toBe(false)
    expect(r.hinweise.map(h => h.regelId)).toEqual(['VOR-GL-EINZELNOTEN'])
  })

  it('mehrere NW-Fächer mit Kurs: alle Prüfungen abgebrochen (Jg. 9 → OA)', () => {
    const r = berechne('9', 'D:3:G E:3:G:FS M:3:G WP1:3 LBNW:3 BI:3:G CH:3:G GL:3 RePP:3 SP:3')
    expect(r.empfehlung).toBe('OA')
    expect(r.hinweise.map(h => h.regelId)).toEqual(['VOR-FLD-NW-MEHRFACH'])
  })

  it('mehrere NW-Fächer mit Kurs: Jg. 10 behält ESA', () => {
    expect(berechne('10', 'D:2:E E:2:E:FS M:2:E WP1:2 LBNW:2 BI:2:G CH:2:G GL:2 RePP:2 SP:2').empfehlung).toBe('ESA')
  })

  it('D ohne Kurs in Jg. 10: keine MSA-Prüfung', () => {
    const r = berechne('10', 'D:2 E:2:E:FS M:2:E WP1:2 LBNW:2 BI:2:G GL:2 RePP:2 SP:2')
    expect(r.empfehlung).toBe('EESA')
    expect(r.hinweise.map(h => h.regelId)).toEqual(['VOR-FLD-DEM'])
  })

  it('D ohne Kurs in Jg. 9 ist ohne Halbjahresangabe zulässig', () => {
    const r = berechne('9', 'D:2 E:2:E:FS M:2:E WP1:2 LBNW:2 BI:2:G GL:2 RePP:2 SP:2')
    expect(r.hinweise).toEqual([])
  })

  it('Jg. 10 ohne NW-Kurs: Hinweis', () => {
    const r = berechne('10', 'D:2:E E:2:E:FS M:2:E WP1:2 LBNW:2 BI:2 GL:2 RePP:2 SP:2')
    expect(r.hinweise.map(h => h.regelId)).toEqual(['VOR-FLD-NW'])
  })
})

// Erwartungen aus PrognoseUtils.pas (AddDokuPreCheck, PrepareZusaetzlicheEFaecher) abgeleitet
describe('FLD-Pflicht nach Jahrgang und Halbjahr', () => {
  const ohneNW = 'D:2:G E:2:E:FS M:2:E WP1:2 LBNW:2 BI:2 CH:2 GL:2 RePP:2 SP:2'
  const berechne = (jahrgang: string, halbjahr: 1 | 2 | null, faecher: string) =>
    berechnePrognose({ jahrgang, halbjahr, schulform: 'GESAMTSCHULE', faecher: faecherAus(faecher) })

  it('Jg. 8: MSA ohne NW-Kurs prüfbar', () => {
    const r = berechne('8', 1, ohneNW)
    expect(r.empfehlung).toBe('MSA')
    expect(r.hinweise).toEqual([])
  })

  it('Jg. 9, 1. Halbjahr: MSA ohne NW-Kurs prüfbar, D ohne Kurs zulässig', () => {
    const r = berechne('9', 1, ohneNW.replace('D:2:G', 'D:2'))
    expect(r.empfehlung).toBe('MSA')
    expect(r.hinweise).toEqual([])
  })

  it('Jg. 9, 2. Halbjahr: ohne NW-Kurs kein MSA', () => {
    const r = berechne('9', 2, ohneNW)
    expect(r.empfehlung).toBe('EESA')
    expect(r.hinweise.map(h => h.regelId)).toEqual(['VOR-FLD-NW'])
  })

  it('Jg. 9, 2. Halbjahr: D ohne Kurs → kein MSA', () => {
    const r = berechne('9', 2, `${ohneNW.replace('D:2:G', 'D:2')} PH:2:G`)
    expect(r.empfehlung).toBe('EESA')
    expect(r.hinweise.map(h => h.regelId)).toEqual(['VOR-FLD-DEM'])
  })

  it('Jg. 8: E/M ohne Kurs → kein MSA', () => {
    const r = berechne('8', 2, ohneNW.replace('M:2:E', 'M:2'))
    expect(r.empfehlung).toBe('EESA')
    expect(r.hinweise.map(h => h.regelId)).toEqual(['VOR-FLD-DEM'])
  })
})

// Erwartungen aus PrognoseUtils.pas (CheckEESA, CheckMSA, CheckMSAQ, TPM2Wrapper) abgeleitet
describe('Nachprüfungen', () => {
  const berechne = (jahrgang: string, faecher: string) =>
    berechnePrognose({ jahrgang, schulform: 'GESAMTSCHULE', faecher: faecherAus(faecher) })

  // PM2 sucht hier nicht (2x2NS); die dort wirkungslose FLD-NW-Regel würde sonst BI liefern
  it('MSA: bei 2x2NS in FG2 keine Suche, auch wenn ein Fach der FLD-NW-Kurs ist', () => {
    const r = berechne('10', 'D:3:E E:3:G M:3:E WP1:3 LBNW:3 BI:5:G GL:6 RePP:3 SP:3 MU:2')
    expect(r.empfehlung).toBe('EESA')
    expect(r.nachpruefungen.MSA).toEqual([])
    expect(r.nachpruefung).toBeNull()
  })

  it('es gilt die Liste der nächsthöheren Stufe', () => {
    const r = berechne('10', 'D:4:E E:3:G M:4:E WP1:4 LBNW:3 BI:5:E GL:3 RePP:3 SP:4')
    expect(r.empfehlung).toBe('EESA')
    expect(r.nachpruefung).toEqual({ abschluss: 'MSA', faecher: r.nachpruefungen.MSA })
    expect(r.nachpruefungen.MSA).toEqual(['BI'])
    expect(r.protokoll.join('\n')).toContain(`Nachprüfungsmöglichkeit in ${r.nachpruefungen.MSA!.join(', ')} `)
  })

  it('EESA: D, E und M sind ausgenommen, LBNW zählt nicht zur maßgeblichen Liste', () => {
    const r = berechne('10', 'D:3:G E:5:G M:3:G WP1:4 LBNW:3 GL:5 RePP:5 SP:3')
    expect(r.empfehlung).toBe('ESA')
    expect(r.nachpruefungen.EESA).toEqual(['GL', 'RePP'])
    expect(r.nachpruefung).toEqual({ abschluss: 'EESA', faecher: ['GL', 'RePP'] })
  })

  it('nur LBNW als Nachprüfung: keine maßgebliche Liste', () => {
    const r = berechne('10', 'D:5:G E:4:G M:3:G WP1:4 LBNW:5 GL:3 RePP:3')
    expect(r.nachpruefungen.EESA).toEqual(['LBNW'])
    expect(r.nachpruefung).toBeNull()
  })

  it('höchster Abschluss: keine Nachprüfung', () => {
    const r = berechne('10', 'D:2:E E:2:E M:2:E WP1:2 LBNW:2 BI:2:G GL:2 RePP:2 SP:2')
    expect(r.empfehlung).toBe('MSA_Q')
    expect(r.nachpruefungen).toEqual({})
    expect(r.nachpruefung).toBeNull()
  })

  it('bei Abbruch der Vorprüfung wird nichts gesucht', () => {
    const r = berechne('9', 'D:3:G E:3:G M:3:G WP1:3 LBNW:3 BI:3:G CH:3:G GL:3')
    expect(r.nachpruefungen).toEqual({})
  })
})
