# LEK-384 - Opravy první verze

**Souvislosti:** [[lek-381-prvni-verze]], [[lek-382-lekce]]

> Opravuje tři chyby první verze: starší okno přepisovalo postup z druhého, aplikace se bez odpovědi serveru nespustila a po přerušeném stahování nové verze zůstala stránka prázdná. Postup se proto před každým použitím čte znovu z úložiště a nová verze se stahuje celá najednou, nejdéle 3 s.

## Problém

- **Dvě okna:** aplikace načetla postup jen při spuštění a pak ho celý ukládala. Stačilo ve starším okně otevřít lekci a postup, který druhé okno mezitím načetlo ze souboru, zmizel. Zastaralá byla i záloha do souboru a porovnání před nahrazením.
- **Server neodpovídá:** service worker čekal na síť bez limitu, i když měl uloženou kopii.
- **Spojení spadne při stahování nové verze:** soubory se do kopie ukládaly po jednom. Zůstala v ní směs dvou verzí, a když do sebe nezapadaly, byla stránka prázdná i offline.

## Řešení

### Postup ve více oknech

Každá obrazovka a každé uložení nejdřív načtou postup z úložiště (`readState` v `js/app.js`). Lekce rozdělaná ve starším okně pokračuje a vyhodnotí se podle postupu, který je v úložišti při jejím dokončení.

Načtený postup může obtížnost rozdělané lekce zamknout. Lekci jde dokončit, hvězdu nezmění a závěr řekne, který bronz chybí.

### Spuštění a nová verze

- Při otevření stránky stáhne service worker všechny soubory najednou. Do kopie se zapíšou jen všechny společně.
- Když se to do 3 s nepovede, stahování se přeruší a spustí se celá předchozí verze.
- Po úspěšném stažení se z kopie odebere vše, co není v seznamu `FILES`. Soubor, který přibyl v nové verzi a běžící `sw.js` ho ještě nezná, se proto stáhne při každém spuštění online znovu.
- Skripty, styly a ikony se vydávají z kopie, po novém spuštění jsou proto z jedné verze. Výjimky jsou v Poznámkách.

## Rozhodnutí

- **Čtení před každým použitím místo události `storage`.** Událost přichází až po zápisu a okno by ji muselo zpracovat dřív než kliknutí. Nová obrazovka, která s postupem pracuje, musí začít voláním `readState`.
- **`Nahradit postup` změnu z druhého okna neověřuje.** Když druhé okno dokončí lekci až po zobrazení porovnání, nahrazení ji smaže. Uživatel by musel používat obě okna současně a nahrazení potvrzuje sám.
- **Jeden limit na celé stahování.** Limit u jednotlivých souborů by starý soubor přimíchal i při pouhém zpomalení.
- **Limit 3 s.** Kratší by na pomalém mobilním připojení častěji nechal starou verzi, delší by zdržel každé spuštění se slabým signálem.
- **Verze, která soubor odebere nebo přejmenuje, se smí ukázat až při druhém spuštění.** První řídí ještě předchozí `sw.js`, který odebraný soubor nestáhne. Do té doby běží celá předchozí verze.
- **Soubor mimo seznam se z kopie odebírá, nebere se nejdřív ze sítě.** Neobnovovaný soubor by se smíchal s pozdější verzí, která ho změní nebo znovu přidá. Síť na prvním místě by po neúspěšném stažení přimíchala nový soubor k předchozí verzi a neměla by limit. Po neúspěšném stažení se neodebírá nic, předchozí verze ten soubor potřebuje i offline.
- **Stránka se hledá vždy pod `./`, bez `ignoreSearch`.** První verze ukládala stránku pod každou adresou, i s parametrem, a tyto záznamy v zařízeních zůstávají do prvního úspěšného stažení. `ignoreSearch` by do té doby mohl vrátit starší z nich.
- **Bez číslování verzí.** Kopie pro každou verzi by směs vyloučila úplně, ale přidala by krok do vydávání a nová verze by se vždy ukázala až při druhém spuštění.

Při revizi se zaměřte na `saveAllFiles` a `load` v `sw.js` a na místa v `js/app.js`, kde se volá `readState`.

## Ověření

- Lekce otevřená, rozdělaná i dokončená ve starším okně zachová postup načtený v druhém.
- Záloha a porovnání ve starším okně ukazují postup z druhého.
- Lekce v obtížnosti, kterou načtený postup zamkne, jde dokončit a řekne důvod.
- Postup, který okno nepřečte, zůstane beze změny a okno to ohlásí.
- Bez odpovědi serveru se aplikace spustí z kopie.
- Spojení spadne nebo se zasekne při stahování nové verze: běží celá předchozí, po obnovení spojení nová.
- Verze s přidaným souborem běží po jednom spuštění i offline, s odebraným se ukáže při druhém.
- Soubor přidaný, odebraný a znovu přidaný s jiným obsahem je při prvním spuštění z nové verze. Totéž platí pro přidaný soubor, který další verze změní dřív, než se nainstaluje nový `sw.js`.
- Adresa s parametrem má po vydání novou verzi celou, i v zařízení se záznamem po první verzi.

## Poznámky

- Na trvale pomalém připojení, kde se vše nestihne za 3 s, zůstává předchozí verze.
- Obnovení už otevřené stránky může po vydání ukázat nový `index.html` se starými skripty, protože je Chrome vezme z paměti. Pomůže zavřít okno a otevřít aplikaci znovu.
- Okno otevřené přesně ve chvíli, kdy jiné okno vyměňuje kopii za novou verzi, může načíst směs obou verzí. Obnovení stránky nepomůže, pomůže zavřít okno a otevřít aplikaci znovu.
- Když spojení spadne přesně mezi stažením známých souborů a souboru, který v nové verzi přibyl, je stránka prázdná do dalšího spuštění online.
- Přehled ve starším okně ukazuje staré hvězdy, dokud na něj uživatel neklikne.
