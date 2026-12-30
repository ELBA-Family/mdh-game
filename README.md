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

Otevřená hra si novou verzi pozná sama (při spuštění, po návratu do ní a každých 10 minut) a nabídne tlačítko **Obnovit**.

Zpět ke starší verzi se vrátíš tak, že u jejího releasu zapneš **Set as the latest release**.

Nasazení dělá `.github/workflows/pages.yml`. V nastavení repozitáře musí být v části Pages jako zdroj zvolené **GitHub Actions**.

## Pravidla

- Vozidlo vyjede ve směru šipky, jen když mu nic nestojí v cestě.
- Lidé nastupují po řadě a jen do vozidla své barvy. Nikdo nepředbíhá.
- Vozidlo odjede, až když je plné. Do té doby zabírá stání.
- Když jsou všechna stání obsazená a první v řadě nemá kam nastoupit, hráč prohrává.
- Kužel zavazí, dokud z parkoviště nevyjede tolik vozidel, kolik je na něm napsáno. Pevný kužel by v těchto pravidlech nedával smysl: vozidlo, které na něj míří, by nikdy nevyjelo.
- Vozidlo s otazníkem ukáže barvu, až bude mít volnou cestu.
- Zamčené vozidlo vyjede, až hráč pošle vozidlo se stejným štítkem a klíčem.
- Stání v opravě se otevře, až z parkoviště vyjede tolik vozidel, kolik je na něm napsáno.

## Vlny levelů

| Levely | Novinka |
| --- | --- |
| 1 až 30 | základní hra |
| 31 až 50 | kužely a otazníky |
| 51 až 60 | pátá barva (fialová) |
| 61 až 70 | zámky a klíče |
| 71 až 80 | šestá barva (růžová) |
| 81 až 90 | stání v opravě |
| 91 až 100 | všechno dohromady |

Od levelu 51 má každá vlna deset levelů: první představí novinku, pátý a devátý jsou na oddech, desátý je nejtěžší. Obtížnost se měří tím, jak často vyhraje simulovaný hráč, který myslí dva až tři tahy dopředu. Cíl klesá z 85 % v levelu 51 na 2 % v levelu 100.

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

## Přihlášení a žebříček

Přihlášení přes Google je dobrovolné a běží na službě Firebase (bezplatný tarif Spark). Přihlášenému hráči se postup ukládá k účtu a jeho přezdívka, součet hvězdiček a počet vyhraných levelů jsou v žebříčku. Bez přihlášení hra nic neposílá a knihovny Firebase nestahuje.

- Testovací a produkční verze mají žebříček i uložený postup zvlášť (`env/test` a `env/prod` v databázi). Účet Google je společný.
- Postupy ze dvou zařízení se spojí: u každého levelu platí lepší výsledek.
- K účtu se ukládá i aktuální level a rozehraná hra (`games` v databázi). Na dalším zařízení se pokračuje v té novější.
- Hvězdičky počítá prohlížeč, takže zdatný hráč si je může připsat. Pravidla databáze hlídají jen to, že každý zapisuje pouze sám za sebe a ve správném tvaru.
- Dokud je ve `firebase-config.js` hodnota `null`, přihlášení ani žebříček se neukazují.

Nastavení projektu ve [Firebase konzoli](https://console.firebase.google.com/):

1. Vytvoř projekt (Google Analytics nejsou potřeba) a zůstaň na tarifu Spark.
2. V nastavení projektu přidej webovou aplikaci a její `firebaseConfig` přepiš do `firebase-config.js`.
3. V **Authentication** zapni na kartě **Sign-in method** poskytovatele **Google** a na kartě **Settings** přidej mezi **Authorized domains** doménu `elba-family.github.io`.
4. Ve **Firestore** vytvoř databázi v produkčním režimu a na kartu **Rules** vlož obsah `firebase/firestore.rules`. Po každé změně toho souboru je potřeba vložit pravidla znovu.

## Soubory

| Soubor | Obsah |
| --- | --- |
| `engine.js` | pravidla hry bez grafiky, druhy vozidel a jejich kapacity |
| `levels.js` | 100 levelů, vytváří je `tools/generate.js` |
| `draw.js` | kreslení města, vozidel a lidí |
| `game.js` | průběh hry, animace, zvuk a ovládání |
| `account.js` | přihlášení, žebříček a postup uložený k účtu |
| `firebase-config.js` | nastavení projektu ve Firebase |
| `firebase/` | pravidla databáze a jejich test |
| `tools/generate.js` | generátor levelů, přepíše `levels.js` a `tools/solutions.json`; `node tools/generate.js 51 100` přepočítá jen zadané levely |
| `tools/build-site.sh` | složí web s produkční a testovací verzí |
| `tools/test.js` | projde v prohlížeči všechny levely podle uložených řešení |

## Test

Potřebuje Node.js.

```sh
npm install
npx playwright install chromium
npm test
```

Části testu jdou pustit zvlášť i souběžně: `node tools/test.js /tmp/snimky ui`, stejně tak `aids`, `levels:1/2` a `levels:2/2` (dílů může být i víc).

Přihlášení, žebříček a pravidla databáze se testují zvlášť proti emulátoru Firebase. Potřebuje Javu 25 a do skutečného projektu nic neposílá:

```sh
cd firebase
npm install
npx playwright install chromium
npm test
```

Samotné okno Google emulátor nahrazuje, to je potřeba vyzkoušet na testovací adrese.
