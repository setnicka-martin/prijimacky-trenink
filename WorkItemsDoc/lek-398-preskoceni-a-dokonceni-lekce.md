# LEK-398 - Přeskočení tématu a dokončení přerušené lekce

**Souvislost:** [[lek-382-lekce]], [[lek-390-hodiny-rozvrh-v-zarizeni]]

> Téma, které dítě nezvládá, jde přeskočit a `Další lekce` ho nabídne zase až další den. Rozdělaná lekce se ukládá a týž den v ní jde pokračovat. Platí pro oba moduly, dosavadní postup zůstává platný.

## Problém

Lekce končila, až když byly všechny úlohy správně. Dítě, které téma nezvládalo, z ní mohlo jen odejít, a `Další lekce` mu nabídla totéž. Lekce navíc žila jen v paměti, takže ji zahodil už návrat na přehled.

## Řešení

### Uložený postup

Přibyla dvě nepovinná pole, verze postupu zůstává 2:

```js
stars: { 'grid-area': [{ color: 0, from: null, skipped: '2027-01-10' }, …] },
lessons: [{
  typeId: 'grid-area', level: 0, isNext: true, day: '2027-01-10', parametersVersion: 1,
  queue: [{ parameters: {…}, key: '…' }, null], answered: 1,
}]
```

- `skipped` je den posledního přeskočení dané obtížnosti.
- `day` je den posledního uložení lekce, `isNext` říká, že se lekce počítá do řady vždy.
- `null` ve frontě `queue` je úloha, která se vylosuje až při zobrazení.
- Od třetí odpovědi má lekce i `repairEnd`, počet odpovědí, po kterém končí první opravné kolo.

### Přeskočení

- Tlačítko se ukáže, když po prvním opravném kole zbývá chybná úloha. U tématu, které už má přeskočenou některou obtížnost, je vidět od první úlohy v každé obtížnosti.
- `Další lekce` ten den vynechá celé téma, ručně jde spustit dál. Zvýrazněná je jen přeskočená obtížnost.
- Barva hvězdy ani řada se nezmění. Přeskočení po chybě ale posune vyšší barvu na další den, stejně jako lekce dokončená s chybou.
- Zvýraznění zruší až splnění přeskočené lekce.
- Když jsou dnes přeskočená všechna témata, přehled oznámí, že další lekce bude zítra.

### Rozdělaná lekce

- Ukládá se od první odpovědi, po každé odpovědi a při zobrazení další úlohy. Rozdělaných může být víc.
- Pokračuje v ní totéž tlačítko, které by ji jinak začalo. Přehled a výběr obtížnosti ji ukazují poznámkou.
- Druhý den se nenabízí a smaže se při dalším zápisu lekce.

## Rozhodnutí

- **Při změně parametrů úloh nebo jejich významu zvyš `PARAMETERS_VERSION` v `js/lesson.js` a přepiš číslo i otisk v `test/tasks.test.js`, nikdy jen otisk.** Uložená úloha se sestavuje z parametrů a změněný generátor by z nich mohl bez chyby složit vadné zadání. Lekce s jiným číslem začne znovu. Test ohlásí i pouhou změnu textu, vyšší číslo tehdy nevadí. Riziko, že někdo přepíše jen otisk, omezuje platnost lekce na jediný den.
- **`canBuild` je jen pojistka.** Úloha, která nejde sestavit, by jinak lekci zablokovala. Vadný text nepozná, proto číslo verze nenahrazuje.
- **Vynechává se celé téma, ne jen obtížnost.** Tlačítko slibuje jiná témata, jinak by hned mohla přijít jiná obtížnost téhož.
- **Přeskočení s chybou posouvá vyšší barvu.** Bez toho by obcházelo pravidlo „3 správné napoprvé, jinak další den“. Bronzu se to netýká.
- **`Další lekce` rozdělanou lekci neupřednostňuje.** Lekci, kterou sama začala, zpravidla vybere znovu. Jinou může vybrat, když se mezitím změnil postup nebo když losuje: všechny hvězdy jsou zlaté, nebo každá odemčená lekce s nejnižší barvou čeká na odstup či patří k dnes přeskočenému tématu. Rozdělanou lekci pak připomíná karta.
- **Seznam rozdělaných lekcí, ne jediná.** Odpověď v jiné lekci by první smazala.
- **Nejnižší barva se dál počítá ze všech témat**, i přeskočených. Přeskočením tak nejde získat vyšší barvu mimo pořadí.
- **„Dnes“ je rovnost dat.** Datum v budoucnosti ze špatně nastavených hodin proto téma nezablokuje.
- **Tlačítko `Další lekce` zůstává, i když nic nezbývá.** Přehled otevřený přes půlnoc by jinak ráno neměl čím pokračovat.
- **Výběr obtížnosti před spuštěním znovu načte postup.** Starší okno by jinak přepsalo lekci rozdělanou v jiném.
- **Změna rozvrhu hodin rozdělanou úlohu nezmění**, její parametry obsahují čas i možnosti. Téma, které se s rozvrhem nenabízí, skryje i rozdělanou lekci.

Při revizi se zaměřte na `chooseNext` v `js/lesson.js` a na `startLesson`, `keepUnfinished` a `createSkipButton` v `js/app.js`.

## Ověření

- Tlačítko se neukáže před koncem prvního opravného kola; po přeskočení přijde jiné téma a řada se nezmění.
- Další den začne přeskočená lekce od začátku, splnění zvýraznění zruší.
- Přeskočení s chybou odloží stříbro na další den, bez chyby ho jde získat týž den.
- Po splnění jedné ze dvou přeskočených obtížností zůstane téma ten den vynechané.
- Přeskočená všechna témata, i s přehledem otevřeným přes půlnoc.
- Obnovení stránky na výsledku i na zadání vede ke stejné úloze a chybu neobejde.
- Dvě rozdělané lekce, změna dne, nahlédnutí bez odpovědi.
- Přenos rozdělané lekce souborem, neplatný tvar se odmítne.
- Dvě okna: pokračování v lekci z druhého okna, přeskočení nepřepíše postup načtený v druhém.
- Jiná verze parametrů a úloha, která nejde sestavit: lekce začne znovu.
- Ručně začatá lekce dokončená přes `Další lekce` prodlouží řadu.
- Hodiny: přeskočení, dokončení po změně rozvrhu, skryté téma.

## Poznámky

- V `lek-382-lekce.spec.js` přestaly platit 2 scénáře „lekce opuštěná … nic nezmění a nová začíná od začátku“. Zpětně se neopravují, nahrazují je scénáře k tomuto dokumentu.
- Když je tatáž rozdělaná lekce otevřená ve dvou oknech, platí poslední zápis. Po dokončení v jednom ji druhé může znovu uložit, hvězdy ani řada se tím nepoškodí.
- Přeskočenou obtížnost, jejíž hvězdu potvrdila těžší, přehled zvýrazňuje dál, dokud ji dítě nesplní.
