import { describe, it, expect, vi, beforeEach } from 'vitest'
import { patchLeistungsdaten, patchLernabschnittsdaten } from './svwsService'

const patch = vi.fn()
vi.mock('./apiClient', () => ({ getApiClient: () => ({ patch }) }))

// Gesendet wird JSON: Was dort fehlt, lässt der Server unverändert
const gesendet = () => JSON.stringify(patch.mock.calls[0][1])

describe('Noten löschen', () => {
  beforeEach(() => patch.mockReset())

  it('sendet eine gelöschte Note als null und kein anderes Feld', async () => {
    await patchLeistungsdaten(11, { noteQuartal: null })
    expect(patch.mock.calls[0][0]).toBe('/schueler/leistungsdaten/11')
    expect(gesendet()).toBe('{"noteQuartal":null}')
  })

  it('sendet eine gelöschte LBNW-Note als null', async () => {
    await patchLernabschnittsdaten(1, { istAbschlussPrognose: true, noteLernbereichNW: null })
    expect(gesendet()).toBe('{"istAbschlussPrognose":true,"noteLernbereichNW":null}')
  })
})
