# LEK-392 - Testy před landem hlídá lek

**Souvislost:** [[lek-381-prvni-verze]]

> Testy běží na portu odvozeném ze složky, takže dva worktree se navzájem neblokují. Celou sadu před landem spouští `lek`, ne člověk podle pravidla v `CLAUDE.md`. Aplikace se nemění.

## Problém

Testy měly pevný port 4173, takže ve dvou worktree nešly pustit naráz. Celou sadu před landem připomínal jen řádek v `CLAUDE.md` a nikdo ji nevynucoval.

## Řešení

- `playwright.config.js` počítá port z otisku cesty ke složce, ve které leží. Rozsah je 20000-29999.
- `lek finish` a `lek land` nejdřív spustí `npm test && npm run e2e:full`. Když testy neprojdou, nic se nevydá. Nastavení je v konfiguraci `lek`, ne v tomto repozitáři.
- Z `CLAUDE.md` zmizel zákaz souběhu, pokyn k celé sadě před landem a zmínka o portu 4173.

## Rozhodnutí

- **Port se počítá, nenastavuje.** Proměnnou prostředí by musel někdo zadat při každém běhu.
- **Cesta se převádí na malá písmena.** `D:` a `d:` by jinak pro stejnou složku daly různý port a druhý běh by se neodmítl.
- **Běžící server se nepřebírá (`reuseExistingServer`).** Testy by mohly ověřit kód z jiné složky.

## Ověření

- Celá sada projde v šířce mobilu i počítače.
- Běhy ve dvou složkách projdou naráz.
- Druhý běh v téže složce skončí hláškou „is already used“, i když je cesta zapsaná s malým písmenem disku.

## Poznámky

- **Dva běhy v jedné složce se dál nesnesou.** Druhý se odmítne, předtím ale smaže `test-results` a první kvůli tomu může spadnout. Během `lek finish` proto v témž worktree testy nespouštějte.
- Dvě složky mohou výjimečně dostat stejný port (1 : 10 000). Běh pak skončí hláškou o obsazeném portu.
- Scénáře ve `WorkItemsDoc` `lek` nespouští, před vydáním se pouštějí ručně.
