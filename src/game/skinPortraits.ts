/** Hand-drawn chibi portraits for the shop character roster. */

import type { AccessoryKind, SkinColors, SkinDef, SkinId } from './skins';

const INK = '#241a16';
const OUT = `stroke="${INK}" stroke-width="2.9" stroke-linejoin="round" stroke-linecap="round"`;
const OUT_S = `stroke="${INK}" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round"`;
const EYE = '#231a18';

type Drawer = (skin: SkinDef) => string;

interface FaceOptions {
  eye?: string;
  brows?: 'happy' | 'firm' | 'raised' | 'none';
  mouth?: 'smile' | 'open' | 'grin' | 'smirk' | 'cute';
  blush?: string;
  hair?: string;
  wink?: boolean;
}

function starPoints(cx: number, cy: number, outer: number, inner: number, points: number, rotation: number): string {
  const pts: string[] = [];
  for (let i = 0; i < points * 2; i++) {
    const radius = i % 2 === 0 ? outer : inner;
    const angle = rotation + (i * Math.PI) / points;
    pts.push(`${(cx + Math.cos(angle) * radius).toFixed(2)} ${(cy + Math.sin(angle) * radius).toFixed(2)}`);
  }
  return pts.join(' L');
}

function star(
  cx: number,
  cy: number,
  outer: number,
  inner: number,
  fill: string,
  points = 5,
  rotation = -Math.PI / 2,
  outline = true,
): string {
  return `<path d="M${starPoints(cx, cy, outer, inner, points, rotation)} Z" fill="${fill}" ${outline ? OUT : ''}/>`;
}

function sparkle(cx: number, cy: number, size: number, fill: string, opacity = 1): string {
  const k = size * 0.3;
  return `<path d="M${cx} ${cy - size} L${cx + k} ${cy - k} L${cx + size} ${cy} L${cx + k} ${cy + k} L${cx} ${cy + size} L${cx - k} ${cy + k} L${cx - size} ${cy} L${cx - k} ${cy - k} Z" fill="${fill}" opacity="${opacity}"/>`;
}

function heartPath(cx: number, cy: number, s: number): string {
  return `M${cx} ${cy + s} C${cx - s * 1.35} ${cy + s * 0.1} ${cx - s} ${cy - s} ${cx} ${cy - s * 0.28} C${cx + s} ${cy - s} ${cx + s * 1.35} ${cy + s * 0.1} ${cx} ${cy + s} Z`;
}

function stage(skin: SkinDef): string {
  const dots: Array<[number, number, number]> = [
    [14, 17, 2.1],
    [24, 12, 1.2],
    [104, 15, 2.2],
    [95, 11, 1.3],
    [108, 28, 1.2],
    [11, 29, 1.2],
    [13, 102, 1.2],
    [106, 101, 1.4],
    [102, 92, 1],
    [18, 92, 1],
  ];
  return (
    `<rect x="2" y="2" width="116" height="116" rx="23" fill="${skin.backdrop}"/>` +
    `<circle cx="60" cy="58" r="43" fill="${skin.backdropDot}" opacity="0.55"/>` +
    dots.map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${skin.backdropDot}" opacity="0.8"/>`).join('') +
    `<ellipse cx="60" cy="108" rx="29" ry="5.4" fill="${INK}" opacity="0.13"/>`
  );
}

function limb(d: string, color: string, width = 9.2): string {
  return (
    `<path d="${d}" fill="none" stroke="${INK}" stroke-width="${width + 4.8}" stroke-linecap="round" stroke-linejoin="round"/>` +
    `<path d="${d}" fill="none" stroke="${color}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"/>`
  );
}

function hand(x: number, y: number, skin: string, r = 5.2): string {
  return `<circle cx="${x}" cy="${y}" r="${r + 2.5}" fill="${INK}"/><circle cx="${x}" cy="${y}" r="${r}" fill="${skin}"/>`;
}

function legs(c: SkinColors, opts: { sock?: string; cuff?: string } = {}): string {
  const out: string[] = [];
  out.push(`<rect x="44.8" y="84" width="12" height="19" rx="5.6" fill="${c.pants}" ${OUT}/>`);
  out.push(`<rect x="63.2" y="84" width="12" height="19" rx="5.6" fill="${c.pants}" ${OUT}/>`);
  if (opts.cuff) {
    out.push(`<rect x="43.6" y="88.6" width="14.4" height="4.2" rx="2.1" fill="${opts.cuff}" ${OUT_S}/>`);
    out.push(`<rect x="62" y="88.6" width="14.4" height="4.2" rx="2.1" fill="${opts.cuff}" ${OUT_S}/>`);
  }
  if (opts.sock) {
    out.push(`<rect x="44.6" y="93.4" width="12.4" height="5.6" rx="2" fill="${opts.sock}" ${OUT_S}/>`);
    out.push(`<rect x="63" y="93.4" width="12.4" height="5.6" rx="2" fill="${opts.sock}" ${OUT_S}/>`);
  }
  const shoe = (mirror: boolean): string => {
    const tr = mirror ? ' transform="translate(120 0) scale(-1 1)"' : '';
    return (
      `<g${tr}>` +
      `<path d="M41.6 99 C41.6 96.2 43.8 94.8 46.6 94.8 L54.2 94.8 C57.4 94.8 59 96.8 59 99.4 L59 104 C59 106.4 57.2 107.8 54.8 107.8 L44.8 107.8 C42.4 107.8 40.8 106.2 40.8 103.8 Z" fill="${c.shoes}" ${OUT}/>` +
      `<rect x="42.4" y="104" width="15.4" height="3.4" rx="1.7" fill="${c.sole}" stroke="${INK}" stroke-width="2.1"/>` +
      `<circle cx="45.2" cy="101" r="2.4" fill="${c.accent}" stroke="${INK}" stroke-width="1.8"/>` +
      `<path d="M47.5 98.2 L53.8 98.2" stroke="${c.sole}" stroke-width="1.5" stroke-linecap="round" opacity="0.85"/>` +
      `</g>`
    );
  };
  out.push(shoe(false), shoe(true));
  return out.join('');
}

function torsoBase(c: SkinColors): string {
  return (
    `<path d="M42.5 72 C42.5 66.5 49.5 63 60 63 C70.5 63 77.5 66.5 77.5 72 L79.5 88.5 C79.5 92.5 72.5 94.2 60 94.2 C47.5 94.2 40.5 92.5 40.5 88.5 Z" fill="${c.jacket}" ${OUT}/>` +
    `<path d="M41 86.6 C47 90 73 90 79 86.6 L79.5 89.6 C73 92.8 47 92.8 40.5 89.6 Z" fill="${c.jacketDark}" ${OUT_S}/>`
  );
}

function headBase(skin: string): string {
  return (
    `<circle cx="38.8" cy="47" r="5.2" fill="${skin}" ${OUT}/>` +
    `<circle cx="81.2" cy="47" r="5.2" fill="${skin}" ${OUT}/>` +
    `<circle cx="60" cy="44" r="21.5" fill="${skin}" ${OUT}/>`
  );
}

