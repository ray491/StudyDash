import type { Question, QuizTrigger } from '../types';
import { audio } from '../audio/AudioEngine';
import { t } from '../i18n';
import { el } from './dom';

export interface QuizAnswer {
  correct: boolean;
  timedOut: boolean;
}

const OPTION_KEYS = ['A', 'B', 'C', 'D'];
const FEEDBACK_MS = 1700;
// The red alarm starts in the last 30% of the timer, or when 5.2 seconds remain.
const URGENT_RATIO = 0.3;
const URGENT_MS = 5200;
const CRITICAL_MS = 2300;
const FLASH_SLOW_MS = 550;
const FLASH_FAST_MS = 400;

export class QuizOverlay {
  constructor(private readonly root: HTMLElement) {}

  ask(
    question: Question,
    seconds: number,
    mode: QuizTrigger,
    number: number,
    total: number,
    difficultyLabel: string,
  ): Promise<QuizAnswer> {
    return new Promise((resolve) => {
      this.root.replaceChildren();
      this.root.hidden = false;
      this.root.style.display = 'flex';
      this.root.classList.remove('is-urgent');
      this.root.style.removeProperty('--flash-duration');

      const card = el('div', 'quiz-card quiz-question-card');
      card.setAttribute('role', 'dialog');
      card.setAttribute('aria-modal', 'true');
      card.setAttribute('aria-labelledby', 'quiz-question');

      // Header: mascot host, message bubble, progress.
      const head = el('div', 'quiz-head');
      const host = el('div', 'quiz-host');
      const avatar = el('img', 'quiz-avatar');
      avatar.src = '/mascot.webp';
      avatar.alt = '';
      const bubbleText = mode === 'death' ? t('quiz.deathBubble') : t('quiz.checkBubble');
      host.append(avatar, el('div', 'quiz-bubble', bubbleText));

      const meta = el('div', 'quiz-meta');
      meta.append(
        el('span', 'quiz-progress', t('quiz.questionOf', { n: number, total })),
        el('span', 'quiz-timer-label', t('quiz.timerLabel', { difficulty: difficultyLabel, seconds })),
      );
      head.append(host, meta);
      card.append(head);

      // Timer.
      const timerTrack = el('div', 'timer-track');
      const timerFill = el('div', 'timer-fill');
      timerTrack.append(timerFill);
      const timerRow = el('div', 'timer-row');
      const secondsEl = el('span', 'timer-seconds', `${seconds.toFixed(1)}s`);
      timerRow.append(el('span', undefined, t('quiz.timeLeft')), secondsEl);
      card.append(timerTrack, timerRow);

      // Question.
      const questionEl = el('h2', 'quiz-question', question.question);
      questionEl.id = 'quiz-question';
      card.append(questionEl);

      // Options.
      const optionsEl = el('div', 'options');
      const buttons: HTMLButtonElement[] = [];
      question.options.forEach((optionText, index) => {
        const button = el('button', 'option');
        button.type = 'button';
        button.append(
          el('span', 'option-key', OPTION_KEYS[index] ?? String(index + 1)),
          el('span', 'option-text', optionText),
        );
        button.addEventListener('click', () => finish(index));
        buttons.push(button);
        optionsEl.append(button);
      });
      card.append(optionsEl);

      // Feedback.
      const feedback = el('div', 'feedback');
      feedback.setAttribute('role', 'status');
      feedback.hidden = true;
      card.append(feedback);

      // Full-screen red alarm layer and a shaking HURRY UP banner, both driven by the timer.
      const flash = el('div', 'quiz-urgency-flash');
      flash.setAttribute('aria-hidden', 'true');
      const banner = el('div', 'quiz-urgency-banner');
      banner.setAttribute('aria-hidden', 'true');
      const bang = el('span', 'urgency-bang', '!');
      const bannerCopy = el('span', 'urgency-copy');
      const bannerTitle = el('strong', undefined, 'HURRY UP!');
      const bannerSub = el('span', 'urgency-sub', 'TIME IS RUNNING OUT');
      bannerCopy.append(bannerTitle, bannerSub);
      banner.append(bang, bannerCopy);
      this.root.append(flash, card, banner);

      const totalMs = seconds * 1000;
      const deadline = performance.now() + totalMs;
      let finished = false;
      let lastTickSecond = -1;
      let tickId = 0;
      let closeId = 0;

      const tick = (): void => {
        if (finished) return;
        const remaining = Math.max(0, deadline - performance.now());
        const ratio = remaining / totalMs;
        const secondsText = (remaining / 1000).toFixed(1);
        const danger = ratio <= 0.2;
        const urgent = ratio <= URGENT_RATIO || remaining <= URGENT_MS;
        const critical = remaining > 0 && remaining <= CRITICAL_MS;
        timerFill.style.width = `${ratio * 100}%`;
        secondsEl.textContent = `${secondsText}s`;
        timerFill.classList.toggle('is-warn', ratio <= 0.45 && !danger);
        timerFill.classList.toggle('is-danger', danger);
        secondsEl.classList.toggle('is-danger', danger);
        this.root.classList.toggle('is-urgent', urgent);
        card.classList.toggle('is-urgent', urgent);
        banner.classList.toggle('is-critical', critical);
        if (urgent) {
          card.classList.add('has-alarmed');
          this.root.style.setProperty('--flash-duration', `${critical ? FLASH_FAST_MS : FLASH_SLOW_MS}ms`);
          bannerTitle.textContent = critical ? 'LAST CHANCE!' : 'HURRY UP!';
          bannerSub.textContent = critical ? `ANSWER NOW · ${secondsText}s` : `${secondsText} SECONDS LEFT`;
        }
        const secondsLeft = Math.ceil(remaining / 1000);
        if (secondsLeft >= 1 && secondsLeft <= 3 && secondsLeft !== lastTickSecond) {
          lastTickSecond = secondsLeft;
          audio.play('tick', { pitch: 1 + (1 - ratio) * 0.24, volume: urgent ? 1.15 : 1 });
        }
        if (remaining <= 0) finish(null);
      };

      const onKey = (event: KeyboardEvent): void => {
        if (finished) return;
        const key = event.key.toLowerCase();
        let index = -1;
        if (key >= '1' && key <= '4') index = Number(key) - 1;
        else if (key === 'a' || key === 'b' || key === 'c' || key === 'd') index = key.charCodeAt(0) - 97;
        if (index >= 0 && index < buttons.length) {
          event.preventDefault();
          finish(index);
        }
      };

      const finish = (chosen: number | null): void => {
        if (finished) return;
        finished = true;
        window.clearInterval(tickId);
        window.removeEventListener('keydown', onKey);
        this.root.classList.remove('is-urgent');
        this.root.style.removeProperty('--flash-duration');
        card.classList.remove('is-urgent');

        const timedOut = chosen === null;
        const correct = chosen !== null && chosen === question.correctIndex;
        audio.play(correct ? 'correct' : 'wrong');

        buttons.forEach((button, index) => {
          button.disabled = true;
          if (index === question.correctIndex) button.classList.add('correct');
          else if (index === chosen) button.classList.add('wrong');
          else button.classList.add('dim');
        });

        feedback.hidden = false;
        feedback.classList.add(correct ? 'is-correct' : 'is-bad');
        const title = timedOut ? t('quiz.timesUp') : correct ? t('quiz.correct') : t('quiz.notQuite');
        const outcome =
          mode === 'death'
            ? correct
              ? t('quiz.backInRun')
              : t('quiz.runOver')
            : correct
              ? t('quiz.keepGoing')
              : t('quiz.runOver');
        const explanation = question.explanation ? ` ${question.explanation}` : '';
        feedback.replaceChildren(el('strong', undefined, title), document.createTextNode(`${outcome}${explanation}`));

        if (correct) {
          card.classList.add('is-cheering');
          this.launchConfetti(card);
        }

        closeId = window.setTimeout(() => {
          window.clearTimeout(closeId);
          this.hide();
          resolve({ correct, timedOut });
        }, FEEDBACK_MS);
      };

      tickId = window.setInterval(tick, 80);
      window.addEventListener('keydown', onKey);
      tick();

      requestAnimationFrame(() => {
        if (!finished) buttons[0]?.focus();
      });
    });
  }

