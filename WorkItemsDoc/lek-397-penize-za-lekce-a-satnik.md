# LEK-397 - Mince za lekce a šatník

**Souvislost:** [[lek-398-preskoceni-a-dokonceni-lekce]]

> Splněná lekce a nová barva hvězdy, kterou lekce cvičila, vynesou mince. Za ně si dítě v šatníku kupuje věci na postavu. Platí pro oba moduly, každý má vlastní mince i šatník. Dosavadní postup zůstává platný a začíná s 0 mincemi.

## Problém

Kromě hvězd a řady dní za lekce nic nebylo. Mince přidávají odměnu za každou lekci a cíl, na který jde šetřit.

## Řešení

### Uložený postup

Přibyla dvě nepovinná pole, verze postupu zůstává 2:

```js
money: 130,
wardrobe: { figure: 'girl', hairColor: 'red', owned: ['cap', 'jeans'], worn: { head: 'cap' } },
```

- Bez `money` má dítě 0 mincí, bez `wardrobe` si ještě nevybralo postavu.
- `worn` má ke každému druhu nejvýš jednu věc.
- `importState` hlídá celé nezáporné `money`, `figure` a `hairColor` ze seznamu, `owned` jako seznam textů a `worn` jako objekt s textovými hodnotami. Neznámou věc přijme a nekreslí, stejně jako neznámé téma.

### Odměny

- 10 za splněnou lekci a k tomu 10 za bronz, 20 za stříbro nebo 30 za zlato, když barvu získala hvězda obtížnosti, kterou lekce cvičila. Nejvíc je 40 za lekci.
- Lehčí hvězdy, které se tím potvrdí, barvu dostanou, mince ne. Pravidlo je v `getStarMoney` v `js/progress.js`.
- Hvězdy jednoho modulu vynesou nejvýš 1 440 mincí, když každou barvu získá vlastní lekce. Potvrzené barvy součet snižují.
- Při jedné lekci denně dítě bez hvězd vykoupí celý šatník za 114 až 129 dní (medián simulace, 80 a 50 % lekcí napoprvé bez chyby).
- Mince připisuje jen `finishLesson`, v témže uložení jako hvězdy. Přeskočená lekce proto nic nedostane, rozdělaná dostane mince jednou, až ji dítě dokončí.
- Závěr lekce ukazuje hned pod nadpisem jediný zlatý panel: velký součet, řádek s cvičenou hvězdou (`★ +30 Úroveň zkoušky: zlatá hvězda`, jen když barvu získala), řádek za lekci, nového mistra a zůstatek. O potvrzených lehčích hvězdách se nic nevypisuje.

### Šatník

- Na přehledu je tlačítko `Šatník` se zůstatkem pod `Další lekce`. Když jsou přeskočená všechna témata, je až za textem „Další lekce bude zítra…“.
- První otevření nabídne 8 postav (holka a kluk, 4 barvy vlasů). Postavu jde později změnit zdarma, koupené věci zůstanou.
- Postava je nahoře se zůstatkem, pod ní 6 záložek druhů a věci po dvou v řadě. Klepnutí na koupenou věc ji oblékne nebo sundá.
- Klepnutí na nekoupenou věc ji jen vybere: vedle postavy se ukáže její název a tlačítko `Koupit` s cenou, postava se nezmění. Koupí až klepnutí na to tlačítko a věc se hned oblékne. Když mince nestačí, je tlačítko neaktivní a ukazuje `Chybí ti` s chybějícími mincemi.
- 24 věcí v 6 druzích za 30 až 400 mincí, dohromady 2 490. V každém druhu jsou dvě běžné a dvě vtipné.
- Porovnání postupů před nahrazením ukazuje i mince a počet věcí.

### Postava a obrázky

Vše je v `js/wardrobe.js`, jedna soustava 200 × 256 s osou `x = 100`. Souměrné části se kreslí jednou a funkce `both` je zrcadlí. Obě postavy mají stejné tělo a hlavu, liší se jen účesem z `HAIRSTYLES`. Pravidla pro další věc nebo účes:

| Druh | Aby věc sedla |
|---|---|
| účes | nad čelem obrys `CROWN`, jinak na něj nesedne žádná věc na hlavu |
| na hlavu | kryje `CROWN` až k lemu mezi `y` 58 a 74; Koruna vlasy nekryje, dosedá na ně spodní hranou |
| brýle | skla kolem očí `x` 84 a 116, `y` 92 |
| trička | trup aspoň `x` 73 až 127, spodní okraj `y` 184 |
| kalhoty a sukně | pas od `y` 172, kryjí šortky až po `y` 200, sukně končí nejníž na `y` 212, dlouhé kalhoty na `y` 229 a od `y` 217 dolů jsou nejvýš od `x` 74 do 126, aby je zakryly všechny boty |
| boty | horní okraj mezi `y` 217 a 224, kryjí chodidlo i konec dlouhých kalhot |
| doplňky | bez části za tělem (plášť, křídla), vlastní výřez náhledu `view` |

