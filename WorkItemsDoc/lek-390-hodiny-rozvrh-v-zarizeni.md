# LEK-390 - Rozvrh dne a témata hodin 5-8

**Souvislost:** [[lek-388-hodiny]]

> Modul Hodiny má 4 nová témata: činnosti a digitální hodiny, činnosti a ručičky, odpoledne, kolik bude. Činnosti se berou z rozvrhu dne, který si rodina upraví přímo v zařízení. Přijímačky a úlohy témat 1-4 se nemění.

## Problém

Hodiny uměly jen čas 1-12 bez vztahu k běžnému dni. Skutečný rozvrh dítěte přitom nesmí být ve veřejném repozitáři, takže ho aplikace musí dostat až v zařízení.

## Řešení

### Rozvrh

Rozvrh je text, na každém řádku jedna činnost ve tvaru `6:30 vstávání`. Čte a kontroluje ho `js/schedule.js`, kde je i obecný vzorový rozvrh. V `Nastavení` hodin jde upravit, stáhnout a nahrát. Uloží se jen celý bez chyby, jinak hláška uvede číslo řádku.

### Uložení

Vlastní rozvrh je nepovinné pole `schedule` v postupu hodin. Verze postupu zůstává 2.

### Nabídka témat

Téma smí mít funkci `isAvailable`. Přehled, `Další lekce` i podmínky hvězd pracují jen s tématy, která se s rozvrhem dají nabídnout.

### Úlohy

Činnosti a odpoledne jsou další dvojice zápisů času v `js/tasks/clock.js`. „Kolik bude“ má vlastní losování a sestavení, protože se neptá na tentýž čas.

## Rozhodnutí

- **Rozvrh je v postupu, ne ve vlastním klíči úložiště.** Přenos i záloha tak fungují samy a zápis nemůže skončit napůl. Riziko: stará záloha bez rozvrhu nahradí vlastní rozvrh vzorovým. Aplikace to před potvrzením ukáže řádkem „Rozvrh: vzorový / vlastní“.
- **Ukládá se text, ne seznam událostí.** Člověk dostane zpět přesně to, co napsal.
- **Vzorový rozvrh se do postupu nezapisuje**, dokud ho člověk neuloží.
- **Dvě činnosti ve stejný čas jsou povolené, v jedné otázce se ale nesejdou.** U ručiček se stejný čas posuzuje na ciferníku, 7:00 a 19:00 tam vypadají stejně.
- **Tatáž činnost dvakrát je chyba.** Oba její časy by byly správná odpověď. Na velikosti písmen a počtu mezer v názvu nezáleží.
- **Minuty jen po pěti.** Vysvětlení velké ručičky s jinými nepočítá a tiché zaokrouhlení by změnilo, co člověk napsal.
- **Prázdný rozvrh je platný**, jen skryje obě témata s činnostmi.
- **Střední obtížnost činností vybírá nejméně ze 6 nejbližších časů.** Jen do 2 hodin by se vzorovým rozvrhem často nabízela totéž co těžká.
- **Skrytá témata se nepočítají do podmínek hvězd**, jinak by zablokovala stříbro ostatním. Po doplnění rozvrhu se vrátí i s hvězdami.
- **Rozdělaná úloha se dokončí, i když jiné okno rozvrh zkrátí.** Na přehled se aplikace vrátí až před losováním další, z prázdného rozvrhu by spadlo.
- **`Nastavení` načítá postup znovu.** Pole by jinak ukázalo starý rozvrh a uložení by přepsalo změnu z jiného okna.
- **„Kolik bude“ se ptá i opačně („Kolik bylo o 25 minut dřív?“) a ve 24hodinovém zápisu.** Ve 12hodinovém by po 12:30 bylo správně 1:30 i 13:30. Začátek 8:00-18:55 drží výsledek i možnosti v jednom dni.
- **Odpoledne zahrnuje i večer.** Převod je stejný a rozvrh do večera sahá.

Při revizi se zaměřte na `createActivityType` v `js/tasks/clock.js` a na `loadCurrentState` a `createSchedule` v `js/app.js`.

## Ověření

- Přidaná činnost se uloží, lekce s ní dá bronz a po obnovení stránky zůstane obojí.
- Chybný řádek v poli i v souboru, soubor, který nejde přečíst: hláška a uložený rozvrh beze změny.
- Stažený soubor odpovídá poli; projde i soubor z Windows s BOM.
- Málo různých časů skryje témata s činnostmi a hláška je vyjmenuje.
- Přenos postupu s rozvrhem, bez něj a s chybným rozvrhem.
- Rozvrh změněný nebo zkrácený v jiném okně, úprava offline.
- Přijímačky a nečitelný postup rozvrh nenabízejí.
- Název činnosti se značkami HTML se ukáže jako text, dlouhý název se zalomí.
- V žádné otázce nejsou dva stejné časy, střední obtížnost nabízí víc činností než těžká.
- „Kolik bude“ má vždy 5 různých možností a čas ze zadání mezi nimi není.
- Postup řešení „kolik bude“ pro všechny začátky, posuny a oba směry.

## Poznámky

- Soubor s postupem hodin nově obsahuje rozvrh a v historii úloh názvy činností. Jiné rodině patří jen samostatný soubor rozvrhu.
- V `lek-388-hodiny.spec.js` přestalo platit 8 scénářů „úloha i výsledek se vejdou“ pro nová témata. Vynucují čas 10:50, který tato témata nelosují. Nahrazují je scénáře k tomuto dokumentu.
- `Další lekce` nabídne nejdřív bronzy nových témat, stříbro ostatních do té doby počká.
- S 5 různými časy jsou možnosti témat s činnostmi ve všech obtížnostech stejné.
- Soubor rozvrhu v jiném kódování než UTF-8 se načte s poškozenou diakritikou, text jde hned opravit v poli.
