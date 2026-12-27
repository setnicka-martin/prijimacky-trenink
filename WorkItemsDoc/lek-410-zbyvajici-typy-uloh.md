# LEK-410 - Zbývající typy úloh z matematiky

**Souvislost:** [[lek-382-lekce]], [[lek-385-druhy-uloh]], [[lek-398-preskoceni-a-dokonceni-lekce]], [[lek-401-statistika]]

> Modul Přijímačky má pět nových témat: Částky z mincí, Přímá úměrnost, Obvody, Nejmenší počet a Tělesa z krychliček. Trénink tak pokrývá všechny úlohy zkušebního testu kromě rýsování. Obrazovky, pravidla hvězd ani uložený postup se nemění.

## Problém

První verze pět typů úloh z testu vynechala, dítě je v aplikaci nemělo jak trénovat.

## Řešení

### Generátory úloh

| Téma | Lehká | Střední | Úroveň zkoušky |
|---|---|---|---|
| Částky z mincí | obsah kasičky; nejmenší a největší vytažená částka | nejméně mincí na částku; počet různých částek ze dvou mincí | částky, které vytáhnout nejde; počet způsobů placení |
| Přímá úměrnost | cena jiného počtu kusů; počet kusů za částku | suroviny a porce; cena za část kilogramu | cena za gramy a gramy za částku; totéž z ceny balení |
| Obvody | obvod obdélníku; strana pravidelného obrazce | strana z obvodu; obdélník s výřezem | čtverec s přilepenými trojúhelníky; čtverec rozstřižený na pruhy |
| Nejmenší počet | počet krabic; stejný počet dvou věcí z celých balení | body na daný počet samolepek; kuličky se stejným zbytkem | dvě pravidla výměny; nejlevnější nákup |
| Tělesa z krychliček | počet krychliček; pohled shora nebo zepředu | doplnění do kvádru; pohled zepředu nebo zprava | těleso, které návodu neodpovídá; těleso, které odpovídá |

- `createGenerator` v `js/tasks/helpers.js` udělá z tabulky druhů dvojici `drawParameters` a `build`. Používá ho všech pět nových témat.
- Krychlička je trojice souřadnic a těleso jejich seznam. Obrázek je SVG v šikmém promítání, bližší krychličky překreslí vzdálenější.

### Lekce

`PARAMETERS_VERSION` je 2.

## Rozhodnutí

- **Každá obtížnost má dva druhy zadání.** S jediným by se dítě učilo postup, ne téma. Třetí jde doplnit později jedním řádkem v tabulce a dvojicí funkcí.
- **U částek, které vytáhnout nejde, se úloha ptá na jejich počet, nejmenší a největší.** Zkouška chce výčet, ten by ale potřeboval nový druh otázky. Prostřední částky aplikace nezkontroluje, postup řešení je vypíše všechny.
- **Tělesa se kreslí z vylosovaných souřadnic.** Pevná sada obrázků by potřebovala stejné kreslení a úlohy by brzy došly.
- **Chybné těleso se liší nejdelší řadou nebo počtem krychliček s jedinou sousední.** Otočení tyto údaje nemění, rozdíl je proto skutečný a postup ho popíše slovy. Zrcadlový obraz se nepoužívá, slovy by vysvětlit nešel.
- **Z každé krychličky slepeného tělesa je vidět aspoň polovina některé stěny.** Zkouší se 100 bodů na stěnu, s méně body prošly i skoro zakryté krychličky. Losování je proto pomalejší, na počítači do 0,1 s. Na mobilu změřené není, losuje se ale jen jedna úloha při zobrazení.
- **Sloupce staveb na podložce dozadu a doleva neklesají.** Žádný tak není schovaný a počet krychliček je jednoznačný.
- **`KINDS` ve starších dvou generátorech zůstává.** Přechod na `createGenerator` by jen přepsal hotové soubory, úlohy by zůstaly stejné.
- **Nová témata jsou na konci seznamu.** Pořadí určuje karty i `Další lekci`, dosavadní témata zůstala na svých místech.
- **Verze parametrů se zvýšila, i když se starší úlohy nezměnily.** Test otisku hlásí i přidané téma a přepsat jen otisk pravidlo z [[lek-398-preskoceni-a-dokonceni-lekce]] nedovoluje.

Při revizi se zaměřte na znění postupů a na losování slepených těles.

## Ověření

- Úlohy s čísly ze zkušebního testu dávají výsledky podle klíče. U těles klíč čísly ověřit nejde, místo toho se porovnávají ve všech 24 otočeních a správné je právě jedno.
- Odpovědi všech druhů souhlasí s nezávislým přepočtem a v každé obtížnosti se vylosují oba druhy.
- Tvary slov odpovídají počtu a ceny od tisíce mají mezeru.
- Postup u způsobů placení odděluje možné počty mincí od počtu způsobů: „může být 0 nebo 2, to jsou 2 způsoby“.
- Výřez uprostřed strany obdélníku má na obrázku po obou stranách stejný zbytek.
- Viditelnost krychliček potvrdí jiný výpočet, než má generátor. Obrázky nepřesahují výřez a v nabídce mají stejné měřítko.
- Každý z 30 druhů s nejdelším textem se vejde na šířku mobilu i počítače, výpočty se nelámou uprostřed a správná odpověď se uzná.
- Dítě, které má všude bronz: hvězdy i mince zůstanou, výběr obtížnosti vysvětlí, proč stříbro čeká, a `Další lekce` otevře Částky z mincí v lehké obtížnosti.
- Rozdělaná lekce se přenese souborem. Úloha, která nejde sestavit, se zahodí i při stejné verzi parametrů.

## Poznámky

- Dítěti s dosavadním postupem nic nezmizí, vyšší barvy starších témat ale počkají, až je nová témata doženou.
- Lekce rozdělaná v den vydání začne jednou znovu.
- Dva scénáře k [[lek-398-preskoceni-a-dokonceni-lekce]] mají napevno verzi parametrů 1: přenos rozdělané lekce souborem a úloha, která nejde sestavit. Nahrazují je scénáře k tomuto dokumentu.
- Nepokryté zůstává rýsování.
