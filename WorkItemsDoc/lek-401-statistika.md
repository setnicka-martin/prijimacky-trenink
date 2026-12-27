# LEK-401 - Statistika úloh napoprvé, počet lekcí a vážený výběr Další lekce

**Souvislost:** [[lek-382-lekce]], [[lek-397-penize-za-lekce-a-satnik]], [[lek-398-preskoceni-a-dokonceni-lekce]]

> U každého tématu a obtížnosti je vidět počet splněných lekcí a kolik z posledních 12 úloh bylo správně napoprvé. Když `Další lekce` losuje, vybírá častěji lekce s více chybami. Platí pro oba moduly, dosavadní postup zůstává platný.

## Problém

Aplikace neukládala správnost odpovědí ani počet lekcí tématu. Hvězdy ukazují jen to, co dítě získalo, a když jsou všechny zlaté, slabé téma od silného nerozliší. `Další lekce` pak losovala rovnoměrně.

## Řešení

### Uložený postup

Přibyla dvě nepovinná pole, verze postupu zůstává 2:

```js
firstAttempts: { 'grid-area': [[true, false, true], [], []] },
finishedLessons: { 'grid-area': [1, 0, 0] },
```

Obě mají pro každé téma tři položky podle obtížnosti. Výsledků je nejvýš 12, nejnovější je na konci. Soubor s delším seznamem se odmítne.

### Co se počítá

- Výsledek prvního pokusu každé úlohy, i v lekci, kterou dítě přeskočí nebo nedokončí.
- Každá dokončená lekce, i s opravenými chybami, jen v obtížnosti, kterou cvičila.

### Výběr další lekce

Lekce s nejnižší barvou, která je na řadě, má přednost jako dosud. Teprve když žádná není, losuje se s váhou 1 + počet chyb v uložených výsledcích, lekce bez výsledků má váhu 4. Okruh losovaných lekcí se nezměnil.

### Zobrazení

- Karta tématu má řádek jen u obtížností, ve kterých dítě něco dělalo.
- Nabídka obtížností ukazuje počet vždy, i `0 lekcí`.

## Rozhodnutí

- **Jen první pokus.** V opravném kole dítě už vidělo postup i výsledek. Prvních `LESSON_SIZE` odpovědí lekce jsou právě první pokusy, proto stačí podmínka na `lesson.answered`.
- **Jen posledních 12, tedy asi 4 lekce.** Dlouhodobý součet by nesl chyby z prvních dnů navždy a zlepšení by se neprojevilo.
- **Losuje se, nevybírá se vždy nejslabší lekce.** V simulaci dostala jediná lekce 29 z 60 a většina ostatních se už nevrátila. S váhami přichází slabé téma asi 2× častěji a ostatní se dál střídají. Daní je, že za 60 lekcí zůstane nevybraných asi 5 z 24 lekcí, dříve 2.
- **Lekce bez výsledků má váhu 4, ne 1.** Odpovídá lekci se 3 chybami. S váhou 1 by nehraná slabá lekce zapadla za lekcemi, které už chyby nasbíraly.
- **Seznam s opakovanými položkami místo losování podle vah.** Váhy jsou malá celá čísla, seznam má nejvýš 24 × 13 položek a stačí dosavadní `pick`.
- **Počet lekcí výběr neovlivňuje, jen se zobrazuje.** K málo cvičené lekci se dítě vrátí samo.
- **Počítá se od nuly.** Starší postup počty lekcí po tématech neobsahuje a odhad by byl nepřesný. Dítě proto může mít hvězdy a `0 lekcí`.
- **Splněná lekce znamená totéž co u mincí.** Obojí se připisuje ve `finishLesson` jedním uložením, obnovení stránky proto nic nezapočte dvakrát.
- **`2 z 3` místo procent.** Ze tří odpovědí procento nic spolehlivého neříká.

Při revizi se zaměřte na `chooseNext` v `js/lesson.js` a na pořadí zápisu v `showResult` a `finishLesson` v `js/app.js`.

## Ověření

- Lekce s chybami a opravami uloží tři výsledky a přidá jednu lekci a mince jednou.
- Obnovení stránky po odpovědi, na zadání i na závěru lekce nic nezapíše dvakrát.
- Přeskočená lekce ukáže výsledky a `0 lekcí`.
- Po 5 lekcích zůstane 12 posledních výsledků a počet 5.
- Těžší obtížnost, která potvrdí lehčí hvězdu, zvýší jen svůj počet.
- Vše zlaté: losování vybírá slabou lekci podle její váhy, počet lekcí ho nezmění.
- Losování nevybere přeskočené téma ani lekci, která by hvězdu zvýšila, ani s nejvíce chybami.
- Dosavadní postup bez nových polí, přenos souborem, odmítnutí neplatného tvaru.
- Dvě okna si výsledky ani počty nepřepíšou.
- Hodiny zapisují do svého postupu, Přijímačky se nezmění.
- Trojciferné počty se na mobilu vejdou na řádek.

## Poznámky

- Tatáž rozdělaná lekce dokončená ve dvou oknech se započte dvakrát, stejně jako v řadě dnů.
- Těžší obtížnosti se losují častěji než lehčí, protože v nich bývá víc chyb. Při přípravě na zkoušku to nevadí.
- Druhy zadání uvnitř tématu se nerozlišují, mají je jen dvě témata.
