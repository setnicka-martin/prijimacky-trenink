// Šatník: postava, věci s obrázky a cenami. Obrázky jsou vrstvy v jedné soustavě 200 × 256, osa postavy je x = 100.

const LINE = 'stroke="#1d2440" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"';

// Levá polovina obrázku a její zrcadlový odraz. Obě strany postavy i oblečení tak sedí stejně.
const both = half => `${half}<g transform="matrix(-1 0 0 1 200 0)">${half}</g>`;

export const COIN = `<svg aria-hidden="true" viewBox="0 0 24 24"><circle cx="12" cy="12" r="10.2" fill="#f2a900" stroke="#8a5a00" stroke-width="1.6"/><circle cx="12" cy="12" r="7.4" fill="#ffd84d" stroke="#d18f00" stroke-width="1.2"/><path d="M8.6 12.500a3.6 3.6 0 0 1 3.6-3.9" fill="none" stroke="#ffffff" stroke-width="1.8" stroke-linecap="round"/></svg>`;

export const HAIR_COLORS = { blond: '#f2cf63', brown: '#7a4a2b', black: '#3a3542', red: '#d2602a' };

const SKIN = '#f6cda8';

// Všechny účesy mají nad čelem stejný obrys (CROWN), každá věc na hlavu proto sedne na každý z nich.
// Co obrys přesahuje, je ve vrstvě top. Pod čepicí se nekreslí.
const CROWN = 'M55 88C50 21 150 21 145 88';
// Vyholená hlava: kůže a na ní prosvítající vlasy.
const SHAVED = `<path d="${CROWN}L138 74Q100 46 62 74Z" fill="${SKIN}"/><path d="${CROWN}L138 74Q100 46 62 74Z" fill-opacity="0.45"/>`;
const HAIRSTYLES = [
  {
    id: 'long', kind: 'hair', title: 'Dlouhé vlasy', price: 0,
    back: `<path d="${CROWN}L151 148Q100 162 49 148Z"/>`,
    front: `<path d="${CROWN}Q137 66 112 60Q82 64 55 88Z"/>`,
    top: '',
  },
  {
    id: 'short', kind: 'hair', title: 'Krátké vlasy', price: 0,
    back: '',
    front: `<path d="${CROWN}L138 71L126 63L115 70L103 60L91 70L79 62L64 72Z"/>`,
    top: '',
  },
  {
    id: 'side-fringe', kind: 'hair', title: 'Patka na stranu', price: 40,
    back: '',
    front: `<path d="${CROWN}L138 78Q98 82 82 56Q66 60 62 78Z"/>`,
    top: `<path d="M80 57C72 30 92 24 114 25C140 27 148 48 146 78L138 79Q96 82 80 57Z"/>`,
  },
  {
    id: 'long-side', kind: 'hair', title: 'Dlouhé s pěšinkou', price: 50,
    back: `<path d="${CROWN}L162 166Q100 180 38 166Z"/>`,
    front: `<path d="${CROWN}Q144 74 128 74Q92 72 78 50Q72 74 70 116Q60 122 47 120Z"/>`,
    top: '',
  },
  {
    id: 'swept-back', kind: 'hair', title: 'Vyčesané dozadu', price: 60,
    back: '',
    front: `<path d="${CROWN}L139 72Q120 60 100 65Q80 60 61 72Z"/>`,
    top: `<path d="M55 84C48 36 74 12 104 14Q124 14 134 20Q134 26 128 28Q146 32 152 42Q150 48 143 47Q147 60 145 84L139 72Q120 60 100 65Q80 60 61 72Z"/>`,
  },
  {
    id: 'messy', kind: 'hair', title: 'Rozcuchané vlasy', price: 70,
    back: both('<path d="M66 92L42 120L55 122L46 142Q72 144 88 122Z"/>'),
    front: `<path d="${CROWN}L138 74Q134 60 118 62Q112 76 96 74Q86 72 82 62Q66 60 62 74Z"/>`,
    top: `<path d="M74 48Q78 24 102 20Q108 21 104 28Q124 20 138 32Q138 39 128 42Q138 48 134 56Q126 58 120 56Q126 62 122 67Q104 78 86 62Q74 58 74 48Z"/>`,
  },
  {
    id: 'shaved-fringe', kind: 'hair', title: 'Vyholený bok a ofina', price: 90,
    back: '',
    front: `${SHAVED}<path d="M88 41C118 32 148 48 146 88Q147 102 143 109Q139 111 136 105Z"/>`,
    top: `<path d="M80 40L122 20Q127 20 126 28Q152 34 157 62Q156 67 147 64Q153 92 144 109Q139 112 136 105L88 46Z"/>`,
  },
  {
    id: 'shaved-curls', kind: 'hair', title: 'Vyholený bok a kudrny', price: 110,
    back: '<path d="M140 76Q158 76 156 90Q164 100 154 108Q150 120 134 114Z"/>',
    front: `${SHAVED}<path d="M88 40C118 32 147 50 145 84Q136 88 130 80Q120 80 116 70Q104 74 98 64Q86 60 88 40Z"/>`,
    top: `<path d="M88 58Q76 44 88 34Q92 20 108 24Q120 16 130 28Q146 28 146 44Q158 52 152 66Q156 80 144 86Q134 88 130 80Q120 80 116 70Q104 74 98 64Q92 64 88 58Z"/>`,
  },
  {
    id: 'mohawk', kind: 'hair', title: 'Číro', price: 160,
    back: '',
    front: `${SHAVED}<path d="M88 40Q100 36 112 40L109 66Q100 74 91 66Z"/>`,
    top: `<path d="M86 48L72 28L85 30L80 8L94 19L100 3L106 19L120 8L115 30L128 28L114 48L109 66Q100 74 91 66Z"/>`,
  },
  {
    id: 'afro', kind: 'hair', title: 'Velké afro', price: 220,
    back: both('<path d="M64 70Q44 62 40 78Q28 88 38 98Q38 112 54 110Q62 118 72 110Z"/>'),
    front: `<path d="${CROWN}L138 76Q128 62 114 66Q100 58 86 66Q72 62 62 76Z"/>`,
    top: `<path d="M60 112Q46 120 40 106Q24 102 30 86Q18 74 30 62Q26 44 44 40Q46 22 64 22Q74 6 90 12Q100 2 110 12Q126 6 136 22Q154 22 156 40Q174 44 170 62Q182 74 170 86Q176 102 160 106Q154 120 140 112Q146 92 138 76Q128 62 114 66Q100 58 86 66Q72 62 62 76Q54 92 60 112Z"/>`,
  },
];

