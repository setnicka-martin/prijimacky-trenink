# LEK-430 - Rýsování po krocích

**Souvislost:** [[lek-418-pruvodce]], [[lek-429-tri-v-rade]], [[lek-414-odmeny]], [[lek-410-zbyvajici-typy-uloh]]

> Přijímačky mají 14. téma `Rýsování`: dítě projde konstrukci po krocích, u každého určí, co narýsovat, prohlédne si náhled a potvrdí ho. Obrazovka kroků je společná s průvodcem Společné práce, jeho chování se nemění. Správně je jen konstrukce bez jediné chyby.

## Problém

Konstrukce jsou v přijímacím testu za 6 bodů a trénink je neměl. Běžná úloha s otázkami na ně nestačí: ukáže všechny kroky najednou a pozdější otázka prozradí odpověď na dřívější.

## Řešení

### Zadání

| Obtížnost | `kind` | Konstrukce | Co se liší |
|---|---|---|---|
| Lehká | `triangle` | trojúhelník ze tří stran | výběr z hotových vět, dítě píše poloměry |
| | `rectangle` | obdélník ze dvou stran | výběr z hotových vět, dítě píše poloměr |
| Střední | `equilateralSide` | rovnostranný trojúhelník, dva vrcholy | začíná kružnicemi |
| | `equilateralMiddle` | rovnostranný trojúhelník, vrchol a střed strany | nejdřív druhý konec strany, nebo osa |
| | `squareSide` | čtverec, strana na přímce a vrchol | začít jde kolmicí i rovnoběžkou, vyjdou dva čtverce |
| | `squareDiagonal` | čtverec, úhlopříčka na přímce a vrchol | nejdřív střed, potom jedna kružnice |
| Úroveň zkoušky | `rectanglePoint` | obdélník podle bodu a dvou přímek | kružnice a výběr průsečíku |
| | `rectangleVertex` | obdélník, vrchol a dvě přímky | bez kružnice, začít jde dvěma způsoby |
| | `triangleDouble` | trojúhelník se dvěma řešeními | přímka přes střed strany |
| | `triangleRight` | trojúhelník s pravým úhlem u C | začít jde vrcholem C i přímkou, na které leží B |

Losují se i délky, natočení a písmena.

### Skládání věty

- Ve střední obtížnosti a na úrovni zkoušky dítě skládá větu ze slov. Nástroje jsou čtyři: kružnice, kolmice, rovnoběžka a přímka dvěma body.
- Uzná se každá čára, která vede některým z hledaných bodů. Bod je nalezený, když jím vedou dvě čáry.
- Strana mezi dvěma známými body se nehodnotí. Místo náhledu se napíše, že hledaný bod nenajde.

### Náhled a chyba

- Náhled nic neprozradí a jde měnit bez omezení. Vyhodnotí ho až `Zkontrolovat`.
- Po první chybě se čára ukáže červeně a text vysvětlí proč. Vybere-li dítě správný bod i s nevyhovujícím, zčervená jen ten nevyhovující. Po druhé chybné větě v kroku aplikace ukáže správnou, po druhém chybném čísle správný výsledek.

### Výsledek

- První chyba se zapíše hned, odchodem se jí dítě nevyhne. Další chyby v téže konstrukci už nic nemění.
- Lekce končí třemi konstrukcemi bez chyby v řadě, ve všech obtížnostech. Po chybě přijde vždy nová, i bez bronzu.
- Do statistiky se počítá každá konstrukce, protože každá je nová.

### Kontrola obrázků

`test/construction.test.js` měří hotové obrázky, ne výpočet v generátoru:

- délky odpovídají číslům a hotová konstrukce splňuje zadání;
- náhled každé složitelné věty ukazuje, co věta říká;
- uznaná čára vede hledaným bodem, neuznaná je dost daleko od všech bodů, které teprve vyjdou;
- strana mezi známými body není chyba;
- popisky se nepřekrývají a texty jsou česky správně.

## Jak přidat další téma řešené po krocích

`build` vrátí `getStep(history)` a prázdné `questions` a `solution`. `history` obsahuje složené věty (`words`), za ostatní kroky `undefined`. Na konci vrátí `getStep` jen `donePicture`, jinak krok:

| Pole | Význam |
|---|---|
| `question`, `picture`, `position` | otázka, obrázek a text nad krokem s jeho pořadím |
| `known` | dvojice název a hodnota pro řádek hotového kroku, u složené věty ji nese výsledek `draw` |
| `choices` | volby `{ text, reason, preview, picture }`, první je správná a `picture` mají jen chybné |
| `tools`, `draw(words)`, `help` | nástroje, ze kterých se skládá věta, její výsledek ve tvaru volby a správná věta. `draw` vrátí `null`, když větu nejde narýsovat, a `note`, když se nevyhodnotí |
| `calculations` | čísla k vyplnění `{ label, result, answer, picture }`, samostatně nebo po správné volbě, jinak prázdné pole |

