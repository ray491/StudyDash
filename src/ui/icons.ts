import starFilled from '@tabler/icons/filled/star.svg?raw';
import shieldCheckFilled from '@tabler/icons/filled/shield-check.svg?raw';
import magnetFilled from '@tabler/icons/filled/magnet.svg?raw';
import xOutline from '@tabler/icons/outline/x.svg?raw';
import uploadOutline from '@tabler/icons/outline/upload.svg?raw';
import arrowRightOutline from '@tabler/icons/outline/arrow-right.svg?raw';
import volumeOutline from '@tabler/icons/outline/volume.svg?raw';
import volumeOffOutline from '@tabler/icons/outline/volume-off.svg?raw';
import shoppingBagOutline from '@tabler/icons/outline/shopping-bag.svg?raw';
import shareOutline from '@tabler/icons/outline/share-3.svg?raw';
import trophyOutline from '@tabler/icons/outline/trophy.svg?raw';
import chartBarOutline from '@tabler/icons/outline/chart-bar.svg?raw';
import settingsOutline from '@tabler/icons/outline/settings.svg?raw';
import notesOutline from '@tabler/icons/outline/notes.svg?raw';
import languageOutline from '@tabler/icons/outline/language.svg?raw';
import musicOutline from '@tabler/icons/outline/music.svg?raw';
import rocketOutline from '@tabler/icons/outline/rocket.svg?raw';
import multiplier2xOutline from '@tabler/icons/outline/multiplier-2x.svg?raw';

const ICON_SOURCES = {
  'filled/star': starFilled,
  'filled/shield-check': shieldCheckFilled,
  'filled/magnet': magnetFilled,
  'outline/x': xOutline,
  'outline/upload': uploadOutline,
  'outline/arrow-right': arrowRightOutline,
  'outline/volume': volumeOutline,
  'outline/volume-off': volumeOffOutline,
  'outline/shopping-bag': shoppingBagOutline,
  'outline/share-3': shareOutline,
  'outline/trophy': trophyOutline,
  'outline/chart-bar': chartBarOutline,
  'outline/settings': settingsOutline,
  'outline/notes': notesOutline,
  'outline/language': languageOutline,
  'outline/music': musicOutline,
  'outline/rocket': rocketOutline,
  'outline/multiplier-2x': multiplier2xOutline,
} as const;

export type TablerIconName = keyof typeof ICON_SOURCES;

function iconBody(source: string): string {
  return source
    .replace(/^[\s\S]*?<svg[^>]*>/, '')
    .replace(/<\/svg>\s*$/, '')
    .trim();
}

function isFilled(source: string): boolean {
  return source.includes('fill="currentColor"');
}

/** Returns the inner SVG markup of a Tabler icon. */
export function tablerIconBody(name: TablerIconName): string {
  return iconBody(ICON_SOURCES[name]);
}

/** Returns a full Tabler icon SVG string. */
export function tablerIcon(name: TablerIconName, className = ''): string {
  const source = ICON_SOURCES[name];
  const style = isFilled(source)
    ? 'fill="currentColor"'
    : 'fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"';
  const cls = className ? ` class="${className}"` : '';
  return `<svg${cls} viewBox="0 0 24 24" ${style} aria-hidden="true" focusable="false">${iconBody(source)}</svg>`;
}

/** Replaces placeholder <svg data-tabler="..."> nodes with Tabler icon markup. */
export function hydrateTablerIcons(root: ParentNode = document): void {
  root.querySelectorAll<SVGSVGElement>('svg[data-tabler]').forEach((node) => {
    const name = node.dataset.tabler as TablerIconName;
    const source = ICON_SOURCES[name];
    if (!source) return;
    node.removeAttribute('data-tabler');
    node.classList.add('icon-tabler');
    if (isFilled(source)) {
      node.setAttribute('fill', 'currentColor');
    } else {
      node.setAttribute('fill', 'none');
      node.setAttribute('stroke', 'currentColor');
      if (!node.hasAttribute('stroke-width')) node.setAttribute('stroke-width', '2');
      node.setAttribute('stroke-linecap', 'round');
      node.setAttribute('stroke-linejoin', 'round');
    }
    node.innerHTML = iconBody(source);
  });
}