function face(o: FaceOptions = {}): string {
  const eyeColor = o.eye ?? EYE;
  const browColor = o.hair ?? INK;
  const parts: string[] = [];
  parts.push(
    `<ellipse cx="51.6" cy="46" rx="3.2" ry="4.3" fill="${eyeColor}"/><circle cx="52.6" cy="44.4" r="1.25" fill="#fff"/><circle cx="50.7" cy="47.1" r="0.62" fill="#fff" opacity="0.85"/>`,
  );
  if (o.wink) {
    parts.push(`<path d="M64.6 45.6 Q68.4 42.4 72.1 45.6" fill="none" stroke="${INK}" stroke-width="2.6" stroke-linecap="round"/>`);
  } else {
    parts.push(
      `<ellipse cx="68.4" cy="46" rx="3.2" ry="4.3" fill="${eyeColor}"/><circle cx="69.4" cy="44.4" r="1.25" fill="#fff"/><circle cx="67.5" cy="47.1" r="0.62" fill="#fff" opacity="0.85"/>`,
    );
  }
  const browLine = (d: string): string =>
    `<path d="${d}" fill="none" stroke="${browColor}" stroke-width="2.3" stroke-linecap="round"/>`;
  if (o.brows === 'happy') {
    parts.push(browLine('M47 39 Q51.6 36.2 56 38.6'), browLine('M64 38.6 Q68.4 36.2 73 39'));
  } else if (o.brows === 'firm') {
    parts.push(browLine('M47 37.6 L55.4 40'), browLine('M73 37.6 L64.6 40'));
  } else if (o.brows === 'raised') {
    parts.push(browLine('M47 38 Q51.6 34.6 56 38.4'), browLine('M64.8 40.6 Q68.8 39.2 72.8 40.8'));
  }
  const blush = o.blush ?? '#ff8fa3';
  parts.push(
    `<ellipse cx="44.8" cy="52.4" rx="3.5" ry="2.1" fill="${blush}" opacity="0.55"/><ellipse cx="75.2" cy="52.4" rx="3.5" ry="2.1" fill="${blush}" opacity="0.55"/>`,
  );
  if (o.mouth === 'open') {
    parts.push(`<path d="M53.2 53.2 Q60 62.4 66.8 53.2 Z" fill="#7c2f2a" ${OUT_S}/><path d="M55.8 54.2 Q60 56.8 64.2 54.2 Z" fill="#fff" opacity="0.92"/>`);
  } else if (o.mouth === 'grin') {
    parts.push(`<path d="M52.8 53.4 Q60 61.8 67.2 53.4 Z" fill="#7c2f2a" ${OUT_S}/><path d="M55.2 54.5 Q60 57 64.8 54.5 Z" fill="#fff"/>`);
  } else if (o.mouth === 'smirk') {
    parts.push(`<path d="M54.2 55.6 Q60 60.2 66.4 53.8" fill="none" stroke="${INK}" stroke-width="2.5" stroke-linecap="round"/>`);
  } else if (o.mouth === 'cute') {
    parts.push(`<path d="M56 55 Q60 58.4 64 55" fill="none" stroke="${INK}" stroke-width="2.4" stroke-linecap="round"/>`);
  } else {
    parts.push(`<path d="M54 54 Q60 59.6 66 54" fill="none" stroke="${INK}" stroke-width="2.6" stroke-linecap="round"/>`);
  }
  return parts.join('');
}

const drawClassic: Drawer = (skin) => {
  const c = skin.colors;
  const out: string[] = [];
  out.push(`<path d="M8 34 L20 34 M6 42 L16 42 M10 50 L18 50" stroke="${c.jacket}" stroke-width="2.6" stroke-linecap="round" opacity="0.65"/>`);
  out.push(sparkle(103, 30, 4.2, c.strip));
  out.push(`<rect x="70" y="68" width="27" height="27" rx="10" fill="${c.accent}" ${OUT}/>`);
  out.push(`<rect x="75" y="80" width="17" height="10" rx="4.5" fill="${c.accentDark}" ${OUT_S}/>`);
  out.push(`<rect x="74" y="72.5" width="19" height="4.4" rx="2.2" fill="${c.strip}" ${OUT_S}/>`);
  out.push(legs(c, { sock: c.sleeve }));
  out.push(torsoBase(c));
  out.push(`<path d="M47 67 C45 74 45 82 46 90 M73 67 C75 74 75 82 74 90" fill="none" stroke="${c.accentDark}" stroke-width="5.2" stroke-linecap="round"/>`);
  out.push(`<path d="M60 68 L60 89" stroke="${c.strip}" stroke-width="2.6" stroke-linecap="round"/>`);
  out.push(`<path d="M49 82 Q60 87 71 82 L69 90 Q60 93 51 90 Z" fill="${c.jacketDark}" ${OUT_S}/>`);
  out.push(limb('M47 74 C39 78 36 86 40 93', c.sleeve));
  out.push(hand(41.5, 93.5, c.skin));
  out.push(limb('M73 74 C82 76 88 68 88.5 58', c.sleeve));
  out.push(hand(88.5, 55, c.skin, 5.4));
  out.push(`<path d="M41 64 Q60 57 79 64 Q78 70 72 70 Q60 66 48 70 Q42 70 41 64 Z" fill="${c.jacketDark}" ${OUT_S}/>`);
  out.push(headBase(c.skin));
  out.push(`<path d="M38 47 C35.5 33 43 21 57 19.5 C59 13.5 66.5 12.5 69 18.5 C78 19 84.5 26 84.2 36 C84.2 40.5 83.4 44 82.4 47 C81 40 77 35.5 72 34 C68 36.5 63 35.5 60 33 C56 36.5 50 36 47 33 C43 35 40 40 39.4 47 Z" fill="${c.hair}" ${OUT}/>`);
  out.push(`<path d="M46 31 Q49 26 54 25" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" opacity="0.35"/>`);
  out.push(face({ hair: c.hair, mouth: 'open' }));
  return out.join('');
};

const drawSunny: Drawer = (skin) => {
  const c = skin.colors;
  const out: string[] = [];
  out.push(`<circle cx="101" cy="24" r="9" fill="${c.strip}" ${OUT_S}/>`);
  out.push(`<path d="M101 8 L101 11.5 M101 36.5 L101 40 M85 24 L88.5 24 M113.5 24 L117 24 M90 13 L92.5 15.5 M109.5 32.5 L112 35 M112 13 L109.5 15.5" stroke="${c.accentDark}" stroke-width="2.4" stroke-linecap="round"/>`);
  out.push(`<path d="M8 26 Q10 21 15 22 Q18 18 23 21 Q27 21 27 26 Z" fill="#fff" opacity="0.8"/>`);
  out.push(`<rect x="71" y="68" width="26" height="26" rx="10" fill="${c.accent}" ${OUT}/>`);
  out.push(`<rect x="76" y="80" width="16" height="9" rx="4" fill="${c.accentDark}" ${OUT_S}/>`);
  out.push(`<path d="M78 75 L90 75" stroke="${c.strip}" stroke-width="3.4" stroke-linecap="round"/>`);
  out.push(legs(c, { sock: c.strip }));
  out.push(torsoBase(c));
  out.push(`<path d="M60 68 L60 89" stroke="${c.accentDark}" stroke-width="2.2" stroke-linecap="round" opacity="0.7"/>`);
  for (const y of [73, 80, 87]) out.push(`<circle cx="60" cy="${y}" r="2.2" fill="${c.strip}" stroke="${INK}" stroke-width="1.8"/>`);
  out.push(star(72, 76, 5.2, 2.2, c.accent));
  out.push(`<path d="M47 85 L53 85" stroke="${c.accentDark}" stroke-width="2.2" stroke-linecap="round" opacity="0.7"/>`);
  out.push(limb('M47 74 C38 79 35 87 38 94', c.sleeve));
  out.push(hand(39.5, 94.5, c.skin));
  out.push(limb('M73 74 C82 75 89 69 91 61', c.sleeve));
  out.push(hand(91.5, 58, c.skin, 5.4));
  out.push(`<path d="M41 64 Q60 57 79 64 Q78 70 72 70 Q60 66 48 70 Q42 70 41 64 Z" fill="${c.jacketDark}" ${OUT_S}/>`);
  out.push(headBase(c.skin));
  out.push(`<path d="M39.5 47 C38 42 39 37 42 33 L46 36 L49 29 L54 34 L60 27 L66 34 L71 29 L74 36 L78 33 C81 37 82 42 80.5 47 C77 42 72 40 68 41 C64 42 56 42 52 41 C48 40 43 42 39.5 47 Z" fill="${c.hair}" ${OUT_S}/>`);
  out.push(face({ hair: c.hair, mouth: 'grin', wink: true, brows: 'happy' }));
  out.push(`<circle cx="46.5" cy="50.4" r="0.8" fill="${c.hair}" opacity="0.55"/><circle cx="49.2" cy="51.6" r="0.8" fill="${c.hair}" opacity="0.55"/><circle cx="73.5" cy="50.4" r="0.8" fill="${c.hair}" opacity="0.55"/><circle cx="70.8" cy="51.6" r="0.8" fill="${c.hair}" opacity="0.55"/>`);
  out.push(`<path d="M38 37.5 C38.5 23 48 14 60 14 C72 14 81.5 23 82 37.5 Z" fill="${c.accessory}" ${OUT}/>`);
  out.push(`<path d="M39 35 Q60 29 81 35 C87.5 36 91 39.2 90.5 42.6 C84.5 41.2 73 39 60 39 C47 39 35.5 41.2 29.5 42.6 C29 39.2 32.5 36 39 35 Z" fill="${c.accessoryAlt}" ${OUT}/>`);
  out.push(`<circle cx="60" cy="14.5" r="3.4" fill="${c.accessoryAlt}" ${OUT_S}/>`);
  out.push(star(60, 27.5, 5.2, 2.3, c.strip));
  return out.join('');
};

