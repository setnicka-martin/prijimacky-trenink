# LEK-429 - Výběr z možností a tři správné v řadě

**Souvislost:** [[lek-382-lekce]], [[lek-385-druhy-uloh]], [[lek-410-zbyvajici-typy-uloh]], [[lek-414-odmeny]]

> Lekce v Přijímačkách, kde se odpověď vybírá z možností, končí až třemi úlohami správně v řadě. Nabídky času a pohledů správnou možnost neprozradí místem ani podobou, u grafu často stačí odhad. Kolikrát se napíše číslice, se nově píše číslem.

## Problém

Chybné možnosti se odvozovaly od správné, ta proto ležela uprostřed nich a šla poznat bez řešení úlohy. Lekci navíc šlo dokončit tipováním, protože chyby mezi třemi správnými odpověďmi nevadily.

## Řešení

### Kdy se vybírá a kdy píše

- **Výběr** je tam, kde jde odpověď najít odhadem, porovnáním nebo vyloučením, a tam, kde je odpovědí obrázek.
- **Číslo** se píše všude jinde. Proto na něj přešla otázka `Kolikrát přitom napíšeme číslici` v Počítání číslic.

### Nabídky

- **Slovní úloha s časem:** obě části, tytéž části posunuté o stejný počet minut a pátá možnost na opačné straně od poloviny než odpověď. Úvaha o polovině nechá vždy 2 možnosti z 5.
- **Pohled na stavbu:** správný obrazec, jiný pohled nebo zrcadlový obraz a oba ještě jednou se stejným čtverečkem navíc nebo bez něj. Každá možnost se ostatním podobá stejně.
- **Graf:** v prvních dvou tvrzeních je hodnota někdy tak daleko od pravdy, že stačí odhad. Jindy zůstává těsná a je nutné počítat přesně.

### Tři správné v řadě

- Platí pro Graf a Slovní úlohu s časem na úrovni zkoušky a pro Tělesa z krychliček ve všech obtížnostech.
- Každá chyba vrátí lekci na začátek a přijdou nové úlohy, i bez bronzu. Počítá se i chyba v úloze s číslem.
- Do statistiky se počítá každá odpověď, protože každá úloha je nová.
- Rozdělaná lekce se ukládá ve stejném tvaru, řada proto vydrží obnovení stránky.

Nové téma v Přijímačkách, které má v některém druhu úlohy výběr, musí uvést obtížnosti ve `streakLevels`. Hlídá to `test/tasks.test.js`.

## Rozhodnutí

- **Řadu určuje `streakLevels` u tématu, ne právě zobrazená úloha.** Tělesa střídají výběr a číslo. Pravidlo by se jinak změnilo uprostřed lekce.
- **Nabídky jsou souměrné, nelosují se znovu, dokud správná možnost není uprostřed.** Opakované losování by napovědělo opačně: prostřední možnost by byla vždy chybná.
- **U času není prostřední možnost nikdy správná.** Je to v pořádku, úvaha o polovině ji vždy vyloučí.
- **Rozdíl u času je aspoň 15 minut a kratší část aspoň 40.** Při menším rozdílu se na stejnou stranu od poloviny dvě možnosti nevejdou, při kratší části by pátá možnost mohla vyjít nulová nebo záporná.
- **Vzdálená hodnota součtu v grafu se liší aspoň o 30.** Zaokrouhlení pěti počtů na desítky udělá chybu menší než 30, odhad proto nikdy nevede k chybnému závěru.
- **Hodiny výběr mají, řadu ne.** Pravidlo platí jen pro Přijímačky.

Přijatá rizika:

- **U času i pohledů jde po vyloučení tipovat jednu ze dvou možností.** Tři správné v řadě takový tip výrazně prodlouží a u těles má polovina úloh číselnou odpověď.
- **Číslo v tvrzení o grafu trochu napoví,** třeba nízká hodnota bývá překročená. Trefit všechna tři tvrzení třikrát po sobě se tím dítěti nevyplatí.
- **Lekce může být dlouhá a bronz těžší.** Průběh to hned ukáže a téma jde kdykoli přeskočit.
- **Statistika napoprvé klesne,** dosud obsahovala i trefené tipy. Drží se posledních 12 pokusů, sama se vyrovná.
- **Pohled se losuje déle,** na vytíženém počítači nejvýš kolem 2 s. Na mobilu to změřené není. Losuje se jen jedna úloha při zobrazení.

Při revizi se zaměřte na `drawView` v `js/tasks/cube-solids.js`, `drawParameters` v `js/tasks/time-word-problem.js` a `answerLesson` v `js/lesson.js`.

## Ověření

- Které lekce řadu mají a že ostatní témata a Hodiny ne.
- Chyba po dvou správných s bronzem i bez něj: průběh se vrátí na nulu, přijde jiná úloha, hvězda i statistika odpovídají.
- Obnovení stránky uprostřed řady i po chybě, zobrazená úloha zůstane stejná.
- Lekce rozdělaná před vydáním začne znovu.
- V tématu bez řady se chybná úloha bez bronzu vrátí a splněné zůstanou.
- Počítání číslic má místo výběru pole a uzná správné číslo.

## Poznámky

- V lekcích s řadou neplatí pravidla chyby a statistiky z [[lek-414-odmeny]]. Jinde platí dál.
- Ze scénářů LEK-385 neplatí `digit-counting 2 all`, čeká výběr. Nahrazuje ho scénář vedle tohoto dokumentu.
- `PARAMETERS_VERSION` je 4. Lekce rozdělaná v den vydání proto začne jednou znovu, i v Hodinách.
