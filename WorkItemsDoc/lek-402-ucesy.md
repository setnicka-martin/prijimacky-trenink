# LEK-402 - Účesy v šatníku

**Souvislost:** [[lek-397-penize-za-lekce-a-satnik]]

> Dítě si v šatníku vybírá účes postavy: dva dosavadní má zdarma, 8 nových kupuje za mince. Platí pro oba moduly, dosavadní postup zůstává platný a postava v něm vypadá stejně.

## Problém

Postava měla účes pevně podle toho, jestli je to holka, nebo kluk. Měnit šla jen barva vlasů.

## Řešení

### Ceník

| Účes | `id` | Cena |
|---|---|---|
| Dlouhé vlasy | `long` | zdarma, začíná s ním holka |
| Krátké vlasy | `short` | zdarma, začíná s ním kluk |
| Patka na stranu | `side-fringe` | 40 |
| Dlouhé s pěšinkou | `long-side` | 50 |
| Vyčesané dozadu | `swept-back` | 60 |
| Rozcuchané vlasy | `messy` | 70 |
| Vyholený bok a ofina | `shaved-fringe` | 90 |
| Vyholený bok a kudrny | `shaved-curls` | 110 |
| Číro | `mohawk` | 160 |
| Velké afro | `afro` | 220 |

Nové účesy stojí dohromady 800 mincí, celý šatník 3 290. Při jedné lekci denně ho dítě bez hvězd vykoupí za 194 až 209 dní místo 114 až 129 (medián simulace, 80 a 50 % lekcí napoprvé bez chyby).

### Uložený postup

```js
wardrobe: { figure: 'girl', hairColor: 'red', owned: ['cap', 'mohawk'], worn: { head: 'cap', hair: 'mohawk' } },
```

- Vybraný účes je ve `worn.hair`, koupený v `owned`. Účesy zdarma se do `owned` neukládají, poznají se podle ceny 0.
- Chybějící nebo neznámý účes znamená ten, se kterým postava začíná. Postava tak nikdy není bez vlasů.
- Verze postupu zůstává 2 a jeho kontrola se nemění.

### Kresba

Účes má tři vrstvy:

| Vrstva | Obsah | Kdy se kreslí |
|---|---|---|
| `back` | za tělem, mimo šířku čepice až od úrovně lemu dolů | vždy |
| `front` | nad čelem nejvýš po obrys `CROWN` | vždy |
| `top` | celý vysoký tvar včetně části přes `CROWN`, u nízkých účesů prázdný | bez věci na hlavě a pod Korunou |

Pod čepicí tak zbude z číra vyholená hlava a z afra kudrny pod lemem.

### Chování v šatníku

- Záložka `Účesy` je za `Na hlavu`. Nákup je stejný jako u ostatních věcí.
- Účes zdarma nebo koupený má pod názvem `Vybrat`, ten na postavě `Vybráno`. Sundat nejde, klepnutí na `Vybráno` nic neuloží.
- Vybraný účes zůstane po změně barvy vlasů i postavy a výběr postavy ho ukazuje na všech obrázcích. Bez výběru má každá postava svůj počáteční.

## Rozhodnutí

- **Nové účesy jsou za mince, dva dosavadní zdarma.** Jsou dalším cílem, na který jde šetřit, a k počátečnímu vzhledu se dítě vždy může vrátit.
- **Všechny účesy jsou pro holku i kluka.** Postavy mají stejnou hlavu, omezení by jen ubíralo výběr.
- **Vybraný účes po změně postavy zůstane,** stejně jako oblečení. Holka a kluk se liší jen počátečním účesem, takže s vybraným účesem jsou ve výběru postavy dvojice stejných obrázků. Je to přijatý důsledek, ne chyba.
- **Účes je druh věci, ne samostatné pole postupu.** Nákup, uložení, přenos i záložka proto fungují dosavadním kódem. Cenou je výjimka v `createItem`, protože účes nejde sundat.
- **Klepnutí na počáteční účes s `Vybráno` ho neuloží.** Jinak by zůstal i po přepnutí na druhou postavu, i když si ho dítě nevybralo.
- **Vrstva `top` je vidět pod Korunou.** Koruna na vlasy dosedá a nic nekryje, z afra by bez `top` zbyly jen dva chomáče. Každá další věc na hlavu vrstvu skryje. Kdyby vlasy také nekryla, musí přibýt do podmínky `isFlat`.
- **Náhled ukazuje účes na hlavě bez obličeje.** Samotné vlasy by nebylo poznat.

Při revizi se zaměřte na `getHairstyle` a `drawFigure` v `js/wardrobe.js` a na `createItem` a `wear` v `js/app.js`.

## Ověření

- Nekoupený účes se jen vybere a postava se nezmění. Po koupi ubudou mince a účes je na postavě i po obnovení stránky.
- Když mince nestačí, tlačítko je neaktivní a ukazuje, kolik chybí.
- Vybraný účes nejde sundat. Účes zdarma jde vybrat bez mincí a koupené účesy zůstanou.
- Bez výběru má každá postava svůj počáteční účes a klepnutí na něj nic neuloží.
- Vybraný účes zůstane po změně barvy i postavy a výběr postavy ho ukazuje.
- S neznámým účesem má postava svůj počáteční a postup se nezmění.
- Přenos souborem zachová koupený i vybraný účes.
- Účes, který mezitím z postupu zmizel v jiném okně, nejde nasadit.
- Na šířce 360 px stránka nepřetéká do strany.
- Nad lemem čepic nevyčnívají vlasy u žádného účesu. Postava bez vybraného účesu se kreslí stejně jako dřív.

## Poznámky

- Porovnání postupů před nahrazením počítá do věcí v šatníku i koupené účesy.
- Dosud otevřená stará verze aplikace vybraný účes nenakreslí, v postupu ho ale zachová.