const drawBerry: Drawer = (skin) => {
  const c = skin.colors;
  const out: string[] = [];
  out.push(`<path d="${heartPath(18, 28, 4.6)}" fill="${c.jacket}" opacity="0.55"/>`);
  out.push(`<path d="${heartPath(103, 34, 5.2)}" fill="${c.accent}" opacity="0.55"/>`);
  out.push(sparkle(98, 19, 3.8, c.strip));
  out.push(`<circle cx="35.5" cy="30" r="9.5" fill="${c.hair}" ${OUT}/>`);
  out.push(`<circle cx="84.5" cy="30" r="9.5" fill="${c.hair}" ${OUT}/>`);
  out.push(`<rect x="72" y="69" width="24" height="24" rx="9" fill="${c.accent}" ${OUT}/>`);
  out.push(`<path d="M78 74 L90 74" stroke="${c.strip}" stroke-width="3.2" stroke-linecap="round"/>`);
  out.push(legs(c, { sock: c.strip }));
  out.push(torsoBase(c));
  out.push(`<path d="M54 66 Q60 72 66 66 L64 88 Q60 90 56 88 Z" fill="${c.sleeve}" ${OUT_S}/>`);
  out.push(star(60, 77, 5.4, 2.4, c.strip));
  out.push(`<path d="M42 86 Q60 90 78 86 L84 97 Q72 102 60 102 Q48 102 36 97 Z" fill="${c.accent}" ${OUT}/>`);
  out.push(`<path d="M40 95 Q60 100 80 95" fill="none" stroke="${c.strip}" stroke-width="3.2" stroke-linecap="round"/>`);
  out.push(star(60, 94.2, 3.6, 1.6, c.strip));
  out.push(limb('M46 74 C38 79 36 86 39 92', c.sleeve, 9));
  out.push(hand(40.5, 92.5, c.skin, 5));
  out.push(limb('M74 74 C82 73 86 67 87 61', c.sleeve, 9));
  out.push(`<path d="M87 63 L96 45" stroke="${INK}" stroke-width="6.2" stroke-linecap="round"/>`);
  out.push(`<path d="M87 63 L96 45" stroke="${c.strip}" stroke-width="3.2" stroke-linecap="round"/>`);
  out.push(star(98, 41, 9.2, 4.1, c.strip));
  out.push(sparkle(108, 30, 3.4, c.accent), sparkle(88, 34, 2.8, c.jacket));
  out.push(hand(86.5, 62.5, c.skin, 5));
  out.push(headBase(c.skin));
  out.push(`<path d="M38 46 C36 32 45 21 60 20 C75 21 84 32 82 46 C79 40 75 36 70 35 C66 38 62 38 59 35 C55 39 50 39 46 35 C43 37 40 41 38 46 Z" fill="${c.hair}" ${OUT}/>`);
  out.push(`<path d="M40.5 29 L43 9.5 L57 21.5 Z" fill="${c.accessory}" ${OUT}/>`);
  out.push(`<path d="M79.5 29 L77 9.5 L63 21.5 Z" fill="${c.accessory}" ${OUT}/>`);
  out.push(`<path d="M44.8 24.5 L45.8 15.5 L52.5 21.5 Z" fill="${c.accessoryAlt}"/>`);
  out.push(`<path d="M75.2 24.5 L74.2 15.5 L67.5 21.5 Z" fill="${c.accessoryAlt}"/>`);
  out.push(face({ hair: c.hair, mouth: 'open', wink: true }));
  out.push(`<path d="M40 53.5 L44 54.4 M40 56.5 L44 55.4 M80 53.5 L76 54.4 M80 56.5 L76 55.4" stroke="${INK}" stroke-width="1.5" stroke-linecap="round" opacity="0.6"/>`);
  out.push(star(50.5, 31, 6.2, 2.9, c.strip), star(69.5, 31, 6.2, 2.9, c.strip));
  out.push(`<path d="M56.4 30.5 Q60 28.6 63.6 30.5" fill="none" stroke="${c.accentDark}" stroke-width="2.4" stroke-linecap="round"/>`);
  return out.join('');
};

