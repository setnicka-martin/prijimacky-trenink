# LEK-381 - První verze

**Souvislost:** [[lek-382-lekce]]

> Dokument vysvětluje rozhodnutí z první verze aplikace, která platí i po zavedení lekcí. Zároveň se zmenšuje sada scénářů spouštěná před vydáním: zůstává v ní hlavní cesta každé funkce, okrajové případy jsou vedle dokumentů a spouštějí se ručně.

## Problém

První verze vznikla bez dokumentu, důvody jejích rozhodnutí nebyly nikde zapsané. Před každým vydáním navíc běžely všechny scénáře ve dvou šířkách, i okrajové, a sada by s každou funkcí rostla.

## Řešení

### Aplikace

Stránka bez serveru: úlohy generuje prohlížeč, postup je v jeho úložišti a mezi zařízeními se přenáší souborem. Service worker bere soubory ze sítě a při výpadku z uložené kopie. Osm témat je vybraných podle zkušebního testu. Pravidla hvězd, řady a výběru úloh popisuje [[lek-382-lekce]].

### Testy

- Základní sada v `e2e` běží před vydáním a jen v šířce mobilu. Patří do ní hlavní cesty a to, co jednotkové testy ověřit neumějí.
- Okrajové scénáře leží vedle dokumentu se stejným základem jména a po vydání se samy nespouštějí.
- Pravidlo, kdy co spustit, je v `CLAUDE.md`.

## Rozhodnutí

- **Čistý JavaScript bez frameworku a sestavení.** Jde o několik obrazovek a vydaná aplikace tak nemá žádné závislosti.
- **Odstupy 7 a 21 dní mezi barvami hvězd.** Ověří trvalejší znalost. Pro zlato do zkoušky 14. 4. 2027 je potřeba bronz v celé obtížnosti, ve všech tématech, nejpozději 16. 3. 2027.
- **Meze v `js/tasks/arithmetic.js` platí i pro mezivýsledky a postup.** Specifikace zkoušky pro rok 2026/2027 zúžila učivo. Dítě by se jinak učilo postup, který zkouška nechce.
- **`drawParameters` je oddělené od `build`.** V testech jde dosadit čísla ze skutečné zkoušky a pozdější pevné úlohy použijí stejný tvar.
- **Import postup nahrazuje, zařízení se neslučují.** Aplikace je bez serveru a pro jedno dítě. Omylem jde přepsat novější postup, riziko mírní porovnání obou stavů před potvrzením.
- **Relativní cesty a zdroj Pages „GitHub Actions“.** Aplikace běží v podsložce a vydá se jen po zelených testech.
- **Veřejný repozitář.** Je to podmínka bezplatných Pages. Nepatří do něj jméno dítěte, jeho výsledky ani texty a PDF ze zkoušky.
- **Scénáře podstrkují cvičné typy úloh, aplikace nemá testovací režim.** Odpověď je známá bez zásahu do aplikace.
- **Offline scénář zastavuje server.** Vypnutí sítě v Playwrightu nemusí platit pro service worker.
- **Základní sada jen v šířce mobilu.** Běhů je polovina. Chyba rozložení jen v šířce počítače se při vydání nezachytí, obě šířky proto ověří `npm run e2e:full` před landem.
- **Jediná konfigurace Playwrightu, sadu určí složka v příkazu.** Druhá konfigurace by jen přepisovala hlavní. Holé `npx playwright test` se nepoužívá: vezme i starší scénáře a jediný nenačitelný soubor by zastavil všechny.

## Ověření

- Poškozený soubor uložený postup nezmění.
- Nečitelný postup v zařízení jde nahradit ze souboru, po zrušení zůstane beze změny.
- Po odmítnutí souboru jde vybrat opravený soubor stejného jména.
- Uložení i načtení postupu funguje offline.
- Když server vrací chybu, aplikace se spustí z uložené kopie, i opakovaně.
- Přehled se v žádné ze dvou šířek neposouvá vodorovně.

## Poznámky

Známé chyby první verze, které platí i po zavedení lekcí a zatím nejsou opravené:

- Ve dvou oknech přepíše starší okno postup, který druhé mezitím načetlo ze souboru. Stačí v něm otevřít lekci.
- Když server neodpovídá (slabý signál), aplikace čeká na síť bez limitu, i když má uloženou kopii.
- Když spojení spadne uprostřed stahování nové verze, zůstanou v kopii soubory z obou verzí. Pokud do sebe nezapadají, je stránka prázdná, dokud se nestáhne celá nová verze.

Počítadlo správných v řadě zrušily lekce, scénář k němu proto nevznikl.
