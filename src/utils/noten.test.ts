import { describe, it, expect } from 'vitest'
import { NOTEN, mitTendenz, notenWert, parseNote } from './noten'

describe('Noten mit Tendenz', () => {
  it('kennt 1+ bis 5- und 6', () => {
    expect(NOTEN).toHaveLength(16)
    expect(NOTEN.map(parseNote)).toEqual(NOTEN)
  })

  it('behält die Tendenz beim Einlesen', () => {
    expect(parseNote('2+')).toBe('2+')
    expect(parseNote(' 4- ')).toBe('4-')
    expect(parseNote('6-')).toBe('6')
  })

  it('verwirft leere Werte und Pseudonoten', () => {
    for (const text of ['', null, undefined, 'AT', 'NT', 'E1', '0', '7', '+']) expect(parseNote(text)).toBeNull()
  })

  it('rechnet ohne Tendenz', () => {
    expect(['3+', '3', '3-'].map(n => notenWert(parseNote(n)!))).toEqual([3, 3, 3])
  })

  it('setzt und ersetzt die Tendenz, außer bei der 6', () => {
    expect(mitTendenz('2', '+')).toBe('2+')
    expect(mitTendenz('2+', '-')).toBe('2-')
    expect(mitTendenz('6', '+')).toBe('6')
  })
})
