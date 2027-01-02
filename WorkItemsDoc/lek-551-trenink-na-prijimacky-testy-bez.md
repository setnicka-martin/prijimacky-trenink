# LEK-551 - Testy nezávislé na počtu témat a na nastavení stroje

**Souvislost:** [[lek-392-trenink-na-prijimacky-tes]], [[lek-430-rysovani]]

> Testy si samy nastaví české pásmo a kódování UTF-8, takže projdou i v kontejneru bez přípravy. Testy výběru další lekce berou témata z aplikace a nové téma je nerozbije. Aplikace se nemění.

## Problém

`npm test` mimo české pásmo skončil chybou, dokud člověk nenastavil proměnnou `TZ`. V kontejneru bez UTF-8 navíc padal scénář importu postupu. Každé nové téma rozbilo pět testů v `test/lesson.test.js`, které měly napevno pořadí témat, počet lekcí a podíly při losování.

## Řešení

### Prostředí testů

- Příkaz `npm test` načte před testy `test/timezone.js`, který nastaví pásmo Europe/Prague. Platí i tehdy, když má stroj `TZ` nastavené jinak.
- `playwright.config.js` nastaví `LC_ALL` na `C.UTF-8`, pokud ho prostředí nemá. Pásmo stránky nastavuje jako dřív `timezoneId`.
- Pokyn nastavit `TZ` zmizel z `CLAUDE.md` i z `deploy.yml`.

### Testy výběru lekce

- Pořadí témat i počet lekcí se berou ze seznamu témat aplikace.
- U losování je v testu váha lekce. Očekávaný podíl se z ní a z počtu lekcí dopočítá.

## Rozhodnutí

- **Pásmo nastavuje soubor načtený přes `--import`, ne zápis `TZ=… node --test`.** Ten v příkazovém řádku Windows nefunguje.
- **Kontrola pásma v `test/progress.test.js` zůstala.** Chrání přímé spuštění `node --test`, které `test/timezone.js` nenačte. V UTC by testy nepoznaly, že aplikace omylem počítá datum v UTC.
- **Tolerance podílu je `Math.min(0.04, share / 2)`.** Se 14 tématy platí 0,04 jako dřív. S přibývajícími tématy podíl klesá a s pevnou tolerancí by test zhruba od 24 témat nepoznal, že lekce bez výsledků má váhu 1 místo 4.
- **Počet losů v testu „když je vše zlaté, další lekce je kterákoli“ roste s počtem lekcí.** Každá lekce musí padnout aspoň jednou a pevných 500 losů by s více tématy přestalo stačit.
- **Otisk úloh v `test/tasks.test.js` po přidání tématu dál spadne.** Je to záměr, připomíná zvýšit `PARAMETERS_VERSION`.

Přijaté riziko: prohození témat v aplikaci už `test/lesson.test.js` nepozná, protože pořadí bere z ní. Ohlásí ho otisk úloh a to, že výběr lekce pořadí seznamu dodržuje, se testuje dál.

## Ověření

- Bez `TZ` a `LC_ALL` v prostředí projdou unit testy i celá sada scénářů včetně importu postupu.
- S `TZ=UTC` v prostředí projdou unit testy také.
- S tématem přidaným na konec i doprostřed seznamu projde celý `test/lesson.test.js` a v celé sadě spadne jen otisk úloh.
- Změněná váha lekce nebo obrácené pořadí témat v aplikaci test shodí.

## Poznámky

- Na Windows změna zatím ověřená není, ověří se při nejbližším místním běhu `npm test` a `npm run e2e`.
- Jeden soubor se spustí přes `npm test -- test/progress.test.js`.
- Node počítá `test/timezone.js` jako další test, stejně jako `test/random.js`.
- Má-li stroj `LC_ALL` nastavené na jiné kódování než UTF-8, zůstane a import postupu v testu může selhat.
