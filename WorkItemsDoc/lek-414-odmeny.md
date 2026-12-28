# LEK-414 - Odměny vedou k Další lekci

**Souvislost:** [[lek-382-lekce]], [[lek-397-penize-za-lekce-a-satnik]], [[lek-398-preskoceni-a-dokonceni-lekce]], [[lek-412-preskocit-hned]], [[lek-418-pruvodce]]

> Lekce, která zvýší hvězdu, je nově výzva a vynese 10 mincí a k tomu mince za každou získanou hvězdu. Ostatní lekce vynesou 5. Mění se i pravidla pro vyšší barvy, chybu v úloze a přeskočení, aby odměna vedla dítě k tomu, co ještě neumí.

## Problém

Opakování lehké lekce vynášelo stejných 10 mincí jako nová lekce, dítěti se proto vyplácelo cvičit dokola to, co už umí. Kolik která lekce vynese, navíc předem nevidělo.

## Řešení

### Odměny a výzvy

- Hvězdu jde zvýšit, když je obtížnost odemčená, uplynul odstup a žádná hvězda v žádném tématu ani obtížnosti nemá nižší barvu.
- Výzva vynese 10 mincí a za každou hvězdu 10 (bronz), 20 (stříbro) nebo 30 (zlato), i za lehčí obtížnosti, které těžší lekce potvrdí.
- Odměnu ukazuje karta tématu, obtížnost i tlačítko `Další lekce`. Výzvy mají zlatý okraj.
- `Další lekce` nabízí první výzvu, lehké obtížnosti napřed. Když žádná není, losuje jako dosud.

### Průběh lekce

- Bez bronzu se chybná úloha vrací, dokud není správně. S bronzem místo ní přijde nová, lekce tak končí třemi úlohami správně napoprvé.
- Dokončená výzva dá hvězdu i po chybách, nic se neodkládá na zítřek.
- Průvodce po chybě vysvětluje vždy chybnou úlohu a na konec lekce dá podobnou, i s bronzem.
- Po přeskočení se ukáže obrazovka s radou a `Další lekcí`. U tématu s průvodcem jde průvodce spustit rovnou z ní.

### Uložený postup

- Rozdělaná lekce si ukládá `starMoney`, slíbené mince za hvězdy. Dítě nedostane méně, než vidělo, ani přes půlnoc nebo po změně v druhém okně.
- Lekce, která zvýší hvězdu, slib ostatních rozdělaných lekcí téhož tématu zruší. Mince za tyto hvězdy dítě právě dostalo.
- Dosavadní postupy platí. Lekce rozdělaná ve starší verzi slib nemá a řídí se současným stavem.

## Rozhodnutí

- **Slib je jediné číslo a `isNext` zmizel.** Mince za lekci i označení výzvy z něj plynou. Získané hvězdy se řídí skutečným stavem, ne slibem. Ukládat slíbené hvězdy jmenovitě by přidalo údaje a kontroly jen kvůli změnám v druhém okně.
- **Nabídka i výplata používají stejný výpočet, `getOffer`.** Bere nejvyšší částku ze současného stavu, slibu rozdělané lekce a toho, co ukázalo tlačítko. Vyplatit méně, než dítě vidělo, proto nejde.
- **`Další lekce` losuje při zobrazení, ne po klepnutí.** Jinak by spustila jinou lekci, než za kterou ukazuje odměnu.
- **`canRaise` porovnává `<=`, ne `===`.** Téma, které se s rozvrhem hodin už nenabízí, se do nejnižší barvy nepočítá a samo může mít barvu nižší.
- **Řada počítá každou splněnou lekci.** Nezáleží, kudy se k ní dítě dostalo. Řada mince nevynáší, k lehkým lekcím proto neláká.
- **S bronzem se do statistiky počítá každá odpověď.** Každá úloha je tam nová. Kdyby se počítaly jen první tři, další chyby by chyběly a losování by nevědělo, co dítěti nejde.

Přijatá rizika:

