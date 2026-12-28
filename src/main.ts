import './style.css';
import './home.css';
import { DIFFICULTY_OPTIONS, type Difficulty, type Question, type QuizTrigger } from './types';
import {
  RunnerGame,
  type ActivePowerup,
  type PowerupKind,
  type PowerupPickup,
  type RunnerHud,
  type StarPickup,
} from './game/RunnerGame';
import { getWorldAssets, type WorldAssets } from './game/polyhaven';
import { avatarPortraitUrl } from './game/avatars';
import {
  CUSTOM_ACCESSORIES,
  CUSTOM_JACKET_COLORS,
  CUSTOM_SKIN_ID,
  DEFAULT_CUSTOM_SKIN,
  DEFAULT_SKIN,
  SKINS,
  buildCustomSkin,
  getSkin,
  isCustomAccessory,
  isCustomJacketColorId,
  isSkinId,
  normalizeCustomSkin,
  skinPortraitSvg,
  type CustomAccessory,
  type CustomJacketColor,
  type CustomSkinConfig,
  type SkinId,
} from './game/skins';
import { extractDocument } from './quiz/extract';
import { buildQuiz } from './quiz/generate';
import { QuizOverlay } from './ui/QuizOverlay';
import { el } from './ui/dom';
import { hydrateTablerIcons, tablerIcon, tablerIconBody } from './ui/icons';
import { audio } from './audio/AudioEngine';
import {
  LANGUAGE_OPTIONS,
  applyTranslations,
  localeForLanguage,
  setActiveLanguage,
  t,
  type Language,
  type TranslationKey,
} from './i18n';

const MAX_FILE_BYTES = 20 * 1024 * 1024;
const QUIZ_BONUS = 100;
const BEST_KEY = 'study-dash-best-score';
const SETTINGS_KEY = 'study-dash-settings';
const LEADERBOARD_KEY = 'study-dash-leaderboard';
const LEADERBOARD_LIMIT = 8;
const PROFILE_KEY = 'study-dash-profile';
const FREE_RUN_PRICE = 60;

interface AppSettings {
  language: Language;
  music: boolean;
  sfx: boolean;
}

interface LeaderboardEntry {
  score: number;
  distance: number;
  correct: number;
  total: number;
  stars: number;
  difficulty: Difficulty;
  date: number;
}

interface PlayerProfile {
  /** Stars saved for the shop. Each star collected on the track adds one. */
  stars: number;
  ownedSkins: SkinId[];
  equippedSkin: SkinId;
  /** Jacket color and accessory for the custom skin. */
  customSkin: CustomSkinConfig;
  freeRunUnlocked: boolean;
  /** Best distance in a free run, in meters. */
  bestFreeDistance: number;
}

const SKIN_NAME_KEYS: Record<SkinId, TranslationKey> = {
  classic: 'skin.classic',
  sunny: 'skin.sunny',
  berry: 'skin.berry',
  midnight: 'skin.midnight',
  royal: 'skin.royal',
  comet: 'skin.comet',
  ember: 'skin.ember',
  blossom: 'skin.blossom',
  hops: 'skin.hops',
  custom: 'skin.custom',
};

const SKIN_TAG_KEYS: Record<SkinId, TranslationKey> = {
  classic: 'skin.classicTag',
  sunny: 'skin.sunnyTag',
  berry: 'skin.berryTag',
  midnight: 'skin.midnightTag',
  royal: 'skin.royalTag',
  comet: 'skin.cometTag',
  ember: 'skin.emberTag',
  blossom: 'skin.blossomTag',
  hops: 'skin.hopsTag',
  custom: 'skin.customTag',
};

function customColorName(color: CustomJacketColor): string {
  switch (color.id) {
    case 'teal':
      return t('custom.colorTeal');
    case 'yellow':
      return t('custom.colorYellow');
    case 'orange':
      return t('custom.colorOrange');
    case 'pink':
      return t('custom.colorPink');
    case 'purple':
      return t('custom.colorPurple');
    case 'midnight':
      return t('custom.colorMidnight');
    case 'green':
      return t('custom.colorGreen');
    case 'blue':
      return t('custom.colorBlue');
    default:
      return color.id;
  }
}

function customAccessoryName(accessory: CustomAccessory): string {
  switch (accessory) {
    case 'cap':
      return t('custom.accCap');
    case 'ears':
      return t('custom.accEars');
    case 'headphones':
      return t('custom.accHeadphones');
    case 'crown':
      return t('custom.accCrown');
    case 'halo':
      return t('custom.accHalo');
  }
}

const STAR_ICON_SVG = tablerIcon('filled/star', 'shop-star').replace(
  'fill="currentColor"',
  'fill="#ffc81e" stroke="#1f232b" stroke-width="1.6" stroke-linejoin="round"',
);

const FREE_RUN_ICON =
  '<svg viewBox="0 0 48 48" aria-hidden="true" focusable="false"><rect x="2" y="2" width="44" height="44" rx="13" fill="#5cc0e0" stroke="#1f232b" stroke-width="3.4"/><g transform="translate(12 12)" fill="none" stroke="#fff6d6" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">' +
  tablerIconBody('outline/rocket') +
  '</g></svg>';

hydrateTablerIcons();

const DEFAULT_SETTINGS: AppSettings = { language: 'en', music: true, sfx: true };

function byId<T extends HTMLElement>(id: string): T {
  const node = document.getElementById(id);
  if (!node) throw new Error(`Missing #${id} in index.html`);
  return node as T;
}