const drawMidnight: Drawer = (skin) => {
  const c = skin.colors;
  const out: string[] = [];
  out.push(`<path d="M17 20 A10 10 0 1 0 27 34 A8 8 0 1 1 17 20 Z" fill="${c.strip}" ${OUT_S}/>`);
  out.push(sparkle(100, 23, 4.2, c.accent), sparkle(92, 39, 2.8, c.accessoryAlt), sparkle(12, 46, 2.6, c.accessoryAlt));
  out.push(`<path d="M45 66 C30 58 18 62 8 55 C13 67 26 72 42 73 Z" fill="${c.strip}" ${OUT}/>`);
  out.push(`<path d="M41 73 C27 72 17 79 8 78 C18 86 31 86 44 80 Z" fill="${c.accent}" ${OUT}/>`);
  out.push(`<path d="M17 62 L25 65 M14 81 L22 80" stroke="${c.jacket}" stroke-width="2.2" stroke-linecap="round"/>`);
  out.push(`<rect x="72" y="68" width="25" height="25" rx="9" fill="${c.jacketDark}" ${OUT}/>`);
  out.push(`<path d="M78 74 L90 74" stroke="${c.accent}" stroke-width="3" stroke-linecap="round"/>`);
  out.push(legs(c, { sock: c.accent }));
  out.push(torsoBase(c));
  out.push(`<path d="M46 68 L75 85" stroke="${c.accent}" stroke-width="4.2" stroke-linecap="round"/>`);
  out.push(`<path d="M74 68 L45 85" stroke="${c.strip}" stroke-width="4.2" stroke-linecap="round"/>`);
  out.push(`<rect x="42" y="83" width="36" height="6" rx="3" fill="${c.jacketDark}" ${OUT_S}/>`);
  out.push(`<circle cx="60" cy="86" r="2.6" fill="${c.accent}" ${OUT_S}/>`);
  out.push(limb('M46 74 C39 79 37 86 40 92', c.sleeve, 9));
  out.push(hand(41.5, 92.5, c.skin, 5));
  out.push(limb('M74 74 C81 77 86 77 89 74', c.sleeve, 9));
  out.push(`<circle cx="93" cy="71" r="10" fill="${c.accent}" opacity="0.22"/>`);
  out.push(`<g transform="rotate(15 93 71)">${star(93, 71, 10, 4.2, c.accent, 4, 0)}</g>`);
  out.push(`<circle cx="93" cy="71" r="2.5" fill="${c.accessoryAlt}" stroke="${INK}" stroke-width="1.6"/>`);
  out.push(hand(88, 74, c.skin, 4.8));
  out.push(`<path d="M33.5 48 C32 27 45 15 60 15 C75 15 88 27 86.5 48 L85.5 59 C83 67 73 70 60 70 C47 70 37 67 34.5 59 Z" fill="${c.jacketDark}" ${OUT}/>`);
  out.push(`<path d="M39 46 C39 30 48 22 60 22 C72 22 81 30 81 46" fill="none" stroke="${c.accent}" stroke-width="2.4" stroke-linecap="round" opacity="0.75"/>`);
  out.push(`<circle cx="60" cy="45.5" r="19.2" fill="${c.skin}" ${OUT}/>`);
  out.push(`<path d="M42 43 C43 30 50 24 60 24 C70 24 77 30 78 43 C73 38 69 37 66 39 C63 36 60 36 57 39 C53 37 48 38 42 43 Z" fill="${c.hair}" ${OUT_S}/>`);
  out.push(`<ellipse cx="52.3" cy="45.4" rx="3" ry="3.8" fill="${c.accent}"/><circle cx="53.2" cy="44.1" r="1.1" fill="#fff"/>`);
  out.push(`<ellipse cx="67.7" cy="45.4" rx="3" ry="3.8" fill="${c.accent}"/><circle cx="68.6" cy="44.1" r="1.1" fill="#fff"/>`);
  out.push(`<path d="M47 39.4 L55.4 41.4 M73 39.4 L64.6 41.4" stroke="${INK}" stroke-width="2.4" stroke-linecap="round"/>`);
  out.push(`<path d="M43.2 49.5 Q60 53.5 76.8 49.5 L74.8 57.5 Q67.6 62.6 60 62.6 Q52.4 62.6 45.2 57.5 Z" fill="${c.jacket}" ${OUT}/>`);
  out.push(`<path d="M50 53 Q60 56 70 53" fill="none" stroke="${c.jacketDark}" stroke-width="2" stroke-linecap="round"/>`);
  out.push(`<path d="M34.8 43 C34.8 16 85.2 16 85.2 43" fill="none" stroke="${INK}" stroke-width="10" stroke-linecap="round"/>`);
  out.push(`<path d="M34.8 43 C34.8 16 85.2 16 85.2 43" fill="none" stroke="${c.accent}" stroke-width="5.2" stroke-linecap="round"/>`);
  out.push(`<rect x="29.5" y="40" width="13" height="19" rx="6" fill="${c.accent}" ${OUT}/>`);
  out.push(`<rect x="77.5" y="40" width="13" height="19" rx="6" fill="${c.accent}" ${OUT}/>`);
  out.push(`<rect x="33.2" y="44" width="5.6" height="11" rx="2.8" fill="${c.accessoryAlt}"/>`);
  out.push(`<rect x="81.2" y="44" width="5.6" height="11" rx="2.8" fill="${c.accessoryAlt}"/>`);
  out.push(`<path d="M43 62.5 Q60 69 77 62.5 L78 68.5 Q60 75 42 68.5 Z" fill="${c.strip}" ${OUT}/>`);
  return out.join('');
};

const drawRoyal: Drawer = (skin) => {
  const c = skin.colors;
  const out: string[] = [];
  out.push(sparkle(17, 24, 4.4, c.accent), sparkle(104, 30, 3.6, c.accessoryAlt), star(101, 48, 4.2, 1.9, c.accent, 4, 0));
  out.push(`<path d="M44 65 C29 72 20 86 18 103 Q60 110 102 103 C100 86 91 72 76 65 Z" fill="${c.jacketDark}" ${OUT}/>`);
  out.push(`<path d="M24 99 Q60 105 96 99" fill="none" stroke="${c.accent}" stroke-width="3.2" stroke-linecap="round"/>`);
  out.push(`<path d="M42 68 Q35 77 32 92 M78 68 Q85 77 88 92" fill="none" stroke="${c.jacket}" stroke-width="2.6" stroke-linecap="round" opacity="0.7"/>`);
  out.push(legs(c, { sock: c.accent }));
  out.push(torsoBase(c));
  out.push(`<path d="M52 65 L48 90 M68 65 L72 90" fill="none" stroke="${c.accent}" stroke-width="2.8" stroke-linecap="round"/>`);
  out.push(`<path d="M60 68 L60 89" stroke="${c.accent}" stroke-width="2.4" stroke-linecap="round" opacity="0.8"/>`);
  out.push(`<circle cx="60" cy="74" r="2.2" fill="${c.accent}" stroke="${INK}" stroke-width="1.6"/><circle cx="60" cy="81" r="2.2" fill="${c.accent}" stroke="${INK}" stroke-width="1.6"/>`);
  out.push(star(60, 86, 3.8, 1.7, c.accessoryAlt));
  out.push(limb('M46 74 C38 79 36 86 40 92', c.sleeve, 9));
  out.push(hand(41.5, 92.5, c.skin, 5));
  out.push(limb('M74 74 C82 72 87 66 88 60', c.sleeve, 9));
  out.push(`<path d="M86 94 L96 46" stroke="${INK}" stroke-width="6" stroke-linecap="round"/>`);
  out.push(`<path d="M86 94 L96 46" stroke="${c.accent}" stroke-width="3.2" stroke-linecap="round"/>`);
  out.push(star(97.5, 39, 9.2, 4.1, c.accent), `<circle cx="97.5" cy="39" r="2.6" fill="${c.accessoryAlt}" ${OUT_S}/>`);
  out.push(sparkle(108, 28, 3, c.strip));
  out.push(hand(87.5, 62, c.skin, 5));
  out.push(headBase(c.skin));
  out.push(`<path d="M38.2 46 C36 32 45 21 60 20 C75 21 84 32 81.8 46 C79 40 75 36 70 35 C66 38 63 37 60 35 C56 38 50 38 46 35 C43 37 40 41 38.2 46 Z" fill="${c.hair}" ${OUT}/>`);
  out.push(face({ hair: c.hair, mouth: 'grin', brows: 'raised' }));
  out.push(
    `<g transform="rotate(-6 60 26)">` +
      `<path d="M42 31 L40 13 L50 21 L60 8 L70 21 L80 13 L78 31 Z" fill="${c.accent}" ${OUT}/>` +
      `<path d="M43.5 28.5 Q60 24.5 76.5 28.5" fill="none" stroke="${c.accentDark}" stroke-width="2.4" stroke-linecap="round"/>` +
      `<circle cx="60" cy="26.2" r="3.1" fill="${c.accessoryAlt}" ${OUT_S}/>` +
      `<circle cx="49.4" cy="26.4" r="2.3" fill="${c.accessoryAlt}" ${OUT_S}/>` +
      `<circle cx="70.6" cy="26.4" r="2.3" fill="${c.accessoryAlt}" ${OUT_S}/>` +
      `<circle cx="60" cy="9.5" r="2.4" fill="${c.strip}" ${OUT_S}/>` +
      `</g>`,
  );
  return out.join('');
};