- **Mince za tutéž hvězdu dvakrát** jde získat přes dvě okna. Dítě si tím jen přilepší, postup se nepoškodí.
- **Slib vyplacený bez hvězdy** nastane, když se během výzvy vrátí témata bez bronzu, třeba změnou rozvrhu. Hvězdu pak jde získat později znovu za plnou odměnu.
- **Stále přeskakované téma blokuje vyšší barvy všude.** Je to záměr, text u obtížnosti řekne, že nižší barva musí být ve všech tématech a obtížnostech.

Při revizi se zaměřte na `getOffer`, `createNext` a `finishLesson` v `js/app.js` a na `canRaise` a `applyLesson` v `js/progress.js`.

## Ověření

- Odměna výzvy na kartě, tlačítku, u obtížnosti i v připsaných mincích pro všechny barvy, i po chybách.
- Tři hvězdy najednou ve stříbru i zlatu, lehčí lekce potom za 5. Lehčí hvězda nebo těžší obtížnost, která čeká na odstup.
- Lekce bez hvězdy za 5 a stav bez jediné výzvy.
- Zákaz vyšší barvy, jeho text a zachování už získaných hvězd.
- Stejná úloha po chybě bez bronzu, nová s bronzem, chyba v poslední úloze.
- Průvodce po chybě ve všech obtížnostech: řeší chybnou úlohu, na konci přijde podobná, chyba zůstane ve statistice.
- Obrazovka po přeskočení s průvodcem i bez něj, plná odměna za přeskočené téma, přeskočená všechna témata až do rána.
- Slib po změně v druhém okně, po zvýšení odměny během lekce, přes půlnoc a u lekce rozdělané ve starší verzi.
- Zrušení slibu u téhož tématu, zachování u jiného tématu a po lekci bez hvězdy.
- Hodiny: vlastní výzvy, téma skryté rozvrhem, rozvrh zkrácený v druhém okně.
- Dvojí klepnutí a klávesy při přeskočení. Texty a odměny se vejdou na šířku 360 px.

## Poznámky

Co ze starších dokumentů přestalo platit:

- [[lek-382-lekce]]: stříbro a zlato jen za tři správné napoprvé, čekání do zítřka po chybě, vyšší barva v rámci jedné obtížnosti, panel `Jde opakovat na vyšší barvu` a pravidlo řady.
- [[lek-397-penize-za-lekce-a-satnik]]: 10 mincí za každou lekci a mince jen za hvězdu cvičené obtížnosti.
- [[lek-398-preskoceni-a-dokonceni-lekce]]: údaj `isNext` a zvýraznění přeskočené lekce. Zůstává text `Přeskočeno`.
- [[lek-412-preskocit-hned]]: přeskočení rovnou spustí jiné téma, po chybě odloží vyšší barvu, zvýraznění přeskočené obtížnosti.
- [[lek-418-pruvodce]]: podobná úloha přijde v opravném kole. S bronzem opravné kolo není.

Nově neplatí 31 starších scénářů. Co z nich platí dál, převzaly scénáře vedle tohoto dokumentu:

| Scénáře | Počet | Důvod |
|---|---|---|
| LEK-382 | 3 | vyšší barva v rámci jedné obtížnosti, řada po ruční lekci před odstupem |
| LEK-397 | 6 | 10 mincí za každou lekci, mince jen za cvičenou hvězdu, text v závěru, stříbro bez dorovnaných obtížností |
| LEK-401 | 1 | 10 mincí za opakovanou lekci |
| LEK-410 | 1 | text o vyšší barvě |
| LEK-412 | 19 | přeskočení rovnou otevře další téma a po chybě odloží stříbro |
| LEK-418 | 1 | statistika po chybě s bronzem má i čtvrtou úlohu |

Stará verze aplikace otevřená v den vydání může ohlásit, že uložený postup nejde přečíst, když nová verze mezitím lekci rozdělá. Postup zůstane beze změny, stačí obnovit stránku.
