# Trénink na přijímačky

Trénink s generovanými úlohami ve třech obtížnostech. Má dva moduly:

- **Přijímačky:** matematika na přijímací zkoušky na osmiletá gymnázia, 14 témat.
- **Hodiny:** čtení času, 8 témat: ručičky a digitální hodiny, digitální hodiny a čas slovy, ručičky a čas slovy, čas zlomkem a slovy, činnosti a digitální hodiny, činnosti a ručičky, odpoledne, kolik bude.

**[Spustit aplikaci](https://setnicka-martin.github.io/prijimacky-trenink/)**

- Modul se vybírá při prvním spuštění a dá se změnit v `Nastavení`. Každý má vlastní hvězdy a řadu dnů.
- Cvičí se po lekcích o 3 úlohách. Dokud nemá obtížnost bronz, chybná úloha se vrací, dokud není správně. Potom místo ní přijde nová a lekce končí třemi úlohami správně napoprvé.
- Kde se odpověď vybírá z možností (`Graf` a `Slovní úloha s časem` na úrovni zkoušky, `Tělesa z krychliček`, `Rýsování`), končí lekce až třemi úlohami správně v řadě a po chybě přijde vždy nová.
- `Rýsování` vede konstrukci po krocích: dítě určí, co narýsovat, prohlédne si náhled a potvrdí ho. Správně je jen konstrukce bez jediné chyby. Přesnost rýsování aplikace nenacvičí, je potřeba rýsovat i na papír.
- Rozdělanou lekci jde dokončit týž den. Téma jde přeskočit hned od první úlohy, `Další lekce` ho nabídne zase až další den.
- U úloh `Společná práce` jde spustit průvodce tlačítkem `Ukaž mi, jak na to`. Jde to i po chybě a po přeskočení tématu. Projde úlohu po malých krocích a lekce pak dá stejnou úlohu s jinými čísly. Mince, hvězdy ani statistiku průvodce nemění.
- U každého tématu a obtížnosti je vidět, kolik lekcí dítě splnilo a kolik z posledních 12 úloh mělo správně napoprvé. Počítá se od nuly, lekce splněné ve starší verzi aplikace v počtu nejsou.
- Když žádná hvězda není na řadě, třeba když jsou všechny zlaté, `Další lekce` losuje a častěji vybírá lekce s více chybami.
- Za lekce jsou bronzové, stříbrné a zlaté hvězdy a řada dnů. Vyšší barva jde získat, až když je nižší ve všech tématech a obtížnostech.
- Lekce, která zvýší hvězdu, je výzva: vynese 10 mincí a k tomu 10 za každý získaný bronz, 20 za stříbro a 30 za zlato, i v lehčích obtížnostech. Ostatní lekce vynesou 5. Za mince si dítě kupuje věci v `Šatníku`: vybere si postavu holky nebo kluka s barvou vlasů, obléká ji do koupených věcí a mění jí účes. Na výběr je 24 věcí a 10 účesů, z toho 2 účesy zdarma. Mince i šatník má každý modul vlastní.
- Funguje offline a bez účtu, nic neodesílá.
- Je určená pro Chrome na Androidu a na počítači.

## Instalace na Android

1. Otevřete [aplikaci](https://setnicka-martin.github.io/prijimacky-trenink/) v Chrome.
2. V nabídce Chrome (tři tečky) zvolte přidání na plochu a potvrďte instalaci.

Internet je potřeba k prvnímu otevření a ke stažení nové verze.

## Rozvrh dne

Témata s činnostmi se ptají na rozvrh dne. Aplikace má vzorový, vlastní se zapíše v modulu Hodiny v `Nastavení`:

- Na každém řádku je jedna činnost ve tvaru `6:30 vstávání`. Minuty jsou po pěti a činnosti se neopakují.
- Témata s činnostmi se nabízejí, když má rozvrh aspoň 5 různých časů. Na ručičkách jsou 7:00 a 19:00 stejné.
- `Stáhnout rozvrh` uloží text z pole do souboru `hodiny-rozvrh.txt`, `Nahrát rozvrh` ho ze souboru načte a hned uloží.

## Přenos postupu

Postup je uložený jen v daném zařízení a smazáním dat Chrome zmizí. Soubor s postupem proto slouží i jako záloha. Patří vždy jen jednomu modulu, každý modul se ukládá zvlášť.

1. Na přehledu zvolte `Uložit postup do souboru`. Stáhne se `prijimacky-postup-RRRR-MM-DD.json`, v modulu Hodiny `hodiny-postup-RRRR-MM-DD.json`.
2. Soubor přeneste do druhého zařízení.
3. Tam vyberte stejný modul, zvolte `Načíst postup ze souboru`, vyberte soubor a potvrďte `Nahradit postup`.

Načtení postup v zařízení nahradí, neslučuje. Soubor obsahuje i mince a šatník. Před potvrzením aplikace ukáže oba postupy k porovnání, i s mincemi a počtem věcí.

Soubor s postupem hodin obsahuje i rozvrh dne. Načtení zálohy bez rozvrhu vrátí vzorový. Jiné rodině proto posílejte jen soubor rozvrhu, ne postup.

## Pro vývojáře

Příkazy pro vývoj a pravidla pro testy jsou v [CLAUDE.md](CLAUDE.md).