const drawComet: Drawer = (skin) => {
  const c = skin.colors;
  const out: string[] = [];
  out.push(`<circle cx="20" cy="25" r="7" fill="${c.accent}" ${OUT_S}/>`);
  out.push(`<ellipse cx="20" cy="25" rx="12" ry="3.4" fill="none" stroke="${c.strip}" stroke-width="2.4" transform="rotate(-22 20 25)"/>`);
  out.push(sparkle(101, 21, 4, '#fff'), sparkle(98, 44, 2.8, c.strip), sparkle(16, 44, 2.6, '#fff'));
  out.push(`<circle cx="105" cy="62" r="1.6" fill="#fff" opacity="0.85"/><circle cx="13" cy="64" r="1.4" fill="#fff" opacity="0.8"/>`);
  out.push(`<rect x="72" y="68" width="26" height="25" rx="9" fill="${c.jacketDark}" ${OUT}/>`);
  out.push(`<rect x="77" y="72" width="16" height="6" rx="3" fill="${c.accent}" ${OUT_S}/>`);
  out.push(`<path d="M78 92 L76 99 M92 92 L94 99" stroke="${INK}" stroke-width="4.6" stroke-linecap="round"/>`);
  out.push(`<path d="M78 92 L76 98 M92 92 L94 98" stroke="${c.accent}" stroke-width="2.2" stroke-linecap="round"/>`);
  out.push(legs(c, { sock: c.strip, cuff: c.accent }));
  out.push(torsoBase(c));
  out.push(`<rect x="42" y="83" width="36" height="6.4" rx="3.2" fill="${c.accent}" ${OUT_S}/>`);
  out.push(`<rect x="56" y="84.2" width="8" height="4" rx="1.6" fill="${c.strip}" stroke="${INK}" stroke-width="1.5"/>`);
  out.push(`<path d="M48 68 Q60 73 72 68" fill="none" stroke="${c.accentDark}" stroke-width="2.6" stroke-linecap="round"/>`);
  out.push(star(51, 76, 5.4, 2.4, c.strip));
  out.push(`<circle cx="69.5" cy="73.5" r="2.2" fill="${c.accessoryAlt}" stroke="${INK}" stroke-width="1.6"/><circle cx="69.5" cy="79" r="2.2" fill="${c.strip}" stroke="${INK}" stroke-width="1.6"/>`);
  out.push(limb('M46 74 C38 79 35 87 39 93', c.sleeve, 9.6));
  out.push(hand(40.5, 93.5, c.accessoryAlt));
  out.push(limb('M74 74 C83 74 90 68 92 60', c.sleeve, 9.6));
  out.push(hand(92.5, 57, c.accessoryAlt, 5.4));
  out.push(`<path d="M60 17 L60 8.5" stroke="${INK}" stroke-width="3.6" stroke-linecap="round"/>`);
  out.push(`<path d="M60 17 L60 8.5" stroke="${c.accessoryAlt}" stroke-width="1.8" stroke-linecap="round"/>`);
  out.push(star(60, 6.8, 6, 2.7, c.strip));
  out.push(`<rect x="40" y="26" width="40" height="37" rx="16" fill="#eaf4fc" ${OUT}/>`);
  out.push(`<rect x="35.5" y="42" width="6.5" height="12" rx="3" fill="${c.jacketDark}" ${OUT_S}/>`);
  out.push(`<rect x="78" y="42" width="6.5" height="12" rx="3" fill="${c.jacketDark}" ${OUT_S}/>`);
  out.push(`<rect x="44.5" y="37.5" width="31" height="15" rx="7.5" fill="#1b2748" ${OUT_S}/>`);
  out.push(`<circle cx="53" cy="45" r="3" fill="#5ff0ff"/><circle cx="54" cy="44" r="1" fill="#fff"/>`);
  out.push(`<circle cx="67" cy="45" r="3" fill="#5ff0ff"/><circle cx="68" cy="44" r="1" fill="#fff"/>`);
  out.push(`<path d="M55.5 56.5 Q60 60.2 64.5 56.5" fill="none" stroke="${INK}" stroke-width="2.4" stroke-linecap="round"/>`);
  out.push(`<circle cx="46.2" cy="56" r="2" fill="${c.accent}" opacity="0.5"/><circle cx="73.8" cy="56" r="2" fill="${c.accent}" opacity="0.5"/>`);
  out.push(`<circle cx="60" cy="45" r="29" fill="${c.accessory}" fill-opacity="0.26" stroke="${c.accessoryAlt}" stroke-width="3.2"/>`);
  out.push(`<path d="M40 33 A25 25 0 0 1 55 21" fill="none" stroke="#fff" stroke-width="3.2" stroke-linecap="round" opacity="0.85"/>`);
  out.push(`<circle cx="44" cy="60" r="2.2" fill="#fff" opacity="0.55"/>`);
  out.push(`<ellipse cx="60" cy="74.5" rx="20" ry="5.5" fill="${c.accessoryAlt}" ${OUT}/>`);
  out.push(`<path d="M44 75.5 Q60 80 76 75.5" fill="none" stroke="${c.accent}" stroke-width="2.6" stroke-linecap="round"/>`);
  return out.join('');
};

const drawEmber: Drawer = (skin) => {
  const c = skin.colors;
  const out: string[] = [];
  out.push(`<path d="M14 24 L24 14 M14 14 L24 24" stroke="${c.accessoryAlt}" stroke-width="2.6" stroke-linecap="round" opacity="0.65"/>`);
  out.push(sparkle(103, 24, 4, c.accessoryAlt));
  out.push(`<path d="${heartPath(98, 45, 4.2)}" fill="${c.strip}" opacity="0.4"/>`);
  out.push(`<rect x="72" y="69" width="24" height="24" rx="9" fill="${c.accent}" ${OUT}/>`);
  out.push(`<path d="M78 74 L90 74" stroke="${c.accessoryAlt}" stroke-width="3" stroke-linecap="round"/>`);
  out.push(legs({ ...c, shoes: c.accessory }, { cuff: c.accessoryAlt }));
  out.push(torsoBase(c));
  out.push(`<path d="M52 65 L49 90 M68 65 L71 90" fill="none" stroke="${c.accessoryAlt}" stroke-width="2.8" stroke-linecap="round"/>`);
  out.push(`<rect x="42" y="82" width="36" height="6" rx="3" fill="${c.accessoryAlt}" ${OUT_S}/>`);
  out.push(`<rect x="56.5" y="83" width="7" height="4" rx="1.5" fill="${c.accent}" stroke="${INK}" stroke-width="1.4"/>`);
  out.push(star(60, 74, 5.6, 2.5, c.accessoryAlt));
  out.push(limb('M46 74 C38 77 35 83 37 88', c.sleeve));
  out.push(limb('M74 74 C82 72 87 67 89 62', c.sleeve));
  out.push(`<path d="M87 65 L101 38 L105 42 L91 69 Z" fill="${c.accessory}" ${OUT_S}/>`);
  out.push(`<path d="M89.5 62 L101.5 44" stroke="#fff" stroke-width="1.6" stroke-linecap="round" opacity="0.7"/>`);
  out.push(`<path d="M83 66 L94 72" stroke="${INK}" stroke-width="6" stroke-linecap="round"/>`);
  out.push(`<path d="M83 66 L94 72" stroke="${c.accessoryAlt}" stroke-width="3.2" stroke-linecap="round"/>`);
  out.push(`<path d="M86 72 L82 80" stroke="${INK}" stroke-width="5.4" stroke-linecap="round"/>`);
  out.push(`<path d="M86 72 L82 78.5" stroke="${c.accentDark}" stroke-width="2.8" stroke-linecap="round"/>`);
  out.push(hand(88, 64, c.skin, 5));
  out.push(sparkle(106, 31, 3, c.accessoryAlt));
  out.push(`<circle cx="32" cy="82" r="17" fill="${c.accessoryAlt}" ${OUT}/>`);
  out.push(`<circle cx="32" cy="82" r="12.2" fill="${c.accent}" ${OUT_S}/>`);
  out.push(star(32, 82, 8, 3.5, c.accessoryAlt));
  for (const [rx, ry] of [[32, 66.8], [44.2, 74], [44.2, 90], [32, 97.2], [19.8, 90], [19.8, 74]]) {
    out.push(`<circle cx="${rx}" cy="${ry}" r="1.35" fill="${INK}" opacity="0.6"/>`);
  }
  out.push(headBase(c.skin));
  out.push(`<path d="M41.5 46 C42 36 48 29 60 29 C72 29 78 36 78.5 46 C74 41 69 40 65 42 C62 39 58 39 55 42 C51 40 46 41 41.5 46 Z" fill="${c.hair}" ${OUT_S}/>`);
  out.push(face({ hair: c.hair, brows: 'firm', mouth: 'smirk' }));
  out.push(`<path d="M37 47 C35.5 28 46 14 60 14 C74 14 84.5 28 83 47 L79 47 C78.5 39 75 34 70 32 L50 32 C45 34 41.5 39 41 47 Z" fill="${c.accessory}" ${OUT}/>`);
  out.push(`<path d="M37 45 L42.5 45 L43.5 58 Q39.5 57 37.5 53 Z" fill="${c.accessory}" ${OUT_S}/>`);
  out.push(`<path d="M83 45 L77.5 45 L76.5 58 Q80.5 57 82.5 53 Z" fill="${c.accessory}" ${OUT_S}/>`);
  out.push(`<path d="M43.5 34 Q60 27.5 76.5 34" fill="none" stroke="${c.accessoryAlt}" stroke-width="3.2" stroke-linecap="round"/>`);
  out.push(`<path d="M48 33 L52.5 22.5 Q60 20.5 67.5 22.5 L72 33 Q60 30.5 48 33 Z" fill="${c.accessory}" ${OUT_S}/>`);
  out.push(`<path d="M52.5 27.5 L67.5 27.5" stroke="${c.accentDark}" stroke-width="2.2" stroke-linecap="round"/>`);
  out.push(`<circle cx="44.2" cy="36" r="1.8" fill="${c.accessoryAlt}" ${OUT_S}/><circle cx="75.8" cy="36" r="1.8" fill="${c.accessoryAlt}" ${OUT_S}/>`);
  out.push(`<path d="M61 16 C68 6 82 5 92 13 C84 12 80 15 78 22 C74 15 68 14 62 18 Z" fill="${c.strip}" ${OUT}/>`);
  out.push(`<path d="M64 16 C71 10 80 10 87 13" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" opacity="0.35"/>`);
  return out.join('');
};

