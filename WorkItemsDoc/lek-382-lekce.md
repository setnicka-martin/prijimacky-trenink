# LEK-382 - Lekce místo Dnešního tréninku

> Místo patnáctiminutového tréninku s losovanými úlohami se cvičí po lekcích: 3 různé úlohy jednoho tématu a obtížnosti, chybné se vracejí, dokud nejsou správně. O hvězdě proto rozhoduje celá lekce, úlohy se neopakují a uložený postup má nový tvar, takže se začíná od nuly.

## Problém

Trénink střídal témata po jedné úloze a chybnou úlohu zahodil, dítě ji tedy nikdy neopravilo. Hvězda se měnila po každé odpovědi podle počítadla správných v řadě, které přežívalo mezi dny, a aplikace si nepamatovala, které úlohy už zadala.

## Řešení

### Pravidla hvězd a řady

- Bronz je za dokončenou lekci i s opravenými chybami, stříbro a zlato jen za 3 správné napoprvé. Po chybě barva zůstane a další pokus jde až zítra.
- Na stříbro a zlato musí kromě odstupu mít celá obtížnost ve všech tématech aspoň stejnou barvu jako zvyšovaná hvězda. Zda jde hvězda právě teď zvýšit, říká jediná funkce `canRaise`; řídí se jí pravidla i texty.
- Do řady stačí jedna započtená lekce denně. Počítá se každá z tlačítka `Další lekce` a ruční tehdy, když hvězdě uplynul odstup.

### Lekce a výběr úloh

- Lekce je fronta tří úloh: správná vypadne, chybná jde na konec. Opravné kolo tím vznikne samo.
- `Další lekce` jde pevným pořadím: nejnižší barva, pak obtížnost, pak pořadí témat v `js/tasks/index.js`. Stejné pořadí mají karty na přehledu.
- Historie zadaných úloh zajistí, že se úloha vrátí, až když přišly ostatní, a pak ta nejdávnější.

### Obrazovky

- Přehled vypisuje, co jde opakovat na vyšší barvu; poznámky na kartách zmizely.
- Průběžný údaj o lekci je nad zadáním a po kontrole se přesune do výsledku.
- Závěr lekce je součástí výsledku poslední úlohy a `Další lekce` z něj spustí další jedním klepnutím.

### Uložený postup

Verze 2 pod novým klíčem `prijimacky-trenink-2`: hvězda má jen barvu a datum, přibyla historie úloh `seen`.

## Rozhodnutí

- **Nový klíč v úložišti místo převodu.** Zbytek první verze se nečte, ani když je poškozený, a nevyvolá hlášení o chybě. V zařízení po něm zůstane malý nepoužitý záznam. Soubor vyvezený z první verze import odmítne.
- **Datum se bere při dokončení lekce.** Lekce začatá před půlnocí patří do nového dne.
- **Úloha se losuje až při zobrazení** (`null` ve frontě). Historie tak neobsahuje úlohy, které dítě v opuštěné lekci nevidělo.
- **Z klíče historie se vynechává `wrong`.** Jsou to jen chybné možnosti A-E, s jinými jde o tutéž úlohu.
- **Historie se neomezuje.** Do zkoušky jde o necelých 200 kB. Po změně generátoru se staré klíče jen přestanou používat.
- **Losování má strop 5000 pokusů.** Počet různých úloh generátory neznají, vyčerpání se pozná jen neúspěchem. Nejpomalejší je obsah ve čtvercové síti na úrovni zkoušky, po zadání všech 660 úloh necelou sekundu.
- **Když nejnižší barva čeká na odstup, `Další lekce` vylosuje lekci, která hvězdu nezmění.** Vyšší barva se tak nerozdá mimo pořadí a dítě si udrží řadu. Ručně ji získat jde.
- **Potvrzení těžší hvězdy dál zvýší i lehčí téhož tématu**, ale jen ty, pro které platí `canRaise`.
- **Postup řešení je na konci lekce až pod tlačítkem `Další lekce`**, uprostřed lekce nad tlačítkem `Další úloha`. Na konci má být tlačítko vidět bez posouvání.
- **Opsání správné odpovědi v opravném kole nevadí.** Stačí nejvýš na bronz, vyšší barvy vyžadují 3 správné napoprvé.

Při revizi se zaměřte na `applyLesson` a `canRaise` v `js/progress.js` a na `chooseNext` v `js/lesson.js`.

## Ověření

- Lekce s chybou: chybná úloha se vrátí se stejným zadáním, na konci je bronz a řada 1 den.
- Opuštěná lekce nezmění hvězdy ani řadu, nová začíná od začátku.
- Celá obtížnost v bronzu po 7 dnech: přehled ji vypíše na stříbro, čistá lekce ho dá, po chybě se téma vrátí další den.
- Jedno téma pozadu: stříbro ani zlato nejde získat a výběr obtížnosti řekne proč.
- Ruční lekce před odstupem řadu neprodlouží, `Další lekce` ano; vynechaný den řadu přeruší.
- Zbytek první verze, platný i poškozený: prázdný přehled bez hlášení.

## Poznámky

- Dosavadní hvězdy a řada se po vydání nepřenesou, začíná se od nuly.
- Lehká posloupnost obrazců má jen 5 různých úloh, jedna se proto vrátí už ve druhé lekci.
- Nové téma v budoucnu srazí nejnižší barvu na nulu: `Další lekce` nabídne nejdřív jeho bronzy a stříbro ostatních témat počká, až ho nové téma dožene.
