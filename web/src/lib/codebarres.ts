/**
 * Dessiner un code-barres à partir de son texte, sans bibliothèque : EAN-13,
 * UPC-A (dessiné en EAN-13, comme sur les emballages), EAN-8, et Code 128
 * pour tout le reste qui tient en ASCII. Le résultat est une suite de
 * modules (1 : barre, 0 : espace) que le composant dessine en SVG.
 */

export interface DessinCode {
  format: 'EAN-13' | 'UPC-A' | 'EAN-8' | 'Code 128';
  modules: string;
  /** Les modules des barres de garde, dessinées plus longues (EAN). */
  gardes: Set<number>;
  /** Le texte sous les barres, par morceaux et leur position (en modules). */
  textes: { texte: string; x: number; ancre: 'start' | 'middle' }[];
}

const L = ['0001101', '0011001', '0010011', '0111101', '0100011', '0110001', '0101111', '0111011', '0110111', '0001011'];
const G = ['0100111', '0110011', '0011011', '0100001', '0011101', '0111001', '0000101', '0010001', '0001001', '0010111'];
const R = ['1110010', '1100110', '1101100', '1000010', '1011100', '1001110', '1010000', '1000100', '1001000', '1110100'];
const PARITE = ['LLLLLL', 'LLGLGG', 'LLGGLG', 'LLGGGL', 'LGLLGG', 'LGGLLG', 'LGGGLL', 'LGLGLG', 'LGLGGL', 'LGGLGL'];

/** La clé de contrôle des EAN et UPC : poids 3 et 1 en partant de la droite. */
function cleValide(chiffres: string): boolean {
  const corps = chiffres.slice(0, -1);
  let somme = 0;
  for (let i = 0; i < corps.length; i++) {
    const poids = (corps.length - i) % 2 === 1 ? 3 : 1;
    somme += Number(corps[i]) * poids;
  }
  return (10 - (somme % 10)) % 10 === Number(chiffres.at(-1));
}

function ean13(code: string, format: 'EAN-13' | 'UPC-A'): DessinCode {
  const parite = PARITE[Number(code[0])];
  const gauche = [...code.slice(1, 7)].map((c, i) => (parite[i] === 'L' ? L : G)[Number(c)]).join('');
  const droite = [...code.slice(7)].map((c) => R[Number(c)]).join('');
  const modules = `101${gauche}01010${droite}101`;
  const gardes = new Set([0, 1, 2, 45, 46, 47, 48, 49, 92, 93, 94]);
  const textes =
    format === 'UPC-A'
      ? [
          { texte: code[1], x: -2, ancre: 'middle' as const },
          { texte: code.slice(2, 7), x: 26, ancre: 'middle' as const },
          { texte: code.slice(7, 12), x: 69, ancre: 'middle' as const },
          { texte: code[12], x: 97, ancre: 'middle' as const },
        ]
      : [
          { texte: code[0], x: -6, ancre: 'middle' as const },
          { texte: code.slice(1, 7), x: 24, ancre: 'middle' as const },
          { texte: code.slice(7), x: 71, ancre: 'middle' as const },
        ];
  return { format, modules, gardes, textes };
}

function ean8(code: string): DessinCode {
  const modules = `101${[...code.slice(0, 4)].map((c) => L[Number(c)]).join('')}01010${[...code.slice(4)].map((c) => R[Number(c)]).join('')}101`;
  return {
    format: 'EAN-8',
    modules,
    gardes: new Set([0, 1, 2, 31, 32, 33, 34, 35, 64, 65, 66]),
    textes: [
      { texte: code.slice(0, 4), x: 17, ancre: 'middle' },
      { texte: code.slice(4), x: 50, ancre: 'middle' },
    ],
  };
}

/** Code 128 : largeurs barre/espace de chaque symbole, de 0 à 106 (106 : l'arrêt). */
const C128 = (
  '212222 222122 222221 121223 121322 131222 122213 122312 132212 221213 221312 231212 112232 122132 122231 113222 ' +
  '123122 123221 223211 221132 221231 213212 223112 312131 311222 321122 321221 312212 322112 322211 212123 212321 ' +
  '232121 111323 131123 131321 112313 132113 132311 211313 231113 231311 112133 112331 132131 113123 113321 133121 ' +
  '313121 211331 231131 213113 213311 213131 311123 311321 331121 312113 312311 332111 314111 221411 431111 111224 ' +
  '111422 121124 121421 141122 141221 112214 112412 122114 122411 142112 142211 241211 221114 413111 241112 134111 ' +
  '111242 121142 121241 114212 124112 124211 411212 421112 421211 212141 214121 412121 111143 111341 131141 114113 ' +
  '114311 411113 411311 113141 114131 311141 411131 211412 211214 211232 2331112'
).split(' ');

function largeursEnModules(largeurs: string): string {
  return [...largeurs].map((l, i) => (i % 2 === 0 ? '1' : '0').repeat(Number(l))).join('');
}

function code128(texte: string): DessinCode {
  // Jeu B : les caractères ASCII imprimables, valeur = code − 32.
  const valeurs = [104, ...[...texte].map((c) => c.charCodeAt(0) - 32)];
  const controle = valeurs.reduce((somme, v, i) => somme + v * (i === 0 ? 1 : i), 0) % 103;
  const modules = [...valeurs, controle, 106].map((v) => largeursEnModules(C128[v])).join('');
  return { format: 'Code 128', modules, gardes: new Set(), textes: [{ texte, x: modules.length / 2, ancre: 'middle' }] };
}

/** Le dessin d'un code, ou null quand il ne se dessine pas (trop long, ou hors ASCII). */
export function dessinerCode(brut: string): DessinCode | null {
  const code = brut.trim();
  if (/^\d{13}$/.test(code) && cleValide(code)) return ean13(code, 'EAN-13');
  if (/^\d{12}$/.test(code) && cleValide(code)) return ean13(`0${code}`, 'UPC-A');
  if (/^\d{8}$/.test(code) && cleValide(code)) return ean8(code);
  if (code.length >= 1 && code.length <= 40 && /^[\x20-\x7e]+$/.test(code)) return code128(code);
  return null;
}
