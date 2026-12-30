# mdh-game

Hra MHD je logická hra pro webový prohlížeč. Z parkoviště posíláš barevná vozidla na zastávku tak, abys odvezl všechny lidi ve frontě.

## Spuštění

Otevři `index.html` v prohlížeči. Hra nic neinstaluje ani nesestavuje.

## Pravidla

- Vozidlo vyjede ve směru šipky, jen když mu nic nestojí v cestě.
- Lidé nastupují po řadě a jen do vozidla své barvy. Nikdo nepředbíhá.
- Vozidlo odjede, až když je plné. Do té doby zabírá stání.
- Když jsou všechna stání obsazená a první v řadě nemá kam nastoupit, hráč prohrává.

## Soubory

| Soubor | Obsah |
| --- | --- |
| `engine.js` | pravidla hry bez grafiky, druhy vozidel a jejich kapacity |
| `levels.js` | 30 levelů, vytváří je `tools/generate.js` |
| `draw.js` | kreslení města, vozidel a lidí |
| `game.js` | průběh hry, animace, zvuk a ovládání |
| `tools/generate.js` | generátor levelů, přepíše `levels.js` a `tools/solutions.json` |
| `tools/test.js` | projde v prohlížeči všechny levely podle uložených řešení |

## Test

Potřebuje Node.js.

```sh
npm install
npx playwright install chromium
npm test
```
