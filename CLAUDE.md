# Trénink na přijímačky

## Vývoj

- Potřeba je Node.js 22 nebo novější a nainstalovaný Chrome. Závislosti: `npm ci`.
- Testy: `npm test` a `npm run e2e`. `npm test` vyžaduje pásmo Europe/Prague, na stroji v jiném pásmu nastav proměnnou `TZ=Europe/Prague`.
- Místní spuštění: `node e2e/server.js . 4180`, adresa `http://127.0.0.1:4180/prijimacky-trenink/`. Port 4173 používají testy.
- Push do `master` aplikaci po zelených testech vydá.

## Testy

- Po pushi do `master` spustí GitHub (`deploy.yml`) před vydáním jen základní sadu: `npm test` a `npm run e2e`. Do `e2e` patří hlavní cesta každé funkce, ne okrajové případy.
- Ke každé nové funkci nebo úpravě odhadni, co mohla rozbít, a projdi i okrajové případy. Scénáře k nim napiš, nebo najdi starší ve `WorkItemsDoc`.
- Scénáře leží vedle dokumentu jako `WorkItemsDoc/<název dokumentu>.spec.js`. Spusť je před vydáním: `npx playwright test WorkItemsDoc/<název dokumentu>`. Po vydání se samy nespouštějí.
- Běhy Playwrightu nespouštěj souběžně, používají stejný port.
- Před landem spusť `npm run e2e:full`, základní sada běží jen v šířce mobilu.
- Starší scénáře se zpětně neopravují. Co z nich ještě platí, převezmi do scénářů své změny.
- Když funkce změní hlavní cestu, uprav i základní sadu.