const uploadScreen = byId<HTMLElement>('upload-screen');
const gameScreen = byId<HTMLElement>('game-screen');
const playDialog = byId<HTMLDialogElement>('play-dialog');
const playBtn = byId<HTMLButtonElement>('play-btn');
const playCloseBtn = byId<HTMLButtonElement>('play-close');
const recordsDialog = byId<HTMLDialogElement>('records-dialog');
const recordsBtn = byId<HTMLButtonElement>('records-btn');
const recordsCloseBtn = byId<HTMLButtonElement>('records-close');
const recordsBestScore = byId<HTMLElement>('records-best-score');
const recordsBestNote = byId<HTMLElement>('records-best-note');
const recordsFree = byId<HTMLElement>('records-free');
const recordsPlayBtn = byId<HTMLButtonElement>('records-play-btn');
const leaderboardDialog = byId<HTMLDialogElement>('leaderboard-dialog');
const leaderboardBtn = byId<HTMLButtonElement>('leaderboard-btn');
const leaderboardCloseBtn = byId<HTMLButtonElement>('leaderboard-close');
const leaderboardPlayBtn = byId<HTMLButtonElement>('leaderboard-play-btn');
const leaderboardList = byId<HTMLOListElement>('leaderboard-list');
const leaderboardEmpty = byId<HTMLElement>('leaderboard-empty');
const shopDialog = byId<HTMLDialogElement>('shop-dialog');
const shopBtn = byId<HTMLButtonElement>('shop-btn');
const shopCloseBtn = byId<HTMLButtonElement>('shop-close');
const shopGrid = byId<HTMLElement>('shop-grid');
const shopCustom = byId<HTMLElement>('shop-custom');
const shopFree = byId<HTMLElement>('shop-free');
const shopStars = byId<HTMLElement>('shop-stars');
const shopNote = byId<HTMLElement>('shop-note');
const walletChip = byId<HTMLButtonElement>('wallet-chip');
const walletStars = byId<HTMLElement>('wallet-stars');
const freeRunBtn = byId<HTMLButtonElement>('free-run-btn');
const settingsDialog = byId<HTMLDialogElement>('settings-dialog');
const settingsBtn = byId<HTMLButtonElement>('settings-btn');
const settingsCloseBtn = byId<HTMLButtonElement>('settings-close');
const settingsDoneBtn = byId<HTMLButtonElement>('settings-done');
const languageGroup = byId<HTMLElement>('language-options');
const musicToggle = byId<HTMLButtonElement>('music-toggle');
const musicToggleLabel = byId<HTMLElement>('music-toggle-label');
const sfxToggle = byId<HTMLButtonElement>('sfx-toggle');
const sfxToggleLabel = byId<HTMLElement>('sfx-toggle-label');
const shareBtn = byId<HTMLButtonElement>('share-btn');
const menuToast = byId<HTMLElement>('menu-toast');
const howDialog = byId<HTMLDialogElement>('how-dialog');
const howCloseBtn = byId<HTMLButtonElement>('how-close');
const howDoneBtn = byId<HTMLButtonElement>('how-done');
const uploadForm = byId<HTMLFormElement>('upload-form');
const fileInput = byId<HTMLInputElement>('file-input');
const dropzone = byId<HTMLLabelElement>('dropzone');
const dropzoneTitle = byId<HTMLElement>('dropzone-title');
const dropzoneHint = byId<HTMLElement>('dropzone-hint');
const fileChip = byId<HTMLElement>('file-chip');
const fileChipIcon = byId<HTMLElement>('file-chip-icon');
const fileChipName = byId<HTMLElement>('file-chip-name');
const fileChipSize = byId<HTMLElement>('file-chip-size');
const difficultyGroup = byId<HTMLElement>('difficulty-group');
const formError = byId<HTMLElement>('form-error');
const startBtn = byId<HTMLButtonElement>('start-btn');
const startBtnLabel = byId<HTMLElement>('start-btn-label');
const startSpinner = byId<HTMLElement>('start-spinner');
const startArrow = byId<HTMLElement>('start-arrow');
const gameContainer = byId<HTMLElement>('game-container');
const hudDistance = byId<HTMLElement>('hud-distance');
const hudDifficulty = byId<HTMLElement>('hud-difficulty');
const hudStars = byId<HTMLElement>('hud-stars');
const hudScore = byId<HTMLElement>('hud-score');
const comboBadge = byId<HTMLElement>('combo-badge');
const comboX = byId<HTMLElement>('combo-x');
const fxLayer = byId<HTMLElement>('fx-layer');
const powerupStack = byId<HTMLElement>('powerup-stack');
const exitBtn = byId<HTMLButtonElement>('exit-btn');
const soundBtn = byId<HTMLButtonElement>('sound-btn');
const controlsHint = byId<HTMLElement>('controls-hint');
const quizLayer = byId<HTMLElement>('quiz-layer');
const gameoverLayer = byId<HTMLElement>('gameover-layer');

const quiz = new QuizOverlay(quizLayer);

let selectedFile: File | null = null;
let difficulty: Difficulty = 'medium';
let loading = false;
let game: RunnerGame | null = null;
let bank: Question[] = [];
let usedIds = new Set<string>();
let answered = 0;
let correct = 0;
let quizOpen = false;
let starPoints = 0;
let stars = 0;
let shownScore = 0;
let shownCombo = 0;
let toastTimer = 0;
let demoLoading = false;
let settings: AppSettings = loadSettings();
let profile: PlayerProfile = loadProfile();
let freeRun = false;
let freeRunLoading = false;
let shopNoteTimer = 0;
const coarsePointer = window.matchMedia('(pointer: coarse)').matches;

function totalScore(): number {
  return starPoints + correct * QUIZ_BONUS;
}

function formatScore(value: number): string {
  return value.toLocaleString(localeForLanguage(settings.language));
}

function difficultyLabel(id: Difficulty): string {
  if (id === 'easy') return t('difficulty.easy');
  if (id === 'hard') return t('difficulty.hard');
  return t('difficulty.medium');
}

function popNode(node: HTMLElement | null): void {
  if (!node) return;
  node.classList.remove('pop');
  void node.offsetWidth;
  node.classList.add('pop');
}

function showToast(message: string): void {
  window.clearTimeout(toastTimer);
  menuToast.hidden = true;
  menuToast.textContent = message;
  void menuToast.offsetWidth;
  menuToast.hidden = false;
  toastTimer = window.setTimeout(() => {
    menuToast.hidden = true;
  }, 3400);
}

function updateScore(pop: boolean): void {
  const score = totalScore();
  if (score === shownScore) return;
  shownScore = score;
  hudScore.textContent = formatScore(score);
  if (pop) popNode(hudScore.parentElement);
}

function setCombo(value: number): void {
  if (value === shownCombo) return;
  const previous = shownCombo;
  shownCombo = value;
  if (value < 2) {
    comboBadge.hidden = true;
    comboBadge.classList.remove('is-hot', 'is-blazing', 'pop');
    return;
  }
  comboBadge.hidden = false;
  comboX.textContent = `×${Math.min(value, 5)}`;
  comboBadge.classList.toggle('is-hot', value >= 6 && value < 10);
  comboBadge.classList.toggle('is-blazing', value >= 10);
  if (value > previous) popNode(comboBadge);
}

const POWERUP_ICONS: Record<PowerupKind, string> = {
  shield: tablerIcon('filled/shield-check').replaceAll('currentColor', '#fff6e6'),
  magnet: tablerIcon('filled/magnet').replaceAll('currentColor', '#fff6e6'),
  double: tablerIcon('outline/multiplier-2x')
    .replaceAll('currentColor', '#fff6e6')
    .replace('stroke-width="2"', 'stroke-width="2.6"'),
};

const POWERUP_NAME_KEYS: Record<PowerupKind, TranslationKey> = {
  shield: 'powerup.shield',
  magnet: 'powerup.magnet',
  double: 'powerup.double',
};

interface PowerupBadge {
  root: HTMLElement;
  time: HTMLElement;
  fill: HTMLElement;
}

const powerupBadges = new Map<PowerupKind, PowerupBadge>();

function createPowerupBadge(kind: PowerupKind): PowerupBadge {
  const root = el('div', `powerup-badge pu-${kind}`);
  const icon = el('span', 'powerup-icon');
  icon.innerHTML = POWERUP_ICONS[kind];
  const info = el('span', 'powerup-info');
  const name = el('span', 'powerup-name', t(POWERUP_NAME_KEYS[kind]));
  const time = el('span', 'powerup-time', '');
  info.append(name, time);
  const meter = el('span', 'powerup-meter');
  const fill = el('i');
  meter.append(fill);
  root.append(icon, info, meter);
  return { root, time, fill };
}

function updatePowerupHud(list: ActivePowerup[]): void {
  const active = new Set<PowerupKind>();
  for (const item of list) {
    active.add(item.kind);
    let badge = powerupBadges.get(item.kind);
    if (!badge) {
      badge = createPowerupBadge(item.kind);
      powerupBadges.set(item.kind, badge);
      powerupStack.append(badge.root);
    }
    badge.time.textContent = `${item.remaining.toFixed(1)}s`;
    const ratio = Math.max(0, Math.min(1, item.remaining / item.duration));
    badge.fill.style.width = `${(ratio * 100).toFixed(1)}%`;
    badge.root.classList.toggle('is-ending', item.remaining <= 1.5);
  }
  for (const [kind, badge] of powerupBadges) {
    if (active.has(kind)) continue;
    badge.root.remove();
    powerupBadges.delete(kind);
  }
}

