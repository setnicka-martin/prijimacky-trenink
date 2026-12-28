# LEK-413 - Společný test českých textů úloh

**Souvislost:** [[lek-410-zbyvajici-typy-uloh]], [[lek-398-preskoceni-a-dokonceni-lekce]]

> Společný test úloh nově hlídá u všech témat obou modulů, že slova kolem čísla mají správný tvar a tisíce pevnou mezeru. Tři chybné texty, které přitom našel, jsou opravené. Kdo přidává nebo mění téma, najde níže, co má do testu doplnit.

## Problém

Tvary slov hlídaly jen testy některých témat, každý po svém a jen pro vybraná slova. Chyby jako „zbude 2“ nebo „4 rohlíků“ proto prošly až k dítěti.

## Řešení

### Test

`checkCzech` v `test/czech-texts.js` volá společný test `test/tasks.test.js`. Kontroluje zadání, otázky, možnosti, postup a správnou odpověď s jednotkou. Řídí se třemi seznamy:

| Seznam | Co obsahuje | Neznámé slovo |
|---|---|---|
| `COUNTED` | počítané věci za číslem, tvar pro 1, pro 2 až 4 a pro 5 a více | test ohlásí |
| `OTHER` | slova za číslem, která se podle něj nemění (`Kč`, `cm`, `je`) | test ohlásí |
| `BEFORE` | slovesa a zájmena před číslem, stejné tři tvary | test **neohlásí** |

Prázdný tvar znamená, že se s takovým počtem slovo nepoužívá, a test ho ohlásí. Čísla od tisíce musí mít pevnou mezeru.

### Pokyny pro nové téma

- **Test ohlásí slovo za číslem:** je-li tvar správně, doplň slovo do `COUNTED` se všemi tvary, které se v úlohách objeví. Do `OTHER` patří jen slovo, které se podle čísla nemění.
- **Nové sloveso nebo zájmeno před číslem** („chybí 3“, „zůstanou 2“): doplň ho do `BEFORE` sám, test na něj neupozorní.
- **Test ohlásí správnou větu** („ze 4 krychliček“, „Eva dostane 3 samolepky“): větu přeformuluj. Seznam kvůli ní nerozšiřuj, přestal by hlásit skutečné chyby.

### Opravené texty

- Posloupnost obrazců: „a zbudou 2“ místo „a zbude 2“.
- Částky z mincí: „zbývají 3 Kč“ místo „zbývá 3 Kč“.
- Společná práce: správná odpověď je „4“ místo „4 rohlíků“. Slovo „rohlíků“ (stránek, balíčků, sklenic) zmizelo i u pole pro odpověď, co se počítá, říká otázka. Jednotka „min“ zůstala.

## Rozhodnutí

- **Seznamy jsou ruční.** Tvary převzaté z generátorů by chybu v generátoru potvrdily.
- **Neznámé slovo za číslem je chyba, ne výjimka.** Nové téma tak kontrole neunikne potichu. Před číslem to nejde, stojí tam příliš mnoho slov, která se nemění.
- **Číslo, za kterým pokračuje výpočet, sloveso neurčuje.** Ve větě „zbývá 38 − 2 = 36“ se proto sloveso nekontroluje.
- **Věty „Je jich 4.“, „Různých částek je 3.“ a „pater je 3“ zůstávají.** Jsou správně, sloveso se v nich řídí druhým pádem.
- **Jednotka se u Společné práce smazala, neskloňuje se.** Tvar u pole by prozradil, jestli je odpověď menší než 5.

Při revizi se zaměřte na tvary v `COUNTED` a `BEFORE`. Chyba v nich by vynutila chybný text.

## Ověření

- U všech témat a obtížností projde 1 000 náhodných úloh.
- Chybný tvar vrácený do generátoru test ohlásí, výjimky jsou v Poznámkách.
- Společná práce: po chybné odpovědi je správná „4“ bez slova, u otázky na čas s „min“.
- Posloupnost obrazců: postup říká „38 : 4 = 9 a zbudou 2“.
- Částky z mincí: postup říká „Počet 1: zbývají 3 Kč.“

## Poznámky

- Test nepozná:
  - jestli je text srozumitelný;
  - tvary bez číslice a texty v obrázcích;
  - sloveso oddělené od čísla výpočtem;
  - „je/jsou“ u zlomků;
  - případ, který se mezi 1 000 úlohami nevylosuje, například vzácnou cenu od tisíce.
- `PARAMETERS_VERSION` je 3, lekce rozdělaná v den vydání začne jednou znovu.
- Společný test nahradil kontroly tvarů v testech Posloupnosti obrazců, Počítání číslic, Nejmenšího počtu a Těles z krychliček. U Nejmenšího počtu zůstala kontrola celé věty o výměně bodů a test pevné mezery u ceny od tisíce.
