/** Runner characters sold in the star shop. Classic is the built-in 3D runner; the other skins use CC0 avatars from mint.gg. */

import { renderSkinPortrait } from './skinPortraits';

export type SkinId =
  | 'classic'
  | 'sunny'
  | 'berry'
  | 'midnight'
  | 'royal'
  | 'comet'
  | 'ember'
  | 'blossom'
  | 'hops';

export const ACCESSORY_KINDS = ['cap', 'ears', 'headphones', 'crown', 'bubble', 'knight', 'petals', 'bunny'] as const;
export type AccessoryKind = 'none' | (typeof ACCESSORY_KINDS)[number];

export const EXTRA_KINDS = ['cape', 'scepter', 'shield', 'sword', 'wings', 'tail', 'scarf'] as const;
export type ExtraKind = (typeof EXTRA_KINDS)[number];

export interface SkinColors {
  /** Skin or fur tone. */
  skin: string;
  /** Jacket body. */
  jacket: string;
  /** Jacket hem, hood, and sleeve bands. */
  jacketDark: string;
  /** Sleeves, socks, and zip. */
  sleeve: string;
  /** Shoe body. */
  shoes: string;
  sole: string;
  /** Backpack, cuffs, shoe heel, and hair tie. */
  accent: string;
  accentDark: string;
  /** Shorts and thighs. */
  pants: string;
  pantsLight: string;
  /** Reflective strip on the backpack. */
  strip: string;
  hair: string;
  accessory: string;
  accessoryAlt: string;
}

export interface SkinDef {
  id: SkinId;
  /** Price in stars. 0 means the character is owned from the start. */
  price: number;
  /** CC0 avatar slug from mint.gg. Files live in public/models/avatars. */
  model?: string;
  accessory: AccessoryKind;
  /** Extra costume pieces drawn on the 3D runner. */
  extras?: readonly ExtraKind[];
  colors: SkinColors;
  /** Shop portrait tile colors. */
  backdrop: string;
  backdropDot: string;
}

export const DEFAULT_SKIN: SkinId = 'classic';