const drawBlossom: Drawer = (skin) => {
  const c = skin.colors;
  const out: string[] = [];
  out.push(`<circle cx="18" cy="24" r="5.5" fill="${c.strip}" opacity="0.6"/><circle cx="18" cy="18" r="3.4" fill="${c.strip}" opacity="0.55"/><circle cx="12" cy="24" r="3.4" fill="${c.strip}" opacity="0.55"/><circle cx="24" cy="24" r="3.4" fill="${c.strip}" opacity="0.55"/>`);
  out.push(sparkle(103, 26, 4, c.accessoryAlt), sparkle(97, 52, 2.6, c.accessory));
  out.push(`<path d="M48 73 C36 56 18 50 12 58 C9 66 24 76 44 78 Z" fill="${c.accent}" fill-opacity="0.5" ${OUT}/>`);
  out.push(`<path d="M72 73 C84 56 102 50 108 58 C111 66 96 76 76 78 Z" fill="${c.accent}" fill-opacity="0.5" ${OUT}/>`);
  out.push(`<path d="M46 80 C34 80 22 88 22 96 C28 101 42 94 48 86 Z" fill="${c.jacket}" fill-opacity="0.45" ${OUT}/>`);
  out.push(`<path d="M74 80 C86 80 98 88 98 96 C92 101 78 94 72 86 Z" fill="${c.jacket}" fill-opacity="0.45" ${OUT}/>`);
  out.push(`<path d="M22 61 Q33 65 41 73 M98 61 Q87 65 79 73" fill="none" stroke="${c.accessoryAlt}" stroke-width="1.8" stroke-linecap="round" opacity="0.8"/>`);
  out.push(legs(c, { sock: c.strip, cuff: c.accent }));
  out.push(torsoBase(c));
  out.push(`<path d="M44 74 L76 84" stroke="${c.accent}" stroke-width="4" stroke-linecap="round"/>`);
  out.push(`<circle cx="60" cy="76" r="4.6" fill="${c.accessoryAlt}" ${OUT_S}/><circle cx="60" cy="76" r="2" fill="${c.accentDark}"/>`);
  out.push(`<path d="M43 86 Q60 90 77 86 L86 96 Q80 101 73 97 Q67 102 60 98 Q53 102 47 97 Q40 101 34 96 Z" fill="${c.accent}" ${OUT}/>`);
  out.push(`<path d="M50 94 L50 99 M60 95 L60 100 M70 94 L70 99" stroke="${c.jacket}" stroke-width="2.4" stroke-linecap="round" opacity="0.6"/>`);
  out.push(limb('M46 74 C38 78 34 85 37 91', c.sleeve, 9));
  out.push(hand(38.5, 91.5, c.skin, 5));
  out.push(limb('M74 74 C82 73 86 67 88 61', c.sleeve, 9));
  out.push(`<path d="M88 64 L96 48" stroke="${INK}" stroke-width="5.4" stroke-linecap="round"/>`);
  out.push(`<path d="M88 64 L96 48" stroke="${c.strip}" stroke-width="2.6" stroke-linecap="round"/>`);
  out.push(hand(87.5, 63, c.skin, 4.8));
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 - Math.PI / 2;
    const px = 98 + Math.cos(a) * 6;
    const py = 44 + Math.sin(a) * 6;
    out.push(
      `<ellipse cx="${px.toFixed(1)}" cy="${py.toFixed(1)}" rx="4.2" ry="3.2" transform="rotate(${((a * 180) / Math.PI + 90).toFixed(0)} ${px.toFixed(1)} ${py.toFixed(1)})" fill="${c.sleeve}" ${OUT_S}/>`,
    );
  }
  out.push(`<circle cx="98" cy="44" r="3.4" fill="${c.accessoryAlt}" ${OUT_S}/>`);
  out.push(sparkle(108, 34, 2.8, c.accent));
  out.push(`<path d="M40.5 47 L31 39.5 L39 54 Z" fill="${c.skin}" ${OUT}/>`);
  out.push(`<path d="M79.5 47 L89 39.5 L81 54 Z" fill="${c.skin}" ${OUT}/>`);
  out.push(`<circle cx="60" cy="45" r="20.5" fill="${c.skin}" ${OUT}/>`);
  out.push(`<ellipse cx="51.4" cy="46" rx="4.4" ry="5.4" fill="#fff" ${OUT_S}/>`);
  out.push(`<ellipse cx="68.6" cy="46" rx="4.4" ry="5.4" fill="#fff" ${OUT_S}/>`);
  out.push(`<ellipse cx="52" cy="46.5" rx="3" ry="3.9" fill="#6a3fd1"/><circle cx="53.2" cy="44.8" r="1.3" fill="#fff"/>`);
  out.push(`<ellipse cx="69.2" cy="46.5" rx="3" ry="3.9" fill="#6a3fd1"/><circle cx="70.4" cy="44.8" r="1.3" fill="#fff"/>`);
  out.push(`<path d="M47 38 Q51 36.2 55 37.8 M73 38 Q69 36.2 65 37.8" fill="none" stroke="${INK}" stroke-width="2.2" stroke-linecap="round"/>`);
  out.push(`<path d="M56.5 55.2 Q60 58.6 63.5 55.2" fill="none" stroke="${INK}" stroke-width="2.3" stroke-linecap="round"/>`);
  out.push(`<ellipse cx="45.2" cy="53.5" rx="3.2" ry="1.9" fill="${c.accent}" opacity="0.55"/><ellipse cx="74.8" cy="53.5" rx="3.2" ry="1.9" fill="${c.accent}" opacity="0.55"/>`);
  const petals: Array<[number, number, number]> = [[60, 20, 0], [43, 24.5, -48], [77, 24.5, 48], [38, 38, -82], [82, 38, 82]];
  for (const [px, py, rot] of petals) {
    out.push(`<ellipse cx="${px}" cy="${py}" rx="8.8" ry="6.4" transform="rotate(${rot} ${px} ${py})" fill="${c.accessory}" ${OUT}/>`);
  }
  for (const [px, py, rot] of petals) {
    out.push(`<ellipse cx="${px}" cy="${py}" rx="5.2" ry="3.1" transform="rotate(${rot} ${px} ${py})" fill="#ffd0e4" opacity="0.7"/>`);
  }
  out.push(`<circle cx="60" cy="33" r="5.6" fill="${c.accessoryAlt}" ${OUT}/>`);
  out.push(`<circle cx="58.4" cy="31.4" r="1.5" fill="#fff" opacity="0.7"/>`);
  out.push(`<path d="M50 25 C44 20 40 17 38 13" fill="none" stroke="${INK}" stroke-width="3.6" stroke-linecap="round"/>`);
  out.push(`<path d="M70 25 C76 20 80 17 82 13" fill="none" stroke="${INK}" stroke-width="3.6" stroke-linecap="round"/>`);
  out.push(`<circle cx="37.5" cy="11.5" r="4" fill="${c.accessoryAlt}" ${OUT_S}/><circle cx="82.5" cy="11.5" r="4" fill="${c.accessoryAlt}" ${OUT_S}/>`);
  return out.join('');
};

