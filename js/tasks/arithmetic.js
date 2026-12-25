// Výpočty, které hlídají učivo přijímací zkoušky 2027: každý krok musí být celé číslo
// od 0 do milionu a dělit se smí jen dovoleným dělitelem.

const MAX = 1_000_000;

export function add(a, b) {
  return compute(a, b, a + b);
}

export function subtract(a, b) {
  return compute(a, b, a - b);
}

export function multiply(a, b) {
  return compute(a, b, a * b);
}

// Dělitel je jednociferný, nebo má jedinou nenulovou číslici (40, 300, 2000).
export function divide(a, b) {
  if (!hasSingleNonzeroDigit(b)) throw new Error(`Nedovolený dělitel: ${a} : ${b}`);
  return compute(a, b, a / b);
}

// Navíc dovolí i jiného dvojciferného dělitele, když jde výsledek najít násobením do 100.
export function divideMentally(a, b) {
  if (a <= 100 && b >= 10 && b <= 99) return compute(a, b, a / b);
  return divide(a, b);
}

function compute(a, b, result) {
  for (const value of [a, b, result]) {
    if (!Number.isInteger(value) || value < 0 || value > MAX) {
      throw new Error(`Mimo učivo: ${a}, ${b}, výsledek ${result}`);
    }
  }
  return result;
}

function hasSingleNonzeroDigit(number) {
  return /^[1-9]0*$/.test(String(number));
}
