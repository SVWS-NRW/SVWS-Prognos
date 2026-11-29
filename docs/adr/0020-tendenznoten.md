# ADR 0020: Tendenznoten

## Status

Accepted

## Kontext

Schulen möchten Noten mit Tendenz (`2+`, `3-`) in SVWS-Prognos eingeben. Der SVWS-Server
speichert `note` und `noteQuartal` als Kürzel des ASD-Katalogs `Note` (`1+` bis `5-` und `6`).
Bisher las Prognos davon nur die Ziffer: Die Tendenz war in der Ansicht nicht sichtbar, und
beim Ändern einer Note wurde die reine Ziffer zurückgeschrieben.

## Entscheidung

* Tendenznoten werden angezeigt, eingegeben und in SVWS gespeichert (Halbjahres- und
  Quartalsnoten)
* Für die Prognose zählt nur die Ziffer
* Im UI- und Speicherweg ist eine Note das Kürzel (`Note` in `utils/noten.ts`). Erst beim
  Übergang zur Engine wird sie mit `notenWert()` zur Zahl; `rules/` und `EingabeFach`
  bleiben unverändert
* Die LBNW-Note hat keine Tendenz, weil der Server sie als Zahl speichert
  (`noteLernbereichNW`)
* Protokoll und Prognosetext nennen die Noten ohne Tendenz, also die Werte, mit denen
  gerechnet wurde

## Begründung

* Die Engine kann die Tendenz nicht versehentlich berücksichtigen
* Eine Tendenz allein ändert den Prognosetext nicht. Gespeicherte Prognosen werden dadurch
  nicht als „neu berechnet“ gemeldet

## Alternativen

* Zahl und Tendenz als getrennte Felder → zwei Werte, die beim Bearbeiten, Vergleichen und
  Speichern zusammengehalten werden müssten
* Tendenz an die Engine weiterreichen und dort abschneiden → jede Regel müsste das beachten

## Konsequenzen

* Wird nur die Tendenz geändert, gilt die Note als geändert und wird in SVWS gespeichert
* Der Testfall-Export der Manuellen Prognose enthält Zahlen (Format von `test-json/`), also
  keine Tendenzen. Der JSON-Import versteht beides (`2` und `"2+"`)