function customAccessory(c: SkinColors, accessory: AccessoryKind): string {
  const out: string[] = [];
  if (accessory === 'cap') {
    out.push(`<path d="M38 37.5 C38.5 23 48 14 60 14 C72 14 81.5 23 82 37.5 Z" fill="${c.accessory}" ${OUT}/>`);
    out.push(`<path d="M39 35 Q60 29 81 35 C87.5 36 91 39.2 90.5 42.6 C84.5 41.2 73 39 60 39 C47 39 35.5 41.2 29.5 42.6 C29 39.2 32.5 36 39 35 Z" fill="${c.accessoryAlt}" ${OUT}/>`);
    out.push(`<circle cx="60" cy="14.5" r="3.4" fill="${c.accessoryAlt}" ${OUT_S}/>`);
    out.push(star(60, 27.5, 5.2, 2.3, c.strip));
  } else if (accessory === 'ears') {
    out.push(`<path d="M40.5 30 L43 10.5 L57 22.5 Z" fill="${c.accessory}" ${OUT}/>`);
    out.push(`<path d="M79.5 30 L77 10.5 L63 22.5 Z" fill="${c.accessory}" ${OUT}/>`);
    out.push(`<path d="M44.8 25.5 L45.8 16.5 L52.5 22.5 Z" fill="${c.accessoryAlt}"/>`);
    out.push(`<path d="M75.2 25.5 L74.2 16.5 L67.5 22.5 Z" fill="${c.accessoryAlt}"/>`);
    out.push(star(50.5, 31, 6.2, 2.9, c.strip), star(69.5, 31, 6.2, 2.9, c.strip));
    out.push(`<path d="M56.4 30.5 Q60 28.6 63.6 30.5" fill="none" stroke="${c.accessoryAlt}" stroke-width="2.4" stroke-linecap="round"/>`);
  } else if (accessory === 'headphones') {
    out.push(`<path d="M34.8 43 C34.8 16 85.2 16 85.2 43" fill="none" stroke="${INK}" stroke-width="10" stroke-linecap="round"/>`);
    out.push(`<path d="M34.8 43 C34.8 16 85.2 16 85.2 43" fill="none" stroke="${c.accessory}" stroke-width="5.2" stroke-linecap="round"/>`);
    out.push(`<rect x="29.5" y="40" width="13" height="19" rx="6" fill="${c.accessory}" ${OUT}/>`);
    out.push(`<rect x="77.5" y="40" width="13" height="19" rx="6" fill="${c.accessory}" ${OUT}/>`);
    out.push(`<rect x="33.2" y="44" width="5.6" height="11" rx="2.8" fill="${c.accessoryAlt}"/>`);
    out.push(`<rect x="81.2" y="44" width="5.6" height="11" rx="2.8" fill="${c.accessoryAlt}"/>`);
  } else if (accessory === 'crown') {
    out.push(
      `<g transform="rotate(-6 60 26)">` +
        `<path d="M42 31 L40 13 L50 21 L60 8 L70 21 L80 13 L78 31 Z" fill="${c.accessory}" ${OUT}/>` +
        `<path d="M43.5 28.5 Q60 24.5 76.5 28.5" fill="none" stroke="${c.accessoryAlt}" stroke-width="2.4" stroke-linecap="round"/>` +
        `<circle cx="60" cy="26.2" r="3.1" fill="${c.accessoryAlt}" ${OUT_S}/>` +
        `<circle cx="49.4" cy="26.4" r="2.3" fill="${c.accessoryAlt}" ${OUT_S}/>` +
        `<circle cx="70.6" cy="26.4" r="2.3" fill="${c.accessoryAlt}" ${OUT_S}/>` +
        `<circle cx="60" cy="9.5" r="2.4" fill="${c.strip}" ${OUT_S}/>` +
        `</g>`,
    );
  } else if (accessory === 'halo') {
    out.push(`<ellipse cx="60" cy="10.5" rx="18" ry="6" fill="none" stroke="${INK}" stroke-width="7.2"/>`);
    out.push(`<ellipse cx="60" cy="10.5" rx="18" ry="6" fill="none" stroke="${c.accessory}" stroke-width="4.2"/>`);
    out.push(`<ellipse cx="60" cy="10.5" rx="18" ry="6" fill="none" stroke="${c.accessoryAlt}" stroke-width="1.6" opacity="0.9"/>`);
    out.push(sparkle(40, 8, 2.8, c.accessoryAlt), sparkle(80, 13, 2.4, c.accessoryAlt));
  }
  return out.join('');
}

const drawCustom: Drawer = (skin) => {
  const c = skin.colors;
  const out: string[] = [];
  out.push(`<path d="M8 34 L20 34 M6 42 L16 42 M10 50 L18 50" stroke="${c.jacket}" stroke-width="2.6" stroke-linecap="round" opacity="0.65"/>`);
  out.push(sparkle(103, 30, 4.2, c.strip));
  out.push(`<rect x="70" y="68" width="27" height="27" rx="10" fill="${c.accent}" ${OUT}/>`);
  out.push(`<rect x="75" y="80" width="17" height="10" rx="4.5" fill="${c.accentDark}" ${OUT_S}/>`);
  out.push(`<rect x="74" y="72.5" width="19" height="4.4" rx="2.2" fill="${c.strip}" ${OUT_S}/>`);
  out.push(legs(c, { sock: c.sleeve }));
  out.push(torsoBase(c));
  out.push(`<path d="M47 67 C45 74 45 82 46 90 M73 67 C75 74 75 82 74 90" fill="none" stroke="${c.accentDark}" stroke-width="5.2" stroke-linecap="round"/>`);
  out.push(`<path d="M60 68 L60 89" stroke="${c.strip}" stroke-width="2.6" stroke-linecap="round"/>`);
  out.push(`<path d="M49 82 Q60 87 71 82 L69 90 Q60 93 51 90 Z" fill="${c.jacketDark}" ${OUT_S}/>`);
  out.push(limb('M47 74 C39 78 36 86 40 93', c.sleeve));
  out.push(hand(41.5, 93.5, c.skin));
  out.push(limb('M73 74 C82 76 88 68 88.5 58', c.sleeve));
  out.push(hand(88.5, 55, c.skin, 5.4));
  out.push(`<path d="M41 64 Q60 57 79 64 Q78 70 72 70 Q60 66 48 70 Q42 70 41 64 Z" fill="${c.jacketDark}" ${OUT_S}/>`);
  out.push(headBase(c.skin));
  out.push(`<path d="M38 47 C35.5 33 43 21 57 19.5 C59 13.5 66.5 12.5 69 18.5 C78 19 84.5 26 84.2 36 C84.2 40.5 83.4 44 82.4 47 C81 40 77 35.5 72 34 C68 36.5 63 35.5 60 33 C56 36.5 50 36 47 33 C43 35 40 40 39.4 47 Z" fill="${c.hair}" ${OUT}/>`);
  out.push(`<path d="M46 31 Q49 26 54 25" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" opacity="0.35"/>`);
  out.push(face({ hair: c.hair, mouth: 'open' }));
  out.push(customAccessory(c, skin.accessory));
  return out.join('');
};