// Postava a účes, se kterým začíná. Tělo a hlavu mají obě stejné.
export const FIGURES = { girl: 'long', boy: 'short' };

// Druhy v pořadí záložek. Výřez je pro náhled samotné věci.
export const KINDS = [
  { id: 'head', title: 'Na hlavu', view: '44 0 112 78' },
  { id: 'hair', title: 'Účesy', view: '0 0 200 150' },
  { id: 'glasses', title: 'Brýle', view: '52 70 96 46' },
  { id: 'top', title: 'Trička', view: '46 106 108 84' },
  { id: 'bottom', title: 'Kalhoty a sukně', view: '52 166 96 68' },
  { id: 'shoes', title: 'Boty', view: '52 208 96 46' },
  { id: 'extra', title: 'Doplňky' },
];

export const items = [
  ...HAIRSTYLES,
  {
    id: 'cap', kind: 'head', title: 'Čepice', price: 30,
    picture: `<path d="M53 66C50 8 150 8 147 66Z" fill="#e4504a" ${LINE}/><rect x="49" y="58" width="102" height="16" rx="8" fill="#ffffff" ${LINE}/><circle cx="100" cy="18" r="10" fill="#ffffff" ${LINE}/>`,
  },
  {
    id: 'crown', kind: 'head', title: 'Koruna', price: 400,
    picture: `<path d="M74 47Q100 28 126 47L131 13L114 27L100 5L86 27L69 13Z" fill="#ffd23f" ${LINE}/><path d="M74 47Q100 28 126 47L125 39Q100 21 75 39Z" fill="#f2a900" ${LINE}/><circle cx="100" cy="34" r="3.5" fill="#e4504a" ${LINE}/>${[[69, 13], [100, 5], [131, 13]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="3.5" fill="#ffffff" ${LINE}/>`).join('')}`,
  },
  {
    id: 'propeller-cap', kind: 'head', title: 'Vrtulková čepice', price: 90,
    picture: `<path d="M53 68C50 10 150 10 147 68Z" fill="#3f7fd6" ${LINE}/><path d="M53 68C51.5 39 75 24.5 100 24.500C90 28 84 44 84 68Z" fill="#e4504a" ${LINE}/><path d="M84 68C84 44 90 28 100 24.500C110 28 116 44 116 68Z" fill="#ffd23f" ${LINE}/><rect x="49" y="62" width="102" height="11" rx="5.5" fill="#35b07a" ${LINE}/><path d="M100 24V12" ${LINE}/><ellipse cx="82" cy="10" rx="17" ry="5.5" fill="#ff8f3f" ${LINE}/><ellipse cx="118" cy="10" rx="17" ry="5.5" fill="#ff8f3f" ${LINE}/><circle cx="100" cy="10" r="4" fill="#ffffff" ${LINE}/>`,
  },
  {
    id: 'pineapple-hat', kind: 'head', title: 'Ananasová čepice', price: 160,
    picture: `${both(`<path d="M86 28Q76 14 66 10Q84 8 96 26Z" fill="#35b07a" ${LINE}/>`)}<path d="M93 27Q95 10 100 2Q105 10 107 27Z" fill="#35b07a" ${LINE}/><path d="M53 68C50 10 150 10 147 68Z" fill="#ffc93c" ${LINE}/>${[[88, 30], [100, 30], [112, 30], [70, 42], [82, 42], [94, 42], [106, 42], [118, 42], [130, 42], [64, 54], [76, 54], [88, 54], [100, 54], [112, 54], [124, 54], [136, 54]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="2" fill="#b8741a"/>`).join('')}<rect x="49" y="62" width="102" height="11" rx="5.5" fill="#35b07a" ${LINE}/>`,
  },
  {
    id: 'sunglasses', kind: 'glasses', title: 'Sluneční brýle', price: 40,
    picture: both(`<path d="M68 85L58 83" ${LINE}/><path d="M67 81H97V92Q96 107 82 107Q68 107 67 92Z" fill="#2f3f6b" ${LINE}/><path d="M74 96L83 86" stroke="#8fb4ff" stroke-width="3" stroke-linecap="round"/><path d="M97 86H100" ${LINE}/>`),
  },
  {
    id: 'heart-glasses', kind: 'glasses', title: 'Srdíčka', price: 60,
    picture: both(`<path d="M70 86L58 83" ${LINE}/><path d="M84 104L72 92Q66 85 71 80Q77 75 84 82Q91 75 97 80Q101 85 96 92Z" fill="#ff5fa2" ${LINE}/><path d="M74 86Q75 82 79 82" fill="none" stroke="#ffd1e6" stroke-width="2.5" stroke-linecap="round"/><path d="M98 87H100" ${LINE}/>`),
  },
  {
    id: 'glasses-3d', kind: 'glasses', title: '3D brýle', price: 70,
    picture: `${both(`<path d="M66 85L57 83" ${LINE}/>`)}<path d="M66 79H134V101H107Q104 97 100 97Q96 97 93 101H66Z" fill="#ffffff" ${LINE}/><rect x="71" y="83" width="26" height="12" rx="2" fill="#e4504a" ${LINE}/><rect x="103" y="83" width="26" height="12" rx="2" fill="#3fa9f5" ${LINE}/>`,
  },
  {
    id: 'pixel-glasses', kind: 'glasses', title: 'Pixelové brýle', price: 130,
    picture: `<path d="M56 80H146V86H140V92H134V98H128V104H110V98H104V86H98V92H92V98H86V104H68V98H62V86H56Z" fill="#14182b"/><path d="M68 86h6v6h6v6h-6v-6h-6ZM80 86h6v6h6v0h-6v-6ZM110 86h6v6h6v6h-6v-6h-6Z" fill="#ffffff"/>`,
  },
  {
    id: 'star-shirt', kind: 'top', title: 'Tričko s hvězdou', price: 40,
    picture: `<path d="M80 113Q100 128 120 113L140 143.500L127 152V184H73V152L60 143.500Z" fill="#3f7fd6" ${LINE}/><path d="M100 136l5.4 10.8 11.8 1.8-8.6 8.2 2 11.8-10.6-5.5-10.6 5.5 2-11.8-8.6-8.2 11.8-1.800Z" fill="#ffd23f"/>`,
  },
  {
    id: 'hoodie', kind: 'top', title: 'Mikina', price: 100,
    picture: `<path d="M80 113Q100 128 120 113L148 155L130.5 167L127 161V184H73V161L69.5 167L52 155Z" fill="#8a6fd1" ${LINE}/><path d="M80 113Q100 140 120 113Q100 128 80 113Z" fill="#6c55b0" ${LINE}/>${both(`<path d="M93 128V144" ${LINE}/><circle cx="93" cy="146" r="2.5" fill="#ffffff" ${LINE}/>`)}<path d="M84 164H116L121 182H79Z" fill="#6c55b0" ${LINE}/>`,
  },
  {
    id: 'skeleton-shirt', kind: 'top', title: 'Tričko s kostrou', price: 70,
    picture: `<path d="M80 113Q100 128 120 113L140 143.5L127 152V184H73V152L60 143.5Z" fill="#2b2f3a" ${LINE}/>${both(`<path d="M97 136Q82 133 78 143Q86 140 97 142Z" fill="#ffffff" ${LINE}/><path d="M97 148Q84 145 80 154Q88 152 97 154Z" fill="#ffffff" ${LINE}/><path d="M97 160Q86 158 83 166Q90 164 97 166Z" fill="#ffffff" ${LINE}/>`)}<rect x="97" y="128" width="6" height="44" rx="3" fill="#ffffff" ${LINE}/><path d="M86 176Q100 168 114 176L110 182H90Z" fill="#ffffff" ${LINE}/>`,
  },
  {
    id: 'armor', kind: 'top', title: 'Rytířské brnění', price: 250,
    picture: `<path d="M80 113Q100 128 120 113L148 155L130.5 167L127 161V184H73V161L69.5 167L52 155Z" fill="#b4bfd2" ${LINE}/>${both(`<path d="M80 113Q60 118 60 143Q70 150 79 144Q84 130 80 113Z" fill="#d9e0ec" ${LINE}/><circle cx="69" cy="137" r="2" fill="#1d2440"/>`)}<path d="M79 144Q100 150 121 144V160Q100 176 79 160Z" fill="#d9e0ec" ${LINE}/><path d="M100 164l-8-8q-2-7 4-7 3 0 4 3 1-3 4-3 6 0 4 7Z" fill="#e4504a"/><rect x="73" y="175" width="54" height="9" fill="#ffd23f" ${LINE}/>`,
  },
  {
    id: 'jeans', kind: 'bottom', title: 'Džíny', price: 50,
    picture: `<path d="M73 172H127L125.5 229H102L100 194L98 229H74.500Z" fill="#46689f" ${LINE}/>${both(`<path d="M74.3 220H98.500L98 229H74.500Z" fill="#9fbce6" ${LINE}/><path d="M78 188Q86 196 90 187" fill="none" stroke="#f0c56a" stroke-width="2" stroke-linecap="round"/>`)}`,
  },
  {
    id: 'skirt', kind: 'bottom', title: 'Sukně', price: 50,
    picture: `<path d="M74 172H126L138 208H62Z" fill="#ff7fb0" ${LINE}/><path d="M86 180L80.4 205M100 180V205M114 180L119.6 205" fill="none" stroke="#d9487f" stroke-width="2.5" stroke-linecap="round"/><rect x="73" y="172" width="54" height="8" fill="#d9487f" ${LINE}/>`,
  },
  {
    id: 'grass-skirt', kind: 'bottom', title: 'Havajská sukně', price: 80,
    picture: `<path d="M74 172H126L143 205L135 204L130 211L122 206L115 212L108 206L100 212L92 206L85 212L78 206L70 211L65 204L57 205Z" fill="#7cc142" ${LINE}/><path d="M80 194L72 204M90 194L86 204M100 194V204M110 194L114 204M120 194L128 204" fill="none" stroke="#3f7d1f" stroke-width="2.5" stroke-linecap="round"/>${[74, 87, 100, 113, 126].map((x, i) => `<circle cx="${x}" cy="189" r="5.5" fill="${i % 2 ? '#ffd23f' : '#ff7fb0'}" ${LINE}/>`).join('')}`,
  },
  {
    id: 'clown-pants', kind: 'bottom', title: 'Klaunské kalhoty', price: 120,
    picture: `<path d="M73 172H100V194L98 229H75V217Q60 206 73 172Z" fill="#ffd23f" ${LINE}/><path d="M127 172H100V194L102 229H125V217Q140 206 127 172Z" fill="#e4504a" ${LINE}/>${[[80, 184, '#3f7fd6'], [90, 205, '#e4504a'], [76, 200, '#35b07a'], [110, 184, '#ffd23f'], [122, 200, '#3f7fd6'], [110, 208, '#ffffff']].map(([x, y, color]) => `<circle cx="${x}" cy="${y}" r="4" fill="${color}" ${LINE}/>`).join('')}`,
  },
  {
    id: 'sneakers', kind: 'shoes', title: 'Tenisky', price: 40,
    picture: both(`<path d="M73 224H98.500V246H66Q62 233 73 231Z" fill="#35b07a" ${LINE}/><path d="M80 230H91M79 236H90" stroke="#ffffff" stroke-width="2.5" stroke-linecap="round"/><rect x="63" y="241" width="35.5" height="8" rx="3" fill="#ffffff" ${LINE}/>`),
  },
  {
    id: 'rain-boots', kind: 'shoes', title: 'Holínky', price: 60,
    picture: both(`<path d="M74 217H98.5V246H64Q60 234 74 232Z" fill="#e4504a" ${LINE}/><rect x="74" y="217" width="24.5" height="6" fill="#ffffff" ${LINE}/><rect x="62" y="242" width="36.5" height="7" rx="3" fill="#7a2a28" ${LINE}/>`),
  },
  {
    id: 'flippers', kind: 'shoes', title: 'Potápěčské ploutve', price: 90,
    picture: both(`<path d="M66 238H98.5L97 251H55Z" fill="#3fc1c9" ${LINE}/><path d="M66 244L63.5 248M76 244L74.7 248M86 244V248" fill="none" stroke="#1f8a91" stroke-width="2.5" stroke-linecap="round"/><path d="M74 222H98.5V242H66Q63 232 74 230Z" fill="#1f8a91" ${LINE}/>`),
  },
  {
    id: 'dino-slippers', kind: 'shoes', title: 'Dinosauří bačkory', price: 110,
    picture: both(`<path d="M72 217L64 221L71 225L62 230L70 233Z" fill="#ff8f3f" ${LINE}/><path d="M71 217H98.500V249H60Q55 232 71 230Z" fill="#6fc36a" ${LINE}/><path d="M61 249L65 240L70 249L75 240L80 249L85 240L90 249Z" fill="#ffffff" ${LINE}/><circle cx="85" cy="226" r="3" fill="#3f8f4a"/><circle cx="78" cy="233" r="2.5" fill="#3f8f4a"/>`),
  },
  {
    id: 'scarf', kind: 'extra', title: 'Šála', price: 30, view: '60 104 80 72',
    picture: `<path d="M106 126L114 164L100 167L94 129Z" fill="#e4504a" ${LINE}/><path d="M101.5 158L109.5 156M100 150L107.5 148" stroke="#ffffff" stroke-width="2.5" stroke-linecap="round"/><path d="M72 112Q100 134 128 112L130 124Q100 146 70 124Z" fill="#e4504a" ${LINE}/><path d="M86 126Q100 133 114 126" fill="none" stroke="#ffffff" stroke-width="2.5" stroke-linecap="round"/>`,
  },
  {
    id: 'bag', kind: 'extra', title: 'Kabelka přes rameno', price: 50, view: '66 108 92 100',
    picture: `<path d="M81 117L128 180" fill="none" stroke="#1d2440" stroke-width="8"/><path d="M81 117L128 180" fill="none" stroke="#c4622d" stroke-width="3.5"/><rect x="112" y="176" width="36" height="27" rx="6" fill="#f0884a" ${LINE}/><path d="M112 182Q112 176 118 176H142Q148 176 148 182Q130 199 112 182Z" fill="#c4622d" ${LINE}/><circle cx="130" cy="190" r="3.5" fill="#ffd23f" ${LINE}/>`,
  },
  {
    id: 'magic-wand', kind: 'extra', title: 'Kouzelná hůlka', price: 170, view: '128 96 64 90',
    picture: `<path d="M138 182L164 128" stroke="#1d2440" stroke-width="7" stroke-linecap="round"/><path d="M138 182L164 128" stroke="#7a4a2b" stroke-width="3" stroke-linecap="round"/><circle cx="143" cy="168" r="6" fill="#f6cda8" ${LINE}/><path d="M166 109L169.2 117.6L178.4 118L171.2 123.7L173.6 132.5L166 127.5L158.4 132.5L160.8 123.7L153.6 118L162.8 117.6Z" fill="#ffd23f" ${LINE}/><path d="M184 102V114M178 108H190M186 134V142M182 138H190" stroke="#f2a900" stroke-width="2.5" stroke-linecap="round"/>`,
  },
  {
    id: 'duck-ring', kind: 'extra', title: 'Plavací kruh s kachnou', price: 200, view: '34 130 146 84',
    picture: `<path d="M39 176C39 163 52 163 59 171Q100 191 141 171C148 163 161 163 161 176Q161 190 148 196Q100 215 52 196Q39 190 39 176Z" fill="#ffd23f" ${LINE}/><path d="M74 177L70 201L84 204.500L87 180ZM126 177L130 201L116 204.500L113 180Z" fill="#ffffff" ${LINE}/><path d="M165 150L179 153L166 160Z" fill="#ff8f3f" ${LINE}/><path d="M140 172Q134 138 154 138Q170 140 167 156Q164 164 162 174Q152 182 140 172Z" fill="#ffd23f" ${LINE}/><circle cx="157" cy="150" r="2.8" fill="#1d2440"/>`,
  },
];

