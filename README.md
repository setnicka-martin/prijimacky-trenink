# Trénink na přijímačky

Trénink s generovanými úlohami ve třech obtížnostech. Má dva moduly:

- **Přijímačky:** matematika na přijímací zkoušky na osmiletá gymnázia, 8 témat.
- **Hodiny:** čtení času, 4 témata: ručičky a digitální hodiny, digitální hodiny a čas slovy, ručičky a čas slovy, čas zlomkem a slovy.

**[Spustit aplikaci](https://setnicka-martin.github.io/prijimacky-trenink/)**

- Modul se vybírá při prvním spuštění a dá se změnit v `Nastavení`. Každý má vlastní hvězdy a řadu dnů.
- Cvičí se po lekcích o 3 úlohách. Chybná úloha se vrací, dokud není správně.
- Za lekce jsou bronzové, stříbrné a zlaté hvězdy a řada dnů.
- Funguje offline a bez účtu, nic neodesílá.
- Je určená pro Chrome na Androidu a na počítači.

## Instalace na Android

1. Otevřete [aplikaci](https://setnicka-martin.github.io/prijimacky-trenink/) v Chrome.
2. V nabídce Chrome (tři tečky) zvolte přidání na plochu a potvrďte instalaci.

Internet je potřeba k prvnímu otevření a ke stažení nové verze.

## Přenos postupu

Postup je uložený jen v daném zařízení a smazáním dat Chrome zmizí. Soubor s postupem proto slouží i jako záloha. Patří vždy jen jednomu modulu, každý modul se ukládá zvlášť.

1. Na přehledu zvolte `Uložit postup do souboru`. Stáhne se `prijimacky-postup-RRRR-MM-DD.json`, v modulu Hodiny `hodiny-postup-RRRR-MM-DD.json`.
2. Soubor přeneste do druhého zařízení.
3. Tam vyberte stejný modul, zvolte `Načíst postup ze souboru`, vyberte soubor a potvrďte `Nahradit postup`.

Načtení postup v zařízení nahradí, neslučuje. Před potvrzením aplikace ukáže oba postupy k porovnání.

## Pro vývojáře

Příkazy pro vývoj a pravidla pro testy jsou v [CLAUDE.md](CLAUDE.md).