const drawHops: Drawer = (skin) => {
  const c = skin.colors;
  const out: string[] = [];
  out.push(`<g opacity="0.9"><path d="M15 28 Q20 24 22 32 L18 41 Q13 34 15 28 Z" fill="#ff9f43" ${OUT_S}/><path d="M15 28 Q12 22 16 22 Q17 25 17 27 Q21 22 23 25 Q20 27 17 28 Z" fill="${c.jacket}"/></g>`);
  out.push(sparkle(103, 24, 4.2, '#fff'));
  out.push(`<circle cx="98" cy="46" r="3" fill="#fff" opacity="0.85"/><circle cx="93" cy="42" r="2.8" fill="#fff" opacity="0.85"/><circle cx="92" cy="48" r="2.8" fill="#fff" opacity="0.85"/><circle cx="98" cy="42" r="2.8" fill="#fff" opacity="0.85"/><circle cx="95.5" cy="45" r="2.4" fill="${c.accent}"/>`);
  out.push(sparkle(17, 51, 2.6, '#fff'));
  out.push(legs(c, { sock: c.strip, cuff: c.accent }));
  out.push(torsoBase(c));
  out.push(`<path d="M60 68 L60 89" stroke="${c.accent}" stroke-width="3" stroke-linecap="round"/>`);
  for (const y of [73, 80, 87]) out.push(`<circle cx="60" cy="${y}" r="2.2" fill="${c.accent}" stroke="${INK}" stroke-width="1.6"/>`);
  out.push(`<path d="M48 67 Q60 73 72 67" fill="none" stroke="${c.accent}" stroke-width="3" stroke-linecap="round"/>`);
  out.push(limb('M46 74 C38 79 36 86 40 92', c.sleeve, 9));
  out.push(hand(41.5, 92.5, c.skin, 5));
  out.push(limb('M74 74 C81 72 86 67 88 63', c.sleeve, 9));
  out.push(`<path d="M87 66 L108 54 Q111 57 107 62 L91 72 Z" fill="#ff9f43" ${OUT}/>`);
  out.push(`<path d="M93 63 L95 66 M99 59 L101 62 M104 56 L106 59" stroke="#e07a1f" stroke-width="1.8" stroke-linecap="round"/>`);
  out.push(`<path d="M88 66 C82 60 78 60 75 60 C79 64 82 67 88 69 Z" fill="${c.jacket}" ${OUT_S}/>`);
  out.push(`<path d="M88 67 C83 64 80 64 77 64 C80 67 83 69 88 70 Z" fill="${c.jacket}" ${OUT_S}/>`);
  out.push(hand(88, 65, c.skin, 5));
  out.push(`<path d="M48.5 29 C43 16 42 6 48.5 5 C55 5 57 17 56.5 27 Z" fill="${c.accessory}" ${OUT}/>`);
  out.push(`<path d="M71.5 29 C77 16 79 6 72 5 C65.5 5 63.5 16 63 26 Z" fill="${c.accessory}" ${OUT}/>`);
  out.push(`<path d="M49.8 24 C46.5 15 46 9.2 49.2 8.6 C52 8.6 53.2 16 53 23.5 Z" fill="${c.accessoryAlt}"/>`);
  out.push(`<path d="M70.2 24 C73.4 15 74.4 9.4 71.6 8.8 C68.6 8.8 67.2 16 67.2 23 Z" fill="${c.accessoryAlt}"/>`);
  out.push(`<circle cx="60" cy="45" r="21.5" fill="${c.skin}" ${OUT}/>`);
  out.push(`<path d="M53 25 Q56 19.5 60 23 Q64 19 67 25 Q62 24 60 27 Q57 24 53 25 Z" fill="${c.skin}" ${OUT_S}/>`);
  out.push(`<ellipse cx="51.2" cy="44.6" rx="3.3" ry="4.4" fill="${EYE}"/><circle cx="52.3" cy="42.9" r="1.3" fill="#fff"/><circle cx="50.3" cy="45.8" r="0.62" fill="#fff" opacity="0.85"/>`);
  out.push(`<ellipse cx="68.8" cy="44.6" rx="3.3" ry="4.4" fill="${EYE}"/><circle cx="69.9" cy="42.9" r="1.3" fill="#fff"/><circle cx="67.9" cy="45.8" r="0.62" fill="#fff" opacity="0.85"/>`);
  out.push(`<path d="M46.5 37.2 Q51 34.8 55.6 37.4 M73.5 37.2 Q69 34.8 64.4 37.4" fill="none" stroke="${INK}" stroke-width="2.3" stroke-linecap="round"/>`);
  out.push(`<path d="M57.5 50.5 L62.5 50.5 L60 53.5 Z" fill="${c.accessoryAlt}" ${OUT_S}/>`);
  out.push(`<path d="M60 53.5 L60 55.6 M60 55.6 Q56 58.6 53.4 55.8 M60 55.6 Q64 58.6 66.6 55.8" fill="none" stroke="${INK}" stroke-width="2.2" stroke-linecap="round"/>`);
  out.push(`<rect x="56.4" y="56.2" width="3.2" height="4.2" rx="1.1" fill="#fff" ${OUT_S}/><rect x="60.4" y="56.2" width="3.2" height="4.2" rx="1.1" fill="#fff" ${OUT_S}/>`);
  out.push(`<path d="M42.5 50.5 L47.5 51.5 M42.5 54 L47.5 53.2 M77.5 50.5 L72.5 51.5 M77.5 54 L72.5 53.2" stroke="${INK}" stroke-width="1.5" stroke-linecap="round" opacity="0.55"/>`);
  out.push(`<ellipse cx="45.2" cy="53.2" rx="3.2" ry="1.9" fill="${c.accessoryAlt}" opacity="0.55"/><ellipse cx="74.8" cy="53.2" rx="3.2" ry="1.9" fill="${c.accessoryAlt}" opacity="0.55"/>`);
  return out.join('');
};

export function renderSkinPortrait(skin: SkinDef): string {
  const drawers: Record<SkinId, Drawer> = {
    classic: drawClassic,
    sunny: drawSunny,
    berry: drawBerry,
    midnight: drawMidnight,
    royal: drawRoyal,
    comet: drawComet,
    ember: drawEmber,
    blossom: drawBlossom,
    hops: drawHops,
    custom: drawCustom,
  };
  const inner = stage(skin) + drawers[skin.id](skin);
  return `<svg viewBox="0 0 120 120" aria-hidden="true" focusable="false" xmlns="http://www.w3.org/2000/svg">${inner}</svg>`;
}
