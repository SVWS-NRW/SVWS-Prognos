import type { AbschlussTyp, PrognoseHinweis } from '@/models/PrognoseErgebnis'

export type Schulform = 'GESAMTSCHULE' | 'SEKUNDARSCHULE' | 'PRIMUSSCHULE'

export interface EingabeFach {
  kuerzel: string
  note: number
  kursart: 'E' | 'G' | 'Sonstige'
  bezeichnung?: string
  istFremdsprache?: boolean
}

export interface RegelwerkInput {
  jahrgang: string | null
  halbjahr?: 1 | 2 | null  // null/fehlend: unbekannt
  schulform: Schulform
  faecher: EingabeFach[]
}

export type Nachpruefungsstufe = Exclude<AbschlussTyp, 'OA'>

// Je geprüfter, nicht erreichter Stufe die Fächer, in denen eine Nachprüfung sie ermöglicht (ggf. leer)
export type Nachpruefungen = Partial<Record<Nachpruefungsstufe, string[]>>

export interface RegelwerkErgebnis {
  empfehlung: AbschlussTyp
  alternativen: AbschlussTyp[]
  hinweise: PrognoseHinweis[]
  vollstaendig: boolean
  protokoll: string[]
  nachpruefungen: Nachpruefungen
  // Die maßgebliche Liste (nächsthöhere Stufe, ohne LBNW); null: keine Nachprüfung möglich
  nachpruefung: { abschluss: Nachpruefungsstufe; faecher: string[] } | null
}

export type Regelwerk = (input: RegelwerkInput) => RegelwerkErgebnis