  hide(): void {
    this.root.hidden = true;
    this.root.style.display = '';
    this.root.classList.remove('is-urgent');
    this.root.style.removeProperty('--flash-duration');
    this.root.replaceChildren();
  }

  /** Burst of paper confetti from the middle of the quiz card after a correct answer. */
  private launchConfetti(card: HTMLElement): void {
    const colors = ['#ff7a1f', '#17b6c9', '#ffc81e', '#ff5d8f', '#8bd450', '#21a35a'];
    const layer = el('div', 'quiz-confetti');
    layer.setAttribute('aria-hidden', 'true');
    for (let i = 0; i < 30; i++) {
      const piece = document.createElement('i');
      const angle = (i / 30) * Math.PI * 2 + Math.random() * 0.4;
      const reach = 90 + Math.random() * 150;
      const upward = i % 3 === 0;
      piece.style.setProperty('--x', `${(38 + Math.random() * 24).toFixed(1)}%`);
      piece.style.setProperty('--dx', `${(Math.cos(angle) * reach).toFixed(0)}px`);
      piece.style.setProperty('--dy', `${(upward ? -40 - Math.random() * 150 : Math.sin(angle) * reach).toFixed(0)}px`);
      piece.style.setProperty('--rot', `${(Math.random() * 540 - 270).toFixed(0)}deg`);
      piece.style.setProperty('--w', `${(6 + Math.random() * 5).toFixed(0)}px`);
      piece.style.setProperty('--h', `${(8 + Math.random() * 7).toFixed(0)}px`);
      piece.style.setProperty('--delay', `${(Math.random() * 0.07).toFixed(2)}s`);
      piece.style.setProperty('--clr', colors[i % colors.length]);
      layer.append(piece);
    }
    card.append(layer);
    window.setTimeout(() => layer.remove(), 1600);
  }
}
