import './style.css';
import './home.css';
import { DIFFICULTY_OPTIONS, type Difficulty, type Question, type QuizTrigger } from './types';
import { RunnerGame, type RunnerHud, type StarPickup } from './game/RunnerGame';
import { getWorldAssets, type WorldAssets } from './game/polyhaven';
import { extractDocument } from './quiz/extract';
import { buildQuiz } from './quiz/generate';
import { QuizOverlay } from './ui/QuizOverlay';
import { el } from './ui/dom';
import { audio } from './audio/AudioEngine';
import {
  LANGUAGE_OPTIONS,
  applyTranslations,
  localeForLanguage,
  setActiveLanguage,
  t,
  type Language,
} from './i18n';

const MAX_FILE_BYTES = 20 * 1024 * 1024;
const QUIZ_BONUS = 100;
const BEST_KEY = 'study-dash-best-score';
const SETTINGS_KEY = 'study-dash-settings';
const LEADERBOARD_KEY = 'study-dash-leaderboard';
const LEADERBOARD_LIMIT = 8;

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
const recordsPlayBtn = byId<HTMLButtonElement>('records-play-btn');
const leaderboardDialog = byId<HTMLDialogElement>('leaderboard-dialog');
const leaderboardBtn = byId<HTMLButtonElement>('leaderboard-btn');
const leaderboardCloseBtn = byId<HTMLButtonElement>('leaderboard-close');
const leaderboardPlayBtn = byId<HTMLButtonElement>('leaderboard-play-btn');
const leaderboardList = byId<HTMLOListElement>('leaderboard-list');
const leaderboardEmpty = byId<HTMLElement>('leaderboard-empty');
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

function applyHud(stats: RunnerHud): void {
  hudDistance.textContent = `${stats.distance} m`;
  if (stats.stars !== stars) {
    stars = stats.stars;
    hudStars.textContent = String(stars);
    popNode(hudStars.parentElement);
  }
  starPoints = stats.starPoints;
  setCombo(stats.combo);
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
  popup.style.left = `${left.toFixed(1)}%`;
  popup.style.top = `${top.toFixed(1)}%`;
  while (fxLayer.childElementCount >= 14) fxLayer.firstElementChild?.remove();
  fxLayer.append(popup);
  window.setTimeout(() => popup.remove(), 900);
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

function closeMenuDialogs(): void {
  menuToast.hidden = true;
  for (const dialog of [playDialog, recordsDialog, howDialog, leaderboardDialog, settingsDialog]) {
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
for (const button of document.querySelectorAll<HTMLButtonElement>('[data-demo-run]')) {
  button.addEventListener('click', () => {
    void loadDemoRun();
  });
}

function updateControlsHint(): void {
  controlsHint.textContent = t(coarsePointer ? 'controls.touch' : 'controls.desktop');
}

async function startQuizBuild(): Promise<void> {
  if (!selectedFile || loading) return;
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

function startGame(source: 'ai' | 'local', assets: WorldAssets | null): void {
  disposeGame();
  closeMenuDialogs();
  quizOpen = false;
  quizLayer.hidden = true;
  quizLayer.replaceChildren();
  gameoverLayer.hidden = true;
  gameoverLayer.replaceChildren();

  const diff = currentDifficulty();
  resetRunStats();
  hudDistance.textContent = '0 m';
  hudDifficulty.textContent = t('quiz.timerLabel', { difficulty: difficultyLabel(diff.id), seconds: diff.seconds });
  hudDifficulty.title = source === 'ai' ? t('hud.aiTitle') : t('hud.localTitle');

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
          showStarPopup(pickup);
          updateScore(true);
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
  resetRunStats();
  setLoading(false);
  updateFileUI();
}

function pickUnusedQuestion(): Question | null {
  const remaining = bank.filter((question) => !usedIds.has(question.id));
  if (remaining.length === 0) return null;
  return remaining[Math.floor(Math.random() * remaining.length)];
}

async function handleQuestionTrigger(kind: QuizTrigger): Promise<void> {
  const activeGame = game;
  if (!activeGame || quizOpen) return;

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
  gameoverLayer.replaceChildren();
  gameoverLayer.hidden = false;
  audio.duckMusic(true);

  const card = el('div', 'quiz-card gameover-card');
  card.setAttribute('role', 'dialog');
  card.setAttribute('aria-modal', 'true');
  card.setAttribute('aria-labelledby', 'gameover-title');

  const score = totalScore();
  const bestBefore = readBestScore();
  const isBest = score > bestBefore;
  if (isBest) writeBestScore(score);
  const best = Math.max(bestBefore, score);
  saveLeaderboardEntry({
    score,
    distance,
    correct,
    total: answered,
    stars,
    difficulty,
    date: Date.now(),
  });

  const mascot = el('img', 'gameover-mascot');
  mascot.src = '/mascot.webp';
  mascot.alt = '';
  card.append(mascot);
  card.append(
    el('p', `brand-kicker${isBest ? ' is-best' : ''}`, isBest ? t('gameover.newBestKicker') : t('gameover.runOverKicker')),
  );

  const title = el('h2', 'gameover-title', isBest ? t('gameover.newBestTitle') : t('gameover.goodRun'));
  title.id = 'gameover-title';
  card.append(title);

  const cleared = answered >= bank.length && bank.length > 0;
  card.append(el('p', 'gameover-sub', cleared ? t('gameover.cleared') : t('gameover.tryAgain')));

  const distanceEl = el('p', 'gameover-distance', String(distance));
  distanceEl.append(el('small', undefined, 'm'));
  card.append(distanceEl);

  const stats = el('div', 'gameover-stats');
  const statStars = el('div', 'gameover-stat');
  statStars.append(el('span', undefined, t('gameover.stars')), el('strong', undefined, String(stars)));
  const statScore = el('div', 'gameover-stat');
  statScore.append(el('span', undefined, t('gameover.score')), el('strong', undefined, formatScore(score)));
  const statCorrect = el('div', 'gameover-stat');
  statCorrect.append(el('span', undefined, t('gameover.correct')), el('strong', undefined, `${correct}/${answered}`));
  const statBest = el('div', 'gameover-stat');
  statBest.append(el('span', undefined, t('gameover.best')), el('strong', undefined, formatScore(best)));
  stats.append(statStars, statScore, statCorrect, statBest);
  card.append(stats);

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
  const newFileBtn = el('button', 'btn btn-secondary', t('gameover.newFile'));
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