function clearPowerupHud(): void {
  powerupBadges.clear();
  powerupStack.replaceChildren();
}

function applyHud(stats: RunnerHud): void {
  hudDistance.textContent = `${stats.distance} m`;
  if (stats.stars !== stars) {
    stars = stats.stars;
    hudStars.textContent = String(stars);
    popNode(hudStars.parentElement);
  }
  starPoints = stats.starPoints;
  setCombo(stats.combo);
  updatePowerupHud(stats.powerups);
  updateScore(false);
}

function resetRunStats(): void {
  starPoints = 0;
  stars = 0;
  shownScore = 0;
  shownCombo = 0;
  hudStars.textContent = '0';
  hudScore.textContent = '0';
  comboBadge.hidden = true;
  comboBadge.classList.remove('is-hot', 'is-blazing', 'pop');
  fxLayer.replaceChildren();
  clearPowerupHud();
}

function addFxPopup(popup: HTMLElement, left: number, top: number): void {
  popup.style.left = `${left.toFixed(1)}%`;
  popup.style.top = `${top.toFixed(1)}%`;
  while (fxLayer.childElementCount >= 14) fxLayer.firstElementChild?.remove();
  fxLayer.append(popup);
  window.setTimeout(() => popup.remove(), 900);
}

function showStarPopup(pickup: StarPickup): void {
  // Stars fall in quick bursts, so fan the numbers around the runner instead of stacking them.
  const slot = Math.max(0, pickup.combo - 1);
  const fanX = [-6, 6, -3, 8, -8, 3, -5, 5][slot % 8];
  const fanY = [-2, -7, -12, -5, -10, -15][slot % 6];
  const left = Math.min(94, Math.max(6, pickup.nx * 100 + fanX - (pickup.label ? 4 : 0)));
  const top = Math.min(84, Math.max(14, pickup.ny * 100 + fanY - (pickup.label ? 6 : 0)));
  const popup = el(
    'div',
    `fx-popup${pickup.label ? ' is-label' : ''}`,
    pickup.label ? `${pickup.label} +${pickup.points}` : `+${pickup.points}`,
  );
  addFxPopup(popup, left, top);
}

function showPowerupPopup(pickup: PowerupPickup): void {
  const popup = el('div', `fx-popup is-powerup pu-${pickup.kind}`, t(POWERUP_NAME_KEYS[pickup.kind]));
  const left = Math.min(80, Math.max(20, pickup.nx * 100));
  const top = Math.min(66, Math.max(22, pickup.ny * 100 - 8));
  addFxPopup(popup, left, top);
}

function showMilestone(meters: number): void {
  const cheer =
    meters >= 500
      ? t('fx.legendaryPace')
      : meters >= 300
        ? t('fx.flyingNow')
        : meters >= 200
          ? t('fx.greatPace')
          : t('fx.keepGoing');
  const card = el('div', 'fx-milestone');
  card.append(el('strong', undefined, `${meters} m!`), el('span', undefined, cheer));
  while (fxLayer.childElementCount >= 12) fxLayer.firstElementChild?.remove();
  fxLayer.append(card);
  window.setTimeout(() => card.remove(), 1500);
}

function readBestScore(): number {
  try {
    const raw = window.localStorage.getItem(BEST_KEY);
    const value = raw ? Number(raw) : 0;
    return Number.isFinite(value) && value > 0 ? Math.floor(value) : 0;
  } catch {
    return 0;
  }
}

function writeBestScore(value: number): void {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be blocked; the best score then lasts for this visit only.
  }
}

