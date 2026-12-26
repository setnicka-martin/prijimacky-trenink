# LEK-388 - Modul Hodiny a výběr modulu

**Souvislost:** [[lek-382-lekce]], [[lek-384-opravy-prvni-verze]]

> Aplikace má vedle přijímaček druhý modul Hodiny se 4 tématy o čtení času. Každý modul má vlastní postup, lekce a pravidla hvězd jsou společné a dosavadní postup v přijímačkách se nemění.

## Problém

Aplikace počítala s jediným seznamem témat a jediným uloženým postupem. Další okruh učiva by se do nich vešel jen tak, že by se s přijímačkami míchaly hvězdy, řada i pořadí lekcí.

## Řešení

### Moduly

`js/modules.js` popisuje oba moduly: témata, nadpis, názvy obtížností a jméno souboru s postupem. Modul se vybírá při prvním spuštění a v `Nastavení`.

### Uložení

| Klíč v úložišti | Obsah |
|---|---|
| `prijimacky-trenink-2` | postup přijímaček, stejný klíč jako dřív |
| `prijimacky-trenink-hodiny` | postup hodin |
| `prijimacky-trenink-modul` | vybraný modul |

Nově založený postup má navíc pole `module`. Postup bez něj patří přijímačkám.

### Úlohy

Všechna témata tvoří `js/tasks/clock.js`. Téma je dvojice zápisů téhož času (ručičky, digitálně, slovy, zlomkem) a úloha se ptá náhodně jedním z obou směrů.

### Možnosti s obrázky

Otázka smí mít pole `pictures`, SVG ve stejném pořadí jako `choices`. Zobrazí se v mřížce s písmeny A-D.

## Rozhodnutí

- **Vlastní klíč pro každý modul místo společného postupu ve verzi 3.** Dosavadní postup se nemusí převádět, takže ho převod nemůže poškodit, a okna s různými moduly si nic nepřepíšou. Cenou je záloha pro každý modul zvlášť.
- **Kdo už trénuje, na modul se aplikace neptá.** Bez uloženého výběru platí přijímačky, pokud existuje jejich postup, i nečitelný.
- **`Nastavení` je i na hlášení o nečitelném postupu.** Poškozený postup jednoho modulu by jinak zablokoval i druhý.
- **Soubor jiného modulu má vlastní hlášku.** Platná záloha nesmí vypadat jako poškozená. Tvar se proto kontroluje dřív než modul.
- **Chyba jiného modulu se pozná podle vlastnosti `isOtherModule`, ne podle vlastní třídy.** Starší scénáře nahrazují v `js/app.js` začátek importu ze `state.js` a nový název na jeho začátku by je rozbil.
- **Po chybě se první možnost přesune na konec.** Pořadí v opravném kole je tak vždy jiné, náhodné míchání by občas vyšlo stejně.
- **Možnosti nejsou v klíči historie.** Stejný čas a směr s jinými možnostmi je tatáž úloha.
- **Jen hodiny 1-12.** Ručičky ukazují dopoledne i odpoledne stejně.
- **Těžká obtížnost témat 1-3 nelosuje celou, půl ani čtvrt**, ty procvičily předchozí obtížnosti. Mezi možnostmi být smějí.
- **Čas zlomkem vynechává celou hodinu a 5 minut kolem ní**, protože pro ně zlomek není.
- **Velká ručička končí před čísly.** Delší je zakrývala.

Při revizi se zaměřte na `js/state.js` a na slovní tvary v `js/tasks/clock.js`.

## Ověření

- Dosavadní postup přijímaček se ukáže bez dotazu na modul a po lekci hodin je v úložišti znak po znaku stejný.
- Slovní tvary a zlomky pro všechny minuty po sedmé hodině a přechod přes dvanáctou; všech 144 časů má jiný slovní tvar.
- Vylosované úlohy mají 5 textů nebo 4 obrázky, všechny různé a mezi nimi správnou odpověď; minuty odpovídají obtížnosti.
- Chybná úloha se vrátí se stejným zadáním a jiným pořadím možností, na konci lekce je bronz.
- Soubor jiného modulu, poškozený soubor a starý soubor bez pole `module`.
- Nečitelný postup hodin, dvě okna s různými moduly, přenos offline a spuštění při chybě serveru.
- Každé téma v obou směrech na šířku mobilu i počítače, i s výsledkem.

## Poznámky

- V `lek-381-prvni-verze.spec.js` přestaly platit scénáře „přenos funguje i offline“ a „chyba serveru spustí uloženou kopii“. Otevírají aplikaci s prázdným úložištěm a čekají přehled, teď se ukáže výběr modulu. Nahrazují je scénáře k tomuto dokumentu.
- Až přibudou další témata hodin, dostanou v `Další lekce` přednost, dokud nedoženou bronz. Stříbro ostatních do té doby počká.
- Po chybě u obrázků se správná odpověď vypíše jen písmenem, obrázek se nezvýrazní.
- Název stránky a instalované aplikace zůstává „Trénink na přijímačky“.
