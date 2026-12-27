# LEK-412 - Přeskočení tématu hned od první úlohy

**Souvislost:** [[lek-398-preskoceni-a-dokonceni-lekce]]

> Téma jde přeskočit u každé úlohy, už od první a bez odpovědi. Co přeskočení zapíše a kdy se téma vrátí, se nemění. Platí pro oba moduly, dosavadní postup zůstává platný.

## Problém

Tlačítko přeskočení se u nového tématu ukázalo až po prvním opravném kole. Dítě muselo odpovědět nejméně čtyřikrát, než smělo téma odložit.

## Řešení

- Tlačítko `Teď přeskočit, chci jiné téma` je pod každou úlohou i pod jejím výsledkem, dokud lekce není splněná.
- Přeskočení bez odpovědi zapíše jen datum `skipped`. Hvězda, řada, mince ani statistika se nezmění.
- Tlačítko začne reagovat 500 ms po zobrazení (`SKIP_DELAY` v `js/app.js`).

Z dokumentu [[lek-398-preskoceni-a-dokonceni-lekce]] tím přestala platit podmínka, kdy se tlačítko ukáže, a pole `repairEnd` v rozdělané lekci. Lekce, která ho má uložené, jde normálně dokončit.

## Rozhodnutí

- **Prodleva chrání před dvojím klepnutím.** Další úloha má tlačítko na stejném místě, druhé klepnutí by přeskočilo i ji. Prodleva zachytí i druhé klepnutí po `Zkontrolovat` a `Další úloha`.
- **Prodleva běží od zobrazení tlačítka, ne od posledního přeskočení.** Jinak by nechránila po ostatních tlačítkách.
- **Měří se čas klepnutí (`event.timeStamp`), ne jeho zpracování.** Klepnutí, které čekalo na pomalé vykreslení, se tak také ignoruje.
- **Počítadlo kliknutí z prohlížeče nestačí.** Dvojí dotyk po 400 ms hlásí jako dvě samostatná klepnutí.
- **Přeskočení se nepotvrzuje.** Téma jde týž den spustit z přehledu, ztratí se jen rozdělaná lekce.

Při revizi se zaměřte na `createSkipButton` v `js/app.js`.

## Ověření

- První úloha bez odpovědi: zapíše se jen datum a přijde jiné téma.
- Tlačítko je na každém zadání i výsledku, na závěru lekce ne.
- Dvojklik, dvojí dotyk a klepnutí 499 ms po zobrazení další téma nepřeskočí, po 500 ms ano.
- Druhé klepnutí po `Zkontrolovat` a `Další úloha` téma nepřeskočí.
- Enter i mezerník dvakrát za sebou nebo podržené přeskočí jen jedno téma.
- Stříbro jde po přeskočení bez chyby získat týž den, po chybě až další den.
- Přeskočená všechna témata, ruční spuštění týž den a nový den.
- Přeskočené téma `Další lekce` vynechá ve všech obtížnostech, zvýrazněná je jen ta přeskočená. Po splnění týž den ho zase nabídne.
- Těžší obtížnost potvrdí hvězdu přeskočené lekce, zvýraznění zůstane do jejího splnění.
- Přeskočení mince ani počet lekcí nezmění, první pokusy se zapíší.
- Obnovení stránky v opravném kole a lekce uložená s `repairEnd`.
- Přeskočení nepřepíše postup načtený v druhém okně.
- Všechna skutečná témata obou modulů: tlačítko je hned a stránka se neposouvá vodorovně.
- Hodiny: přeskočení po chybě, dokončení po změně rozvrhu, skryté téma.

## Poznámky

- Stříbro v dané obtížnosti jde získat, až mají bronz všechna témata. Odložené téma ho proto brzdí i ostatním.
- Pomalejší dvojí klepnutí než 500 ms nejde odlišit od záměru.
- Scénáře, které přeskakují, musí před klepnutím posunout čas o 500 ms.
- Starší scénáře hledají původní název tlačítka, proto jich 11 neplatí. Zpětně se neopravují, co z nich platí, převzaly scénáře k tomuto dokumentu:
  - `lek-397-penize-za-lekce-a-satnik.spec.js` (1): přeskočená lekce mince nezmění;
  - `lek-401-statistika.spec.js` (1): přeskočená lekce zapíše první pokusy;
  - `lek-398-preskoceni-a-dokonceni-lekce.spec.js` (9): přeskočená všechna témata; přeskočené téma vynechá `Další lekce` ve všech obtížnostech; zavření v opravném kole (výsledek i zadání); přeskočení zachová postup z druhého okna; hodiny; přeskočení po prvním opravném kole; vyšší barva po přeskočení lekce (s chybou i bez chyby).
- Scénáře „hodiny“ a „přeskočení po prvním opravném kole“ čekají i zrušenou podmínku zobrazení. Poslední tři jmenované neplatily už dřív, čekají text o hvězdě zrušený v [[lek-397-penize-za-lekce-a-satnik]].
