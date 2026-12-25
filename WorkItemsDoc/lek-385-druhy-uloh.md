# LEK-385 - Víc druhů úloh v posloupnosti obrazců a počítání číslic

**Souvislost:** [[lek-382-lekce]]

> Témata Posloupnost obrazců a Počítání číslic losují v každé obtížnosti jeden ze tří druhů zadání místo jediného. Lekce se tak neskládá ze stejných otázek s jinými čísly a úlohy se nevracejí po pár lekcích.

## Problém

Každá obtížnost měla jediný druh zadání, dítě se proto učilo spíš jeden postup než téma. V lehké posloupnosti obrazců bylo navíc jen 5 různých úloh, takže se jedna vrátila už ve druhé lekci.

## Řešení

### Generátory úloh

| Téma | Lehká | Střední | Úroveň zkoušky |
|---|---|---|---|
| Posloupnost obrazců | počet puntíků, přírůstek, chybějící obrazec | počet puntíků, pořadí z počtu, největší obrazec a zbytek | růst přírůstku, světlé puntíky s tmavým okrajem, řady ze dřívek |
| Počítání číslic | číslice na místě jednotek, počet napsaných číslic, součet číslic | jednotky a desítky, počet napsaných číslic, skládání čísel | všechny výskyty číslice, počet stran knihy, čísla obsahující číslici |

- Druh určuje parametr `kind`. Tabulka `KINDS` má pro každou obtížnost a druh dvojici funkcí: `draw` vylosuje čísla, `build` z nich složí úlohu.
- Posloupnost obrazců má dva nové vzory: písmeno T a prázdný čtverec.

### Scénáře v prohlížeči

Kontrola šířky stránky a zalomených výpočtů se přesunula do `e2e/helpers.js`, aby ji mohly použít i scénáře k tomuto dokumentu.

## Rozhodnutí

- **Druh se losuje nezávisle na předchozích úlohách.** V lekci se proto může opakovat, vždy s jinými čísly. Střídání by vyžadovalo, aby lekce o druzích věděla.
- **Rozcestník `KINDS` je v obou souborech zvlášť.** Jde o pár řádků, společný modul by jen přidal závislost.
- **Chybějící obrazec se nelosuje pro kříž a písmeno T.** Čtyři takové obrazce by na šířku mobilu byly nečitelné.
- **Kniha má nejvýš 369 stran.** Zadaný počet číslic tak nepřekročí 999.
- **Čísla obsahující číslici nelosují jedničku.** Přibyly by stovky a s nimi další překryvy, postup by byl pro tuto úlohu moc dlouhý.
- **Postup u okraje a prázdného čtverce uvádí stranu tak, jak je nakreslená**, a teprve od ní odečte roh. Dítě si ji může na obrázku přepočítat.
- **Popis obrázku pro čtečky je „Začátek posloupnosti obrazců“**, protože obrázek už neukazuje vždy první tři.

Při revizi se zaměřte na `KINDS` v obou generátorech a na znění postupů.

## Ověření

- Odpovědi všech druhů souhlasí s nezávislým přepočtem po jednom obrazci nebo po jednom čísle; klíč CERMATu se nezměnil.
- Obrázek má správný počet dílků a dílky se nepřekrývají.
- Pro každou obtížnost se vylosují všechny tři druhy.
- Zadání s nejširším obrázkem nebo nejdelším postupem se vejdou na šířku mobilu i počítače, výpočty se nelámou uprostřed a správná odpověď se uzná.
- Lehká lekce s jednou chybou: chybná úloha se vrátí se stejným zadáním a na konci je bronz.

## Poznámky

- Poznámka o 5 úlohách v lehké posloupnosti v [[lek-382-lekce]] už neplatí, úloh je 66.
- Klíče dříve zadaných úloh nemají `kind`, už viděná úloha se proto může jednou vrátit.
- `build` bez `kind` skončí chybou. Kdyby se někdy ukládala rozdělaná lekce, musí se lekce s parametry bez `kind` zahodit.
- Dalších pět témat rozšíří navazující práce podle stejného vzoru.
