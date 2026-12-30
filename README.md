# mdh-game

Hra MHD je logická hra pro webový prohlížeč. Z parkoviště posíláš barevná vozidla na zastávku tak, abys odvezl všechny lidi ve frontě.

## Spuštění

Otevři `index.html` v prohlížeči. Hra nic neinstaluje ani nesestavuje.

## Online

| Verze | Adresa | Co na ní běží |
| --- | --- | --- |
| Produkční | https://elba-family.github.io/mdh-game/ | poslední vydaný release |
| Testovací | https://elba-family.github.io/mdh-game/test/ | aktuální větev `main` |

Změna sloučená do `main` se sama nasadí na testovací adresu. Do produkce ji dostaneš vydáním: [nový release](https://github.com/ELBA-Family/mdh-game/releases/new), nový tag (například `v1.0`) nad větví `main` a **Publish release**.

Zpět ke starší verzi se vrátíš tak, že u jejího releasu zapneš **Set as the latest release**.

Nasazení dělá `.github/workflows/pages.yml`. V nastavení repozitáře musí být v části Pages jako zdroj zvolené **GitHub Actions**.

## Pravidla

- Vozidlo vyjede ve směru šipky, jen když mu nic nestojí v cestě.
- Lidé nastupují po řadě a jen do vozidla své barvy. Nikdo nepředbíhá.
- Vozidlo odjede, až když je plné. Do té doby zabírá stání.
- Když jsou všechna stání obsazená a první v řadě nemá kam nastoupit, hráč prohrává.
- Kužel zavazí, dokud z parkoviště nevyjede tolik vozidel, kolik je na něm napsáno. Pevný kužel by v těchto pravidlech nedával smysl: vozidlo, které na něj míří, by nikdy nevyjelo.
- Vozidlo s otazníkem ukáže barvu, až bude mít volnou cestu.

## Hvězdičky

| Vrácené tahy v pokusu | Hvězdičky |
| --- | --- |
| 0 | 3 |
| 1 až 2 | 2 |
| 3 a více | 1 |

S pomůckou jsou za level nejvýš 2 hvězdičky. Nový začátek levelu počítá vrácení od nuly. U každého levelu se v prohlížeči pamatuje nejlepší výsledek. Levely vyhrané před zavedením hvězdiček mají jednu.

## Pomůcky

| Pomůcka | Cena | Co udělá |
| --- | --- | --- |
| Zamíchat vozidla | 3 | rozestaví zbylá vozidla tak, aby šel level dohrát, a odkryje otazníky; když to nejde, nic nestojí |
| Stání navíc | 5 | přidá jedno stání do konce pokusu, nejvýš jednou |

K utracení je součet nejlepších výsledků všech levelů a jedna hvězdička za každou opakovanou výhru bez zlepšení. Útrata výsledky levelů nemění. Vrácení zamíchání vrátí i hvězdičky. Každý level jde vyhrát bez pomůcek.

## Soubory

| Soubor | Obsah |
| --- | --- |
| `engine.js` | pravidla hry bez grafiky, druhy vozidel a jejich kapacity |
| `levels.js` | 50 levelů (od 31 kužely, od 35 otazníky, od 39 obojí), vytváří je `tools/generate.js` |
| `draw.js` | kreslení města, vozidel a lidí |
| `game.js` | průběh hry, animace, zvuk a ovládání |
| `tools/generate.js` | generátor levelů, přepíše `levels.js` a `tools/solutions.json` |
| `tools/build-site.sh` | složí web s produkční a testovací verzí |
| `tools/test.js` | projde v prohlížeči všechny levely podle uložených řešení |

## Test

Potřebuje Node.js.

```sh
npm install
npx playwright install chromium
npm test
```

Části testu jdou pustit zvlášť i souběžně: `node tools/test.js /tmp/snimky ui`, stejně tak `aids`, `levels:1/2` a `levels:2/2`.
