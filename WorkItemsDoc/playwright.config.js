// Okrajové scénáře vedle dokumentů, po vydání se samy nespouštějí. Před změnou funkce je spusť ručně:
//   npx playwright test -c WorkItemsDoc <část názvu souboru, např. lekce.spec>
// Ne souběžně se základní sadou (npx playwright test), obě používají stejný port.
import config from '../playwright.config.js';

export default { ...config, testDir: '.', webServer: { ...config.webServer, cwd: '..' } };