Bílé plochy mají obrys. Hranice platí včetně obrysu silného 2,5: věc musí zakrýt i obrys tílka, šortek a chodidla pod sebou.

## Rozhodnutí

- **Mince se ukládají, nepočítají se z hvězd a lekcí.** Přesně to nejde: `days` nezná ručně vybrané lekce, kterým ještě běží odstup nebo mají zlatou hvězdu, a změna ceníku by změnila zůstatek.
- **Za hvězdy získané před vydáním mince nejsou.** Dítě s hodně hvězdami by si hned koupilo velkou část šatníku. Všichni začínají od nuly.
- **Odměna jen za hvězdu cvičené obtížnosti, podle její barvy.** Závěr lekce tak má jeden srozumitelný řádek místo několika skoro stejných. Dítě, které jde rovnou na těžší obtížnost, proto za hvězdy dostane celkem méně. Na obtížnosti výše odměny nezávisí.
- **Nákup postup znovu načte a ověří zůstatek i vlastnictví.** Starší okno by jinak utratilo mince podle starého zůstatku.
- **Nekoupenou věc nejde vyzkoušet.** Na postavě ji dítě poprvé uvidí až po koupi, to ho motivuje šetřit. Kombinovat jde jen koupené věci. Výběr se neukládá a změna záložky ho zruší.
- **Obrázky jsou v kódu, ne v souborech `.svg`.** Jinak by bylo 24 souborů v `sw.js` a delší stahování. Z postupu se do obrázku nedostane žádný text, jen se podle něj vybírá z hodnot v kódu. Proto může `createPicture` vkládat SVG přes `innerHTML`.
- **Postava se přichytí nahoře (`sticky`) jen na obrazovce aspoň 560 px vysoké.** Na mobilu naležato by zakryla věci.
- **Po překreslení šatníku se obnoví posun i zaměření**, takže klávesnice zůstane na záložce nebo věci. Po nákupu se zaměření neobnovuje, tlačítko s cenou zmizí.
- **Tatáž lekce dokončená ve dvou oknech vynese mince dvakrát.** Stejně se chová řada dní, neřeší se.

Při revizi se zaměřte na `finishLesson`, `showWardrobe` a `buy` v `js/app.js` a na `isWardrobe` v `js/state.js`.

## Ověření

- Lekce s novou bronzovou hvězdou dá 20 mincí, stříbro 30, zlato 40, i když přitom potvrdí lehčí hvězdy. Lekce bez nové hvězdy, i s chybou, dá 10.
- Tři zlaté najednou: panel má jediný řádek s hvězdou a řádek s novým mistrem.
- Celý panel s odměnou je na mobilu vidět bez posouvání, i u témat s grafem nebo obrazcem.
- Přeskočená lekce mince nezmění. Rozdělaná je dostane jednou, při dokončení.
- Výběr postavy, nákup, sundání, střídání koupených věcí. Stav vydrží obnovení stránky. Vybraná nekoupená věc postavu nezmění. Když mince nestačí, je tlačítko neaktivní a ukazuje, kolik chybí.
- Mince z Hodin nejsou v Přijímačkách.
- Přenos souborem: mince a šatník se uloží, ukážou v porovnání a po nahrazení platí. Neplatný tvar se odmítne.
- Dosavadní postup bez mincí začne s 0 mincemi.
- Mobil naležato: postava se nepřichytí a k poslední věci jde posunout.
- Klávesnice: Enter na záložce a věci nechá zaměření a neposune stránku.
- Nákup ve starším okně počítá se zůstatkem z úložiště.

## Poznámky

- Prodej ani vrácení věci nejsou. Po vykoupení šatníku se počítá s dalším zbožím, mince za lekce zůstávají.
- Výběr účesu se nedělá. `HAIRSTYLES` je na něj připravený.
- Dosud otevřená stará verze aplikace mince nepřipíše, pole v postupu ale zachová.
- Přestalo platit 8 starších scénářů: 2 v `lek-382-lekce.spec.js`, 1 v `lek-388-hodiny.spec.js` a 5 v `lek-398-preskoceni-a-dokonceni-lekce.spec.js`. Čekají text ze zrušeného panelu `Gratulace!`, hvězdy se získávají stejně jako dřív.