const ARM = '<path d="M82 116L51 162Q49 175 58 175Q63 174 65 170L80 148Z"/>';
const LEG = '<path d="M78 172H97V244H69Q68 233 78 231Z"/>';
const HEAD = `<ellipse cx="100" cy="86" rx="42" ry="40" fill="${SKIN}" ${LINE}/>`;

// Vybraný účes, bez výběru nebo u neznámého ten, se kterým postava začíná.
export function getHairstyle({ figure, worn }) {
  return HAIRSTYLES.find(({ id }) => id === worn.hair) ?? HAIRSTYLES.find(({ id }) => id === FIGURES[figure]);
}

// worn = id oblečené věci podle druhu, neznámá věc se nekreslí. Hlava překrývá horní okraj oblečení, krk postava nemá.
export function drawFigure({ figure, hairColor, worn }) {
  const { back, front, top } = getHairstyle({ figure, worn });
  const color = HAIR_COLORS[hairColor];
  const draw = kind => items.find(({ id }) => id === worn[kind])?.picture ?? '';
  // Čepice zploští vlasy na CROWN, Koruna je nekryje.
  const isFlat = worn.head !== 'crown' && draw('head') !== '';
  return `<svg role="img" aria-label="Postava" width="200" height="256" viewBox="0 0 200 256">
<g fill="${color}" ${LINE}>${back}</g>
<g fill="${SKIN}" ${LINE}>${both(ARM + LEG)}</g>
<path d="M82 112H118L125 122V178H75V122Z" fill="#fdfdfd" ${LINE}/>
<path d="M75 172H125V200H102.500L100 190L97.5 200H75Z" fill="#9aa5bd" ${LINE}/>
${draw('bottom')}${draw('shoes')}${draw('top')}${draw('extra')}
${HEAD}
${both('<circle cx="84" cy="92" r="4.5" fill="#1d2440"/><circle cx="72" cy="105" r="7" fill="#f09a8c" opacity="0.6"/>')}
<path d="M90 107Q100 116 110 107" fill="none" ${LINE}/>
<g fill="${color}" ${LINE}>${front}${isFlat ? '' : top}</g>
${draw('glasses')}${draw('head')}</svg>`;
}

export function drawItem(item, hairColor) {
  const view = item.view ?? KINDS.find(({ id }) => id === item.kind).view;
  return `<svg aria-hidden="true" width="96" height="72" viewBox="${view}">${item.picture ?? drawHairstyle(item, hairColor)}</svg>`;
}

// Samotné vlasy by nebylo poznat, účes se proto ukazuje na hlavě bez obličeje.
function drawHairstyle({ back, front, top }, hairColor) {
  const color = HAIR_COLORS[hairColor];
  return `<g fill="${color}" ${LINE}>${back}</g>${HEAD}<g fill="${color}" ${LINE}>${front}${top}</g>`;
}