function loadSettings(): AppSettings {
  try {
    const raw = window.localStorage.getItem(SETTINGS_KEY);
    if (!raw) return { ...DEFAULT_SETTINGS };
    const parsed = JSON.parse(raw) as Partial<AppSettings>;
    const language: Language = parsed.language === 'es' || parsed.language === 'fr' ? parsed.language : 'en';
    return {
      language,
      music: parsed.music !== false,
      sfx: parsed.sfx !== false,
    };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

function saveSettings(): void {
  try {
    window.localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // Storage can be blocked; settings then last for this visit only.
  }
}

function applySettings(): void {
  setActiveLanguage(settings.language);
  audio.setMusicEnabled(settings.music);
  audio.setSfxEnabled(settings.sfx);
}

function updateSettingsUi(): void {
  for (const option of LANGUAGE_OPTIONS) {
    const button = languageGroup.querySelector<HTMLButtonElement>(`[data-language="${option.id}"]`);
    if (!button) continue;
    button.textContent = option.label;
    button.setAttribute('aria-checked', String(option.id === settings.language));
  }
  musicToggle.setAttribute('aria-checked', String(settings.music));
  musicToggle.classList.toggle('is-on', settings.music);
  musicToggleLabel.textContent = settings.music ? t('common.on') : t('common.off');
  sfxToggle.setAttribute('aria-checked', String(settings.sfx));
  sfxToggle.classList.toggle('is-on', settings.sfx);
  sfxToggleLabel.textContent = settings.sfx ? t('common.on') : t('common.off');
}

function refreshLanguageUi(): void {
  applyTranslations(document);
  updateSettingsUi();
  updateSoundUi();
  updateFileUI();
  updateControlsHint();
  updateRecordsDialog();
  renderLeaderboard();
  updateWalletUi();
  renderShop();
  if (!loading) startBtnLabel.textContent = t('play.build');
}

function setSettings(patch: Partial<AppSettings>): void {
  const languageChanged = patch.language !== undefined && patch.language !== settings.language;
  settings = { ...settings, ...patch };
  applySettings();
  saveSettings();
  updateSettingsUi();
  updateSoundUi();
  if (languageChanged) refreshLanguageUi();
}

function loadLeaderboard(): LeaderboardEntry[] {
  try {
    const raw = window.localStorage.getItem(LEADERBOARD_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((entry): entry is LeaderboardEntry => {
        if (!entry || typeof entry !== 'object') return false;
        const item = entry as Partial<LeaderboardEntry>;
        return (
          typeof item.score === 'number' &&
          Number.isFinite(item.score) &&
          typeof item.distance === 'number' &&
          Number.isFinite(item.distance) &&
          typeof item.correct === 'number' &&
          Number.isFinite(item.correct) &&
          typeof item.total === 'number' &&
          Number.isFinite(item.total) &&
          typeof item.stars === 'number' &&
          Number.isFinite(item.stars) &&
          (item.difficulty === 'easy' || item.difficulty === 'medium' || item.difficulty === 'hard') &&
          typeof item.date === 'number' &&
          Number.isFinite(item.date)
        );
      })
      .sort((a, b) => b.score - a.score || b.distance - a.distance || b.date - a.date)
      .slice(0, LEADERBOARD_LIMIT);
  } catch {
    return [];
  }
}

function saveLeaderboardEntry(entry: LeaderboardEntry): void {
  const next = [...loadLeaderboard(), entry]
    .sort((a, b) => b.score - a.score || b.distance - a.distance || b.date - a.date)
    .slice(0, LEADERBOARD_LIMIT);
  try {
    window.localStorage.setItem(LEADERBOARD_KEY, JSON.stringify(next));
  } catch {
    // Storage can be blocked; the leaderboard then lasts for this visit only.
  }
}

function renderLeaderboard(): void {
  const entries = loadLeaderboard();
  leaderboardEmpty.hidden = entries.length > 0;
  leaderboardList.hidden = entries.length === 0;
  leaderboardList.replaceChildren();
  entries.forEach((entry, index) => {
    const row = el('li', 'leaderboard-row');
    const rank = el('span', 'leaderboard-rank', String(index + 1));
    const main = el('div', 'leaderboard-main');
    main.append(el('strong', 'leaderboard-score', formatScore(entry.score)));
    main.append(
      el(
        'span',
        'leaderboard-meta',
        t('leaderboard.meta', {
          distance: entry.distance,
          correct: entry.correct,
          total: entry.total,
          difficulty: difficultyLabel(entry.difficulty),
        }),
      ),
    );
    const date = new Date(entry.date);
    const when = el(
      'time',
      'leaderboard-date',
      date.toLocaleDateString(localeForLanguage(settings.language), { month: 'short', day: 'numeric' }),
    );
    when.dateTime = date.toISOString();
    row.append(rank, main, when);
    leaderboardList.append(row);
  });
}

function loadProfile(): PlayerProfile {
  const fallback: PlayerProfile = {
    stars: 0,
    ownedSkins: [DEFAULT_SKIN, CUSTOM_SKIN_ID],
    equippedSkin: DEFAULT_SKIN,
    customSkin: { ...DEFAULT_CUSTOM_SKIN },
    freeRunUnlocked: false,
    bestFreeDistance: 0,
  };
  try {
    const raw = window.localStorage.getItem(PROFILE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<PlayerProfile> | null;
    if (!parsed || typeof parsed !== 'object') return fallback;
    const stars =
      typeof parsed.stars === 'number' && Number.isFinite(parsed.stars) ? Math.max(0, Math.floor(parsed.stars)) : 0;
    const owned = Array.isArray(parsed.ownedSkins) ? parsed.ownedSkins.filter(isSkinId) : [];
    const ownedSkins = Array.from(new Set<SkinId>([DEFAULT_SKIN, CUSTOM_SKIN_ID, ...owned]));
    const equippedSkin =
      isSkinId(parsed.equippedSkin) && ownedSkins.includes(parsed.equippedSkin) ? parsed.equippedSkin : DEFAULT_SKIN;
    const customSkin = normalizeCustomSkin(parsed.customSkin);
    const bestFreeDistance =
      typeof parsed.bestFreeDistance === 'number' && Number.isFinite(parsed.bestFreeDistance)
        ? Math.max(0, Math.floor(parsed.bestFreeDistance))
        : 0;
    return {
      stars,
      ownedSkins,
      equippedSkin,
      customSkin,
      freeRunUnlocked: parsed.freeRunUnlocked === true,
      bestFreeDistance,
    };
  } catch {
    return fallback;
  }
}

function saveProfile(): void {
  try {
    window.localStorage.setItem(PROFILE_KEY, JSON.stringify(profile));
  } catch {
    // Storage can be blocked; the star bank and skins then last for this visit only.
  }
}

function addStars(count: number): void {
  if (count <= 0) return;
  profile.stars += count;
  saveProfile();
  updateWalletUi();
  popNode(walletChip);
}

function updateWalletUi(): void {
  const text = formatScore(profile.stars);
  walletStars.textContent = text;
  shopStars.textContent = text;
  const label = t('shop.openWallet', { n: profile.stars });
  walletChip.setAttribute('aria-label', label);
  walletChip.title = label;
  freeRunBtn.hidden = !profile.freeRunUnlocked;
}

function showShopNote(message: string): void {
  window.clearTimeout(shopNoteTimer);
  shopNote.textContent = message;
  shopNote.classList.remove('pop');
  if (!message) return;
  void shopNote.offsetWidth;
  shopNote.classList.add('pop');
  shopNoteTimer = window.setTimeout(() => {
    shopNote.textContent = '';
    shopNote.classList.remove('pop');
  }, 3200);
}

function renderFreeRunOffer(): void {
  shopFree.replaceChildren();
  const unlocked = profile.freeRunUnlocked;
  const canUnlock = profile.stars >= FREE_RUN_PRICE;
  shopFree.classList.toggle('is-unlocked', unlocked);

  const icon = el('div', 'shop-free-icon');
  icon.innerHTML = FREE_RUN_ICON;

  const body = el('div', 'shop-free-body');
  const titleRow = el('div', 'shop-free-title-row');
  titleRow.append(el('h4', 'shop-free-title', t('shop.freeTitle')), el('span', 'shop-free-tag', t('shop.freeNoQuiz')));
  body.append(titleRow, el('p', 'shop-free-text', t('shop.freeBody')));

  const actions = el('div', 'shop-free-actions');
  if (unlocked) {
    const start = el('button', 'shop-btn is-start', t('shop.freeStart'));
    start.type = 'button';
    start.dataset.shopAction = 'start-free';
    actions.append(start, el('span', 'shop-hint shop-hint--ok', t('shop.freeUnlockedNote')));
  } else {
    const unlock = el('button', 'shop-btn is-buy');
    unlock.type = 'button';
    unlock.dataset.shopAction = 'unlock-free';
    unlock.disabled = !canUnlock;
    unlock.setAttribute('aria-label', t('shop.freeAria', { n: FREE_RUN_PRICE }));
    const price = el('span', 'shop-price');
    price.innerHTML = STAR_ICON_SVG;
    price.append(el('span', undefined, String(FREE_RUN_PRICE)));
    unlock.append(el('span', undefined, t('shop.freeUnlock')), price);
    actions.append(unlock);
    if (!canUnlock) actions.append(el('span', 'shop-hint', t('shop.needMore', { n: FREE_RUN_PRICE - profile.stars })));
  }

  shopFree.append(icon, body, actions);
}

function renderCustomStudio(): void {
  const config = profile.customSkin;
  const skin = buildCustomSkin(config);
  const name = t('skin.custom');
  const equipped = profile.equippedSkin === CUSTOM_SKIN_ID;
  shopCustom.replaceChildren();
  shopCustom.classList.toggle('is-equipped', equipped);

  const portrait = el('div', 'shop-portrait');
  portrait.innerHTML = skinPortraitSvg(skin);

  const controls = el('div', 'shop-custom-controls');
  controls.append(el('h4', 'shop-skin-name shop-custom-name', name), el('p', 'shop-skin-tag shop-custom-tag', t('skin.customTag')));

  const colorGroup = el('div', 'shop-custom-group shop-custom-colors');
  colorGroup.append(el('span', 'shop-custom-label', t('shop.customJacket')));
  const swatches = el('div', 'shop-custom-swatches');
  for (const color of CUSTOM_JACKET_COLORS) {
    const swatch = el('button', 'shop-swatch');
    swatch.type = 'button';
    swatch.dataset.customColor = color.id;
    swatch.style.background = color.jacket;
    const label = customColorName(color);
    swatch.setAttribute('aria-pressed', String(color.id === config.color));
    swatch.setAttribute('aria-label', label);
    swatch.title = label;
    swatches.append(swatch);
  }
  colorGroup.append(swatches);

  const accGroup = el('div', 'shop-custom-group shop-custom-accs');
  accGroup.append(el('span', 'shop-custom-label', t('shop.customAccessory')));
  const accOptions = el('div', 'shop-custom-accessories');
  for (const accessory of CUSTOM_ACCESSORIES) {
    const option = el('button', 'shop-acc-option', customAccessoryName(accessory));
    option.type = 'button';
    option.dataset.customAccessory = accessory;
    option.setAttribute('aria-pressed', String(accessory === config.accessory));
    accOptions.append(option);
  }
  accGroup.append(accOptions);

  const footer = el('div', 'shop-skin-footer shop-custom-footer');
  if (equipped) {
    const status = el('span', 'shop-btn is-equipped shop-status', t('shop.equipped'));
    status.tabIndex = -1;
    status.dataset.skinStatus = CUSTOM_SKIN_ID;
    status.setAttribute('aria-label', t('shop.equippedAria', { name }));
    footer.append(status);
  } else {
    const button = el('button', 'shop-btn is-equip');
    button.type = 'button';
    button.dataset.shopAction = 'equip';
    button.dataset.skin = CUSTOM_SKIN_ID;
    button.textContent = t('shop.equip');
    button.setAttribute('aria-label', t('shop.equipAria', { name }));
    footer.append(button);
  }

  shopCustom.append(portrait, controls, colorGroup, accGroup, footer);
}

function renderShop(): void {
  shopStars.textContent = formatScore(profile.stars);
  renderCustomStudio();
  shopGrid.replaceChildren();
  for (const skin of SKINS) {
    const owned = profile.ownedSkins.includes(skin.id);
    const equipped = profile.equippedSkin === skin.id;
    const canBuy = profile.stars >= skin.price;
    const name = t(SKIN_NAME_KEYS[skin.id]);

    const card = el('article', `shop-skin${equipped ? ' is-equipped' : ''}`);
    const portrait = el('div', 'shop-portrait');
    if (skin.model) {
      const img = el('img');
      img.src = avatarPortraitUrl(skin.model);
      img.alt = '';
      img.loading = 'lazy';
      img.draggable = false;
      portrait.append(img);
    } else {
      portrait.innerHTML = skinPortraitSvg(skin);
    }
    const info = el('div', 'shop-skin-info');
    info.append(el('h4', 'shop-skin-name', name), el('p', 'shop-skin-tag', t(SKIN_TAG_KEYS[skin.id])));

    const footer = el('div', 'shop-skin-footer');
    if (equipped) {
      // A status label, not a button: Tab skips it, and focus can land on it after a swap.
      const status = el('span', 'shop-btn is-equipped shop-status', t('shop.equipped'));
      status.tabIndex = -1;
      status.dataset.skinStatus = skin.id;
      status.setAttribute('aria-label', t('shop.equippedAria', { name }));
      footer.append(status);
    } else {
      const button = el('button', 'shop-btn');
      button.type = 'button';
      if (owned) {
        button.classList.add('is-equip');
        button.dataset.shopAction = 'equip';
        button.dataset.skin = skin.id;
        button.textContent = t('shop.equip');
        button.setAttribute('aria-label', t('shop.equipAria', { name }));
      } else {
        button.classList.add('is-buy');
        button.dataset.shopAction = 'buy';
        button.dataset.skin = skin.id;
        button.disabled = !canBuy;
        button.setAttribute('aria-label', t('shop.buyAria', { name, n: skin.price }));
        const price = el('span', 'shop-price');
        price.innerHTML = STAR_ICON_SVG;
        price.append(el('span', undefined, String(skin.price)));
        button.append(el('span', undefined, t('shop.buy')), price);
      }
      footer.append(button);
    }
    if (!owned && !canBuy) footer.append(el('span', 'shop-hint', t('shop.needMore', { n: skin.price - profile.stars })));

    card.append(portrait, info, footer);
    shopGrid.append(card);
  }
  renderFreeRunOffer();
}

function openShop(): void {
  menuToast.hidden = true;
  showShopNote('');
  renderShop();
  if (!shopDialog.open) shopDialog.showModal();
}

async function startFreeRun(): Promise<void> {
  if (!profile.freeRunUnlocked || loading || freeRunLoading) return;
  freeRunLoading = true;
  audio.unlock();
  audio.startMusic();
  let assets: WorldAssets | null = null;
  try {
    assets = await getWorldAssets();
  } catch {
    assets = null;
  }
  freeRunLoading = false;
  bank = [];
  usedIds = new Set();
  answered = 0;
  correct = 0;
  try {
    startGame('free', assets);
  } catch (error) {
    audio.stopMusic();
    closeMenuDialogs();
    showToast(error instanceof Error ? error.message : t('play.errWebgl'));
  }
}

function closeMenuDialogs(): void {
  menuToast.hidden = true;
  for (const dialog of [playDialog, recordsDialog, howDialog, leaderboardDialog, shopDialog, settingsDialog]) {
    if (dialog.open) dialog.close();
  }
}

function openPlayDialog(): void {
  menuToast.hidden = true;
  if (!playDialog.open) playDialog.showModal();
}

function updateRecordsDialog(): void {
  const best = readBestScore();
  recordsBestScore.textContent = best > 0 ? formatScore(best) : '—';
  recordsBestNote.textContent = best > 0 ? t('records.noteBest') : t('records.noteEmpty');
  recordsFree.hidden = !profile.freeRunUnlocked;
  if (profile.freeRunUnlocked) {
    recordsFree.textContent = t('records.freeBest', {
      n: profile.bestFreeDistance > 0 ? `${profile.bestFreeDistance} m` : '—',
    });
  }
}

async function loadDemoRun(): Promise<void> {
  if (demoLoading || loading) return;
  demoLoading = true;
  try {
    const response = await fetch(`${import.meta.env.BASE_URL}demo-notes.pdf`);
    if (!response.ok) throw new Error('Demo notes are missing.');
    const blob = await response.blob();
    acceptFile(new File([blob], 'demo-notes.pdf', { type: 'application/pdf' }));
    if (!selectedFile) return;
    openPlayDialog();
  } catch {
    showToast(t('toast.demoFailed'));
  } finally {
    demoLoading = false;
  }
}

async function sharePage(): Promise<void> {
  const url = window.location.href;
  try {
    if (typeof navigator.share === 'function') {
      await navigator.share({
        title: 'Study Dash',
        text: t('share.text'),
        url,
      });
      return;
    }
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(url);
      showToast(t('toast.linkCopied'));
      return;
    }
    showToast(t('toast.copyLink'));
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') return;
    showToast(t('toast.shareFailed'));
  }
}

function currentDifficulty() {
  return DIFFICULTY_OPTIONS.find((option) => option.id === difficulty) ?? DIFFICULTY_OPTIONS[1];
}

function setError(message: string | null): void {
  formError.hidden = message === null;
  formError.textContent = message ?? '';
}

function formatBytes(bytes: number): string {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function setDifficulty(id: Difficulty): void {
  difficulty = id;
  for (const button of difficultyGroup.querySelectorAll<HTMLButtonElement>('.diff-option')) {
    button.setAttribute('aria-checked', String(button.dataset.difficulty === id));
  }
}

function updateFileUI(): void {
  if (!selectedFile) {
    fileChip.hidden = true;
    dropzone.classList.remove('has-file');
    dropzoneTitle.textContent = t('play.dropTitle');
    dropzoneHint.textContent = t('play.dropHint');
    startBtn.disabled = loading;
    return;
  }
  const lower = selectedFile.name.toLowerCase();
  const isPptx = lower.endsWith('.pptx');
  dropzone.classList.add('has-file');
  dropzoneTitle.textContent = t('play.fileReady');
  dropzoneHint.textContent = t('play.changeFile');
  fileChip.hidden = false;
  fileChipIcon.textContent = isPptx ? 'PPT' : 'PDF';
  fileChipIcon.classList.toggle('is-ppt', isPptx);
  fileChipName.textContent = selectedFile.name;
  fileChipSize.textContent = formatBytes(selectedFile.size);
  startBtn.disabled = loading;
}

function acceptFile(file: File | null | undefined): void {
  if (!file) return;
  const lower = file.name.toLowerCase();
  if (!lower.endsWith('.pdf') && !lower.endsWith('.pptx')) {
    setError(t('play.errType'));
    return;
  }
  if (file.size === 0) {
    setError(t('play.errEmpty'));
    return;
  }
  if (file.size > MAX_FILE_BYTES) {
    setError(t('play.errLarge'));
    return;
  }
  selectedFile = file;
  setError(null);
  updateFileUI();
}

function setLoading(on: boolean, message?: string): void {
  uploadForm.classList.toggle('is-loading', on);
  startBtnLabel.textContent = on ? (message ?? t('play.working')) : t('play.build');
  startSpinner.hidden = !on;
  startArrow.hidden = on;
  fileInput.disabled = on;
  dropzone.classList.toggle('is-busy', on);
  for (const button of difficultyGroup.querySelectorAll<HTMLButtonElement>('.diff-option')) {
    button.disabled = on;
  }
  startBtn.disabled = on || !selectedFile;
}

fileInput.addEventListener('click', () => {
  fileInput.value = '';
});

fileInput.addEventListener('change', () => {
  acceptFile(fileInput.files?.[0] ?? null);
});

dropzone.addEventListener('keydown', (event) => {
  if (event.key === 'Enter' || event.key === ' ') {
    event.preventDefault();
    if (!loading) fileInput.click();
  }
});

for (const eventName of ['dragenter', 'dragover']) {
  dropzone.addEventListener(eventName, (event) => {
    event.preventDefault();
    if (!loading) dropzone.classList.add('is-dragging');
  });
}
for (const eventName of ['dragleave', 'drop']) {
  dropzone.addEventListener(eventName, (event) => {
    event.preventDefault();
    dropzone.classList.remove('is-dragging');
  });
}
dropzone.addEventListener('drop', (event) => {
  if (loading) return;
  acceptFile((event as DragEvent).dataTransfer?.files?.[0]);
});
window.addEventListener('dragover', (event) => event.preventDefault());
window.addEventListener('drop', (event) => event.preventDefault());

difficultyGroup.addEventListener('click', (event) => {
  const button = (event.target as HTMLElement).closest<HTMLButtonElement>('.diff-option');
  if (!button || button.disabled) return;
  const value = button.dataset.difficulty as Difficulty | undefined;
  if (value) setDifficulty(value);
});

uploadForm.addEventListener('submit', (event) => {
  event.preventDefault();
  if (!selectedFile || loading) return;
  audio.unlock();
  audio.startMusic();
  void startQuizBuild();
});

exitBtn.addEventListener('click', () => {
  returnToUpload();
});

function closeHowToPlay(): void {
  if (howDialog.open) howDialog.close();
}

for (const button of document.querySelectorAll<HTMLButtonElement>('[data-open-how]')) {
  button.addEventListener('click', () => {
    if (!howDialog.open) howDialog.showModal();
  });
}
howCloseBtn.addEventListener('click', closeHowToPlay);
howDoneBtn.addEventListener('click', closeHowToPlay);
howDialog.addEventListener('click', (event) => {
  if (event.target === howDialog) closeHowToPlay();
});

playBtn.addEventListener('click', openPlayDialog);
playCloseBtn.addEventListener('click', () => {
  if (!loading) playDialog.close();
});
playDialog.addEventListener('click', (event) => {
  if (event.target === playDialog && !loading) playDialog.close();
});
playDialog.addEventListener('cancel', (event) => {
  if (loading) event.preventDefault();
});

recordsBtn.addEventListener('click', () => {
  updateRecordsDialog();
  if (!recordsDialog.open) recordsDialog.showModal();
});
recordsCloseBtn.addEventListener('click', () => recordsDialog.close());
recordsDialog.addEventListener('click', (event) => {
  if (event.target === recordsDialog) recordsDialog.close();
});
recordsPlayBtn.addEventListener('click', () => {
  recordsDialog.close();
  openPlayDialog();
});

leaderboardBtn.addEventListener('click', () => {
  renderLeaderboard();
  if (!leaderboardDialog.open) leaderboardDialog.showModal();
});
leaderboardCloseBtn.addEventListener('click', () => leaderboardDialog.close());
leaderboardDialog.addEventListener('click', (event) => {
  if (event.target === leaderboardDialog) leaderboardDialog.close();
});
leaderboardPlayBtn.addEventListener('click', () => {
  leaderboardDialog.close();
  openPlayDialog();
});

settingsBtn.addEventListener('click', () => {
  updateSettingsUi();
  updateSoundUi();
  if (!settingsDialog.open) settingsDialog.showModal();
});
settingsCloseBtn.addEventListener('click', () => settingsDialog.close());
settingsDoneBtn.addEventListener('click', () => settingsDialog.close());
settingsDialog.addEventListener('click', (event) => {
  if (event.target === settingsDialog) settingsDialog.close();
});

languageGroup.addEventListener('click', (event) => {
  const button = (event.target as HTMLElement).closest<HTMLButtonElement>('[data-language]');
  if (!button) return;
  const value = button.dataset.language as Language | undefined;
  if (!value || !LANGUAGE_OPTIONS.some((option) => option.id === value)) return;
  setSettings({ language: value });
});

musicToggle.addEventListener('click', () => {
  audio.unlock();
  setSettings({ music: !settings.music });
});
sfxToggle.addEventListener('click', () => {
  audio.unlock();
  const next = !settings.sfx;
  setSettings({ sfx: next });
  if (next) {
    window.setTimeout(() => audio.play('correct'), 220);
  }
});

shareBtn.addEventListener('click', () => {
  void sharePage();
});

shopBtn.addEventListener('click', openShop);
walletChip.addEventListener('click', openShop);
freeRunBtn.addEventListener('click', () => {
  void startFreeRun();
});
shopCloseBtn.addEventListener('click', () => shopDialog.close());
shopDialog.addEventListener('click', (event) => {
  if (event.target === shopDialog) shopDialog.close();
});
/** The shop rebuilds its buttons on every change, so put keyboard focus back on the matching control. */
function focusShopControl(action: 'buy' | 'equip' | 'unlock-free', skinId?: SkinId): void {
  if (action === 'unlock-free') {
    shopFree.querySelector<HTMLElement>('[data-shop-action="start-free"]')?.focus();
    return;
  }
  if (skinId) {
    const container = skinId === CUSTOM_SKIN_ID ? shopCustom : shopGrid;
    container.querySelector<HTMLElement>(`[data-skin-status="${skinId}"]`)?.focus({ preventScroll: true });
  }
}

shopGrid.addEventListener('click', (event) => {
  const button = (event.target as HTMLElement).closest<HTMLButtonElement>('[data-shop-action]');
  if (!button || button.disabled) return;
  const action = button.dataset.shopAction;
  const skinId = button.dataset.skin;
  if (!skinId || !isSkinId(skinId)) return;
  if (action === 'buy') {
    const skin = getSkin(skinId);
    if (profile.ownedSkins.includes(skinId) || profile.stars < skin.price) return;
    profile.stars -= skin.price;
    profile.ownedSkins.push(skinId);
    profile.equippedSkin = skinId;
    saveProfile();
    updateWalletUi();
    renderShop();
    audio.unlock();
    audio.play('powerup', { pitch: 1.2, volume: 0.9 });
    showShopNote(t('toast.skinBought', { name: t(SKIN_NAME_KEYS[skinId]) }));
    focusShopControl('buy', skinId);
    return;
  }
  if (action === 'equip') {
    if (!profile.ownedSkins.includes(skinId) || profile.equippedSkin === skinId) return;
    profile.equippedSkin = skinId;
    saveProfile();
    renderShop();
    audio.unlock();
    audio.play('move', { pitch: 1.15 });
    showShopNote(t('toast.skinEquipped', { name: t(SKIN_NAME_KEYS[skinId]) }));
    focusShopControl('equip', skinId);
  }
});
function pickCustomSkin(next: Partial<CustomSkinConfig>): void {
  profile.customSkin = normalizeCustomSkin({ ...profile.customSkin, ...next });
  saveProfile();
  renderShop();
  audio.unlock();
  audio.play('move', { pitch: 1.08, volume: 0.6 });
}

shopCustom.addEventListener('click', (event) => {
  const target = event.target as HTMLElement;
  const swatch = target.closest<HTMLButtonElement>('[data-custom-color]');
  if (swatch) {
    const colorId = swatch.dataset.customColor;
    if (!isCustomJacketColorId(colorId) || profile.customSkin.color === colorId) return;
    pickCustomSkin({ color: colorId });
    shopCustom.querySelector<HTMLElement>(`[data-custom-color="${colorId}"]`)?.focus({ preventScroll: true });
    return;
  }
  const accessoryButton = target.closest<HTMLButtonElement>('[data-custom-accessory]');
  if (accessoryButton) {
    const accessory = accessoryButton.dataset.customAccessory;
    if (!isCustomAccessory(accessory) || profile.customSkin.accessory === accessory) return;
    pickCustomSkin({ accessory });
    shopCustom.querySelector<HTMLElement>(`[data-custom-accessory="${accessory}"]`)?.focus({ preventScroll: true });
    return;
  }
  const actionButton = target.closest<HTMLButtonElement>('[data-shop-action]');
  if (!actionButton || actionButton.disabled) return;
  if (actionButton.dataset.shopAction !== 'equip' || actionButton.dataset.skin !== CUSTOM_SKIN_ID) return;
  if (profile.equippedSkin === CUSTOM_SKIN_ID) return;
  profile.equippedSkin = CUSTOM_SKIN_ID;
  saveProfile();
  renderShop();
  audio.unlock();
  audio.play('move', { pitch: 1.15 });
  showShopNote(t('toast.skinEquipped', { name: t(SKIN_NAME_KEYS[CUSTOM_SKIN_ID]) }));
  focusShopControl('equip', CUSTOM_SKIN_ID);
});
shopFree.addEventListener('click', (event) => {
  const button = (event.target as HTMLElement).closest<HTMLButtonElement>('[data-shop-action]');
  if (!button || button.disabled) return;
  const action = button.dataset.shopAction;
  if (action === 'unlock-free') {
    if (profile.freeRunUnlocked || profile.stars < FREE_RUN_PRICE) return;
    profile.stars -= FREE_RUN_PRICE;
    profile.freeRunUnlocked = true;
    saveProfile();
    updateWalletUi();
    renderShop();
    audio.unlock();
    audio.play('powerup', { pitch: 1.35, volume: 0.95 });
    showShopNote(t('toast.freeUnlocked'));
    focusShopControl('unlock-free');
  } else if (action === 'start-free') {
    void startFreeRun();
  }
});
for (const button of document.querySelectorAll<HTMLButtonElement>('[data-demo-run]')) {
  button.addEventListener('click', () => {
    void loadDemoRun();
  });
}

function updateControlsHint(): void {
  controlsHint.textContent = t(coarsePointer ? 'controls.touch' : 'controls.desktop');
}

async function startQuizBuild(): Promise<void> {
  if (!selectedFile || loading || freeRunLoading) return;
  loading = true;
  setError(null);
  setLoading(true, t('play.reading'));
  try {
    const assetsPromise = getWorldAssets();
    const doc = await extractDocument(selectedFile);
    setLoading(true, t('play.writing'));
    await new Promise((resolve) => window.setTimeout(resolve, 40));
    const [result, assets] = await Promise.all([buildQuiz(doc), assetsPromise]);
    bank = result.questions;
    usedIds = new Set();
    answered = 0;
    correct = 0;
    startGame(result.source, assets);
  } catch (error) {
    audio.stopMusic();
    setError(error instanceof Error ? error.message : t('play.errGeneric'));
  } finally {
    loading = false;
    setLoading(false);
  }
}

function disposeGame(): void {
  if (game) {
    game.dispose();
    game = null;
  }
}

function startGame(source: 'ai' | 'local' | 'free', assets: WorldAssets | null): void {
  disposeGame();
  closeMenuDialogs();
  freeRun = source === 'free';
  quizOpen = false;
  quizLayer.hidden = true;
  quizLayer.replaceChildren();
  gameoverLayer.hidden = true;
  gameoverLayer.replaceChildren();

  const diff = currentDifficulty();
  resetRunStats();
  hudDistance.textContent = '0 m';
  if (freeRun) {
    hudDifficulty.textContent = t('hud.freeRun');
    hudDifficulty.title = t('hud.freeRunTitle');
  } else {
    hudDifficulty.textContent = t('quiz.timerLabel', { difficulty: difficultyLabel(diff.id), seconds: diff.seconds });
    hudDifficulty.title = source === 'ai' ? t('hud.aiTitle') : t('hud.localTitle');
  }

  audio.duckMusic(false);
  audio.startMusic();
  gameScreen.hidden = false;
  try {
    game = new RunnerGame(
      gameContainer,
      {
        onQuestionTrigger: (kind) => {
          void handleQuestionTrigger(kind);
        },
        onHud: (stats) => {
          applyHud(stats);
        },
        onStar: (pickup) => {
          addStars(1);
          showStarPopup(pickup);
          updateScore(true);
        },
        onPowerup: (pickup) => {
          showPowerupPopup(pickup);
        },
        onComboEnd: () => {
          setCombo(0);
        },
        onMilestone: (meters) => {
          showMilestone(meters);
          popNode(hudDistance.parentElement);
        },
      },
      assets,
      { skin: profile.equippedSkin, customSkin: profile.customSkin, freeRun },
    );
  } catch (error) {
    audio.stopMusic();
    gameScreen.hidden = true;
    throw new Error(t('play.errWebgl'), {
      cause: error,
    });
  }
  uploadScreen.hidden = true;
  game.startRun();
}

function returnToUpload(): void {
  audio.stopMusic();
  disposeGame();
  closeMenuDialogs();
  quizOpen = false;
  loading = false;
  quizLayer.hidden = true;
  quizLayer.replaceChildren();
  gameoverLayer.hidden = true;
  gameoverLayer.replaceChildren();
  gameScreen.hidden = true;
  uploadScreen.hidden = false;
  freeRun = false;
  resetRunStats();
  setLoading(false);
  updateFileUI();
  updateWalletUi();
}

function pickUnusedQuestion(): Question | null {
  const remaining = bank.filter((question) => !usedIds.has(question.id));
  if (remaining.length === 0) return null;
  return remaining[Math.floor(Math.random() * remaining.length)];
}

async function handleQuestionTrigger(kind: QuizTrigger): Promise<void> {
  const activeGame = game;
  if (!activeGame || quizOpen) return;

  if (freeRun) {
    // Free runs have no quiz: a crash ends the run at once.
    audio.play('gameover');
    activeGame.endRun();
    showGameOver();
    return;
  }

  const question = pickUnusedQuestion();
  if (!question) {
    if (kind === 'random') {
      activeGame.resume();
      return;
    }
    audio.play('gameover');
    activeGame.endRun();
    showGameOver();
    return;
  }

  quizOpen = true;
  usedIds.add(question.id);
  setCombo(0);
  fxLayer.replaceChildren();
  audio.duckMusic(true);
  if (kind === 'random') audio.play('quiz');
  const diff = currentDifficulty();
  const result = await quiz.ask(question, diff.seconds, kind, answered + 1, bank.length, difficultyLabel(diff.id));
  quizOpen = false;

  if (game !== activeGame) return;

  answered += 1;
  if (result.correct) correct += 1;
  updateScore(result.correct);

  if (result.correct) {
    audio.duckMusic(false);
    if (kind === 'death') {
      audio.play('revive');
      activeGame.revive();
    } else {
      activeGame.cheerCrowd(0.9);
      activeGame.resume();
    }
  } else {
    audio.play('gameover');
    activeGame.endRun();
    showGameOver();
  }
}

function showGameOver(): void {
  if (!game) return;
  const distance = Math.floor(game.getDistance());
  hudDistance.textContent = `${distance} m`;
  setCombo(0);
  fxLayer.replaceChildren();
  clearPowerupHud();
  gameoverLayer.replaceChildren();
  gameoverLayer.hidden = false;
  audio.duckMusic(true);

  const card = el('div', 'quiz-card gameover-card');
  card.setAttribute('role', 'dialog');
  card.setAttribute('aria-modal', 'true');
  card.setAttribute('aria-labelledby', 'gameover-title');

  const score = totalScore();
  let isBest = false;
  if (freeRun) {
    isBest = distance > profile.bestFreeDistance;
    if (isBest) {
      profile.bestFreeDistance = distance;
      saveProfile();
    }
  } else {
    const bestBefore = readBestScore();
    isBest = score > bestBefore;
    if (isBest) writeBestScore(score);
    saveLeaderboardEntry({
      score,
      distance,
      correct,
      total: answered,
      stars,
      difficulty,
      date: Date.now(),
    });
  }

  const mascot = el('img', 'gameover-mascot');
  mascot.src = '/mascot.webp';
  mascot.alt = '';
  card.append(mascot);
  card.append(
    el(
      'p',
      `brand-kicker${isBest ? ' is-best' : ''}`,
      isBest ? t('gameover.newBestKicker') : freeRun ? t('gameover.freeRunKicker') : t('gameover.runOverKicker'),
    ),
  );

  const title = el(
    'h2',
    'gameover-title',
    isBest ? (freeRun ? t('gameover.newBestFreeTitle') : t('gameover.newBestTitle')) : t('gameover.goodRun'),
  );
  title.id = 'gameover-title';
  card.append(title);

  const cleared = !freeRun && answered >= bank.length && bank.length > 0;
  card.append(
    el('p', 'gameover-sub', cleared ? t('gameover.cleared') : freeRun ? t('gameover.freeSub') : t('gameover.tryAgain')),
  );

  const distanceEl = el('p', 'gameover-distance', String(distance));
  distanceEl.append(el('small', undefined, 'm'));
  card.append(distanceEl);

  const stats = el('div', `gameover-stats${freeRun ? ' is-free' : ''}`);
  const statStars = el('div', 'gameover-stat');
  statStars.append(el('span', undefined, t('gameover.stars')), el('strong', undefined, String(stars)));
  const statScore = el('div', 'gameover-stat');
  statScore.append(el('span', undefined, t('gameover.score')), el('strong', undefined, formatScore(score)));
  stats.append(statStars, statScore);
  if (freeRun) {
    const statBest = el('div', 'gameover-stat');
    statBest.append(
      el('span', undefined, t('gameover.bestDistance')),
      el('strong', undefined, `${profile.bestFreeDistance} m`),
    );
    stats.append(statBest);
  } else {
    const statCorrect = el('div', 'gameover-stat');
    statCorrect.append(el('span', undefined, t('gameover.correct')), el('strong', undefined, `${correct}/${answered}`));
    const statBest = el('div', 'gameover-stat');
    statBest.append(el('span', undefined, t('gameover.best')), el('strong', undefined, formatScore(Math.max(readBestScore(), score))));
    stats.append(statCorrect, statBest);
  }
  card.append(stats);
  card.append(el('p', 'gameover-bank', t('gameover.bank', { n: formatScore(profile.stars) })));

  const actions = el('div', 'gameover-actions');
  const againBtn = el('button', 'btn btn-primary', t('gameover.again'));
  againBtn.type = 'button';
  againBtn.addEventListener('click', () => {
    gameoverLayer.hidden = true;
    gameoverLayer.replaceChildren();
    answered = 0;
    correct = 0;
    usedIds = new Set();
    resetRunStats();
    audio.duckMusic(false);
    game?.restart();
  });
  const newFileBtn = el('button', 'btn btn-secondary', freeRun ? t('gameover.menu') : t('gameover.newFile'));
  newFileBtn.type = 'button';
  newFileBtn.addEventListener('click', returnToUpload);
  actions.append(againBtn, newFileBtn);
  card.append(actions);

  gameoverLayer.append(card);
  againBtn.focus();
}

function updateSoundUi(): void {
  const allOff = !settings.music && !settings.sfx;
  const label = allOff ? t('sound.turnOn') : t('sound.turnOff');
  soundBtn.setAttribute('aria-pressed', String(allOff));
  soundBtn.setAttribute('aria-label', label);
  soundBtn.title = label;
  soundBtn.classList.toggle('is-muted', allOff);
  for (const wave of soundBtn.querySelectorAll<SVGPathElement>('.sound-waves')) {
    wave.toggleAttribute('hidden', allOff);
  }
  for (const slash of soundBtn.querySelectorAll<SVGPathElement>('.sound-slash')) {
    slash.toggleAttribute('hidden', !allOff);
  }
  settingsBtn.classList.toggle('is-muted', allOff);
  settingsBtn.setAttribute('aria-label', t('home.settings'));
  settingsBtn.title = t('home.settings');
}

soundBtn.addEventListener('click', () => {
  audio.unlock();
  const bothOff = !settings.music && !settings.sfx;
  setSettings({ music: bothOff, sfx: bothOff });
});

applySettings();
setDifficulty('medium');
updateFileUI();
setLoading(false);
audio.preload();
refreshLanguageUi();

