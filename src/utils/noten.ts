// Noten als SVWS-Kürzel (ASD-Katalog "Note"): 1+ bis 5- und 6; die 6 hat keine Tendenz.
// Die Tendenz wird angezeigt und gespeichert, die Prognose rechnet ohne sie (ADR 0020).

export type Tendenz = '+' | '-'
export type Note = `${1 | 2 | 3 | 4 | 5}${'' | Tendenz}` | '6'

export const GANZE_NOTEN = [1, 2, 3, 4, 5, 6] as const

export const NOTEN: Note[] = [
  ...([1, 2, 3, 4, 5] as const).flatMap((n): Note[] => [`${n}+`, `${n}`, `${n}-`]),
  '6',
]

// null bei leeren Werten und Pseudonoten (z.B. 'AT', 'NT', 'E1')
export function parseNote(text: string | null | undefined): Note | null {
  const treffer = /^([1-6])([+-]?)/.exec(text?.trim() ?? '')
  if (!treffer) return null
  const [, ziffer, tendenz] = treffer
  return (ziffer === '6' ? '6' : ziffer + tendenz) as Note
}

// Notenwert ohne Tendenz, wie ihn die Prognose verwendet
export function notenWert(note: Note): number {
  return Number(note[0])
}

export function mitTendenz(note: Note, tendenz: Tendenz): Note {
  return parseNote(note[0] + tendenz)!
}
