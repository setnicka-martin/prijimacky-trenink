# LEK-418 - Průvodce úlohou Společná práce

**Souvislost:** [[lek-412-preskocit-hned]], [[lek-413-ceske-texty-uloh]]

> U úloh `Společná práce` přibylo tlačítko `Ukaž mi, jak na to`. Provede dítě úlohou po malých krocích s obrázky a lekce pak dá stejnou úlohu s jinými čísly. Uložený postup, mince, hvězdy ani statistiku průvodce nemění.

## Problém

Dítě, které úloze nerozumělo, ji mohlo jen odložit. Postup se ukázal až po odpovědi, celý najednou a bez obrázků.

## Řešení

### Obrazovka

- Tlačítko je pod `Zkontrolovat` a po chybě pod `Další úloha`, vždy nad přeskočením. Po správné odpovědi a u témat bez průvodce není.
- Krok má obrázek, otázku a 2 až 3 volby v náhodném pořadí. Po špatné volbě obrázek ukáže, co by znamenala, a pod otázkou je vysvětlení.
- Kde se počítá, napíše dítě po správné volbě výsledek. Po první chybě dostane radu, po druhé výsledek.
- Hotový krok se sbalí do řádku se shrnutím, který jde rozkliknout.

### Kroky

Lehká obtížnost má 7 kroků, střední 19 a úroveň zkoušky 30. Každá končí zkouškou.

### Jak přidat průvodce k dalšímu tématu

Modul tématu potřebuje dvě funkce, obrazovka je společná:

- `drawSimilar(level, parameters, random)` vrátí parametry stejné úlohy s jinými čísly.
- `buildGuide(level, parameters)` vrátí pole kroků:

| Pole | Význam |
|---|---|
| `part`, `position` | nadpis části a pořadí kroku v ní |
| `question`, `picture` | otázka a obrázek (SVG) |
| `choices` | volby `{ text, reason, picture }`, první je správná a obrázek nemá |
| `calculations` | výpočty `{ expression, result, picture }`, které dítě napíše, může být prázdné |
| `known` | název a hodnota řádku hotového kroku |
| `donePicture` | jen poslední krok: obrázek na konec průvodce |

## Rozhodnutí

- **Úloha se vymění hned při otevření průvodce, ne až na konci.** Dítě by jinak vidělo řešení a pak odpovědělo na tutéž úlohu. Rozdělaný průvodce se díky tomu nemusí ukládat. Kdo ho hned zavře, původní úlohu už neuvidí, dostane ale stejnou s jinými čísly.
- **Výpočet dítě píše a nemá vlastní krok.** Postup už zvolilo, zbývá ho spočítat. Další volby by šly uhodnout.
- **Vše je na jedné stránce.** Dítě se může podívat na předchozí kroky a neztratí, kde je. Stránka se na nový krok posune sama.
- **Pole na výsledek se samo neaktivuje.** Klávesnice telefonu by zakryla obrázek, podle kterého dítě počítá.
- **Prodleva 500 ms běží znovu po každé změně obsahu.** Tlačítka se změnou posunou a druhé z rychlých klepnutí by trafilo jiné. Čas proto drží společný objekt `shown`, ne každé tlačítko zvlášť.
- **Společný základ kroků a obrázků vznikne až s druhým průvodcem.** Z jediného tématu nejde poznat, co bude společné.

Při revizi se zaměřte na `openGuide` a `showGuide` v `js/app.js`.

## Ověření

- Celý průvodce ve třech obtížnostech, i s každou špatnou volbou a chybou v každém výpočtu. Stránka se posune na nový krok a neposouvá se vodorovně, mince ani statistika se nezmění.
- Výpočet: rada, ukázaný výsledek, neplatný zápis, dva výpočty v jednom kroku.
- Rozkliknutí hotového kroku, výška rady, pole a tlačítka, ovládání klávesnicí počítače.
- Průvodce otevřený hned po začátku nové i rozdělané lekce přeskočeného tématu.
- Umístění tlačítka před odpovědí a po chybě. Po správné odpovědi a u jiného tématu chybí.
- Jiná čísla v opravném kole, chyba zůstane ve statistice.
- Zavření aplikace uprostřed a odchod u první úlohy bez odpovědi.
- Dvojí klepnutí po zobrazení kroku, po špatné volbě i ve výpočtu a postup načtený v druhém okně.
- Skutečný telefon: po klepnutí do pole je nad klávesnicí vidět výpočet i pole, po první chybě i rada. Po správném výsledku se klávesnice zavře a stránka se posune na nový krok.

## Poznámky

- Konstanta `SKIP_DELAY` z dokumentu [[lek-412-preskocit-hned]] se jmenuje `TAP_DELAY`, platí i pro průvodce.
- Volby se někdy nevejdou na obrazovku a dítě musí stránku posunout. Na malém telefonu i při sbaleném zadání, na větším telefonu a počítači jen při rozbaleném. Pole na výsledek s tlačítkem se vejde vždy.
- `lek-398-preskoceni-a-dokonceni-lekce.spec.js` má 12 neplatných scénářů, neplatily už před touto změnou. Zpětně se neopravují.