export const SKINS: readonly SkinDef[] = [
  {
    id: 'classic',
    price: 0,
    accessory: 'none',
    colors: {
      skin: '#f2b78d',
      jacket: '#0f9fb2',
      jacketDark: '#0b7f90',
      sleeve: '#fff6e6',
      shoes: '#fff6e6',
      sole: '#fffdf8',
      accent: '#ff7a1f',
      accentDark: '#d9580f',
      pants: '#27354b',
      pantsLight: '#30425d',
      strip: '#ffc81e',
      hair: '#4a2c1a',
      accessory: '#ff7a1f',
      accessoryAlt: '#d9580f',
    },
    backdrop: '#c8f2ef',
    backdropDot: '#a3e2dd',
  },
  {
    id: 'sunny',
    price: 25,
    model: 'bumblebee',
    accessory: 'cap',
    colors: {
      skin: '#f6c39a',
      jacket: '#ffc21a',
      jacketDark: '#e09a14',
      sleeve: '#fff6e6',
      shoes: '#2b7fff',
      sole: '#fffdf8',
      accent: '#2b7fff',
      accentDark: '#1f5cc4',
      pants: '#2f4f6f',
      pantsLight: '#3a6088',
      strip: '#fff6e6',
      hair: '#6b3e1f',
      accessory: '#2b7fff',
      accessoryAlt: '#1f5cc4',
    },
    backdrop: '#fff1b8',
    backdropDot: '#ffe07a',
  },
  {
    id: 'berry',
    price: 50,
    model: 'pink-fox',
    accessory: 'ears',
    colors: {
      skin: '#f6c39a',
      jacket: '#ff4f8f',
      jacketDark: '#d93c72',
      sleeve: '#ffe3ec',
      shoes: '#7c4dff',
      sole: '#fffdf8',
      accent: '#7c4dff',
      accentDark: '#5a33cc',
      pants: '#3b2a5c',
      pantsLight: '#4a3770',
      strip: '#ffd23f',
      hair: '#ff9ec4',
      accessory: '#ff4f8f',
      accessoryAlt: '#ffe3ec',
    },
    backdrop: '#ffe0ed',
    backdropDot: '#ffc0dc',
  },
  {
    id: 'midnight',
    price: 80,
    model: 'neon-robot',
    accessory: 'headphones',
    extras: ['scarf'],
    colors: {
      skin: '#eeb98f',
      jacket: '#232a55',
      jacketDark: '#161b3a',
      sleeve: '#2d3568',
      shoes: '#24305e',
      sole: '#e8f4ff',
      accent: '#17d6e9',
      accentDark: '#0e9fb2',
      pants: '#161a2e',
      pantsLight: '#232843',
      strip: '#ff4d8d',
      hair: '#14131c',
      accessory: '#17d6e9',
      accessoryAlt: '#ff4d8d',
    },
    backdrop: '#d3ddff',
    backdropDot: '#b3c8ff',
  },
  {
    id: 'royal',
    price: 110,
    model: 'pig-lord',
    accessory: 'crown',
    extras: ['cape', 'scepter'],
    colors: {
      skin: '#f2b78d',
      jacket: '#6d3bd1',
      jacketDark: '#5129a6',
      sleeve: '#f1e6ff',
      shoes: '#fff6e6',
      sole: '#fffdf8',
      accent: '#ffc81e',
      accentDark: '#c98f0e',
      pants: '#2c2350',
      pantsLight: '#3a2f66',
      strip: '#fff6e6',
      hair: '#5a3418',
      accessory: '#ffc81e',
      accessoryAlt: '#ff4d6d',
    },
    backdrop: '#e9ddff',
    backdropDot: '#d3bdff',
  },
  {
    id: 'comet',
    price: 150,
    model: 'cosmonaut',
    accessory: 'bubble',
    colors: {
      skin: '#cfe6f7',
      jacket: '#eef7ff',
      jacketDark: '#b9d6f2',
      sleeve: '#d7efff',
      shoes: '#3aa5ff',
      sole: '#fffdf8',
      accent: '#3aa5ff',
      accentDark: '#1f7fe0',
      pants: '#283a66',
      pantsLight: '#35508a',
      strip: '#ffe066',
      hair: '#bfe4ff',
      accessory: '#8fe6ff',
      accessoryAlt: '#f4fbff',
    },
    backdrop: '#2b3f8c',
    backdropDot: '#3f58b5',
  },
  {
    id: 'ember',
    price: 200,
    model: 'knight',
    accessory: 'knight',
    extras: ['shield', 'sword'],
    colors: {
      skin: '#f2b78d',
      jacket: '#c9343a',
      jacketDark: '#9c2228',
      sleeve: '#b9c4d6',
      shoes: '#cfd8e6',
      sole: '#fffdf8',
      accent: '#2b7fff',
      accentDark: '#1f5cc4',
      pants: '#33354a',
      pantsLight: '#44465f',
      strip: '#e63946',
      hair: '#7a4a24',
      accessory: '#d7deea',
      accessoryAlt: '#ffc81e',
    },
    backdrop: '#ffe0d2',
    backdropDot: '#ffc2aa',
  },
  {
    id: 'blossom',
    price: 260,
    model: 'fawn-fairy',
    accessory: 'petals',
    extras: ['wings'],
    colors: {
      skin: '#8fe3c8',
      jacket: '#4ecb8b',
      jacketDark: '#2e9e69',
      sleeve: '#ffd6ec',
      shoes: '#8a5cf6',
      sole: '#fffdf8',
      accent: '#ff7ab8',
      accentDark: '#d94f8f',
      pants: '#5b3a8e',
      pantsLight: '#714bb0',
      strip: '#ffe066',
      hair: '#ff7ab8',
      accessory: '#ff7ab8',
      accessoryAlt: '#ffe066',
    },
    backdrop: '#e6ddff',
    backdropDot: '#cfc1ff',
  },
  {
    id: 'hops',
    price: 320,
    model: 'rabbit-wizard',
    accessory: 'bunny',
    extras: ['tail'],
    colors: {
      skin: '#f8f2e8',
      jacket: '#e23b45',
      jacketDark: '#b02630',
      sleeve: '#e23b45',
      shoes: '#ffd23f',
      sole: '#fff6e6',
      accent: '#ffd23f',
      accentDark: '#c9950e',
      pants: '#5c4033',
      pantsLight: '#74523f',
      strip: '#fff6e6',
      hair: '#f8f2e8',
      accessory: '#fff8ee',
      accessoryAlt: '#ff9ec4',
    },
    backdrop: '#d6f2ff',
    backdropDot: '#b5e4fa',
  },
];

export function isSkinId(value: unknown): value is SkinId {
  return typeof value === 'string' && SKINS.some((skin) => skin.id === value);
}

export function getSkin(id: SkinId): SkinDef {
  return SKINS.find((skin) => skin.id === id) ?? SKINS[0];
}

/** Drawn portrait of a shop character. */
export function skinPortraitSvg(skin: SkinDef): string {
  return renderSkinPortrait(skin);
}