Krok má `choices`, `tools`, nebo jen `calculations`. Má-li některý krok výběr, téma uvádí `streakLevels`; `test/tasks.test.js` ho hledá i v krocích. Obsah kroků společný test nekontroluje, musí to dělat vlastní test tématu. Společný scénář `e2e/all-types.spec.js` téma jen zobrazí: přidej tam jeho `id` do podmínky u `construction` a odpovědi projdi vlastním scénářem.

## Rozhodnutí

- **Obrazovka je společná s průvodcem, kroky ne.** Dvě skoro stejné obrazovky by znamenaly dělat každou opravu dvakrát. Průvodce má ale kroky pevné, rýsování je počítá z rozdělané konstrukce.
- **Porovnává se narýsovaná čára, ne slova.** Tutéž čáru jde popsat víc způsoby a začít jde na víc místech. Pevný seznam správných vět nebo pevné pořadí by správný postup hodnotily jako chybu.
- **`finishTask` se volá jednou za úlohu, po správné odpovědi hned po `recordAnswer`.** Druhé volání by lekci započítalo dvakrát. U poslední úlohy je fronta prázdná a odpověď uloží až `finishTask`. Po chybě ukládá `recordAnswer` sám, výsledek proto může přijít až na konci konstrukce.
- **Losování vynechává některé velikosti.** Nesprávná čára by při nich vedla hledaným bodem jen shodou čísel a uznala by se.
- **Rozdělaná konstrukce se neukládá.** Vyžadovala by nový tvar uložené lekce i přenosu souborem a ušetřila by jen několik kroků. Po zavření bez chyby začne tatáž úloha znovu od prvního kroku. Po chybě zůstane chyba zapsaná, řada je na nule a přijde jiná konstrukce.
- **Tažením prstem ani myší se nerýsuje.** Trénuje se volba postupu, přesnost je potřeba cvičit na papíře.
- **Téma nemá `Ukaž mi, jak na to`.** Úloha sama vede po krocích a každou chybu vysvětlí.
- **Otázka na tři body říká `body` místo `vrcholy`.** Delší by se na úzkém telefonu zalomila a náhled by nebyl vidět spolu se `Zkontrolovat`.

Přijatá rizika:

- **Postup zadání si jde zapamatovat.** Losovaná písmena a skládání věty nutí převést ho pokaždé na jiné zadání, a to už je znalost.
- **Úlohu jde projít hádáním,** u nejsnazšího zadání ve střední obtížnosti jednou z 36 pokusů, na úrovni zkoušky jednou ze 136. Tři správné v řadě takový tip nevyplatí.
- **Nároky jsou vysoké i na bronz** a vyšší barvy ostatních témat na rýsování počkají. Překlep opraví náhled, řada vydrží do konce dne a téma jde kdykoli přeskočit.
- **Věta chce víc klepnutí než hotová volba,** nejméně pět na krok.

Při revizi se zaměřte na `createDrawingStep` v `js/tasks/construction.js` a na `showSteps`, `recordAnswer` a `finishTask` v `js/app.js`.

## Ověření

- Každé z deseti zadání bez chyby i s chybou v každém kroku, kde ji jde udělat: chybná konstrukce je jedna chybná odpověď.
- Náhled a `Zkontrolovat` jsou vidět najednou, u zadání s nejvyšším obrázkem i na okně 360 × 640.
- Jiné správné pořadí, čára k pozdějšímu vrcholu, čára, která už v obrázku je, a strana mezi známými body.
- Druhá chyba ve větě i v čísle ukáže správnou odpověď a jde pokračovat.
- Chyba po dvou správných s bronzem i bez něj: průběh spadne na nulu, přijde jiná konstrukce a hvězda se nezmění.
- Odchod a přeskočení po chybě, odchod bez chyby.
- Dvojí klepnutí nevyhodnotí náhled a nepřeskočí výsledek ani závěr lekce.
- Průvodce Společné práce funguje jako dřív a jeho koncové tlačítko je vidět bez posouvání.
- Na skutečném telefonu jedna konstrukce na úrovni zkoušky: slova jdou dobře trefit a náhled je vidět spolu se `Zkontrolovat`.

## Poznámky

- `showGuide` z [[lek-418-pruvodce]] se jmenuje `showSteps`, `showResult` je rozdělený na `recordAnswer` a `finishTask`.
- Ze scénářů LEK-429 neplatí `Rýsování: průběh lekce podle toho, zda má řadu`, nahrazují ho scénáře vedle tohoto dokumentu.
- `PARAMETERS_VERSION` je 5. Lekce rozdělaná v den vydání proto začne jednou znovu, i v Hodinách.
