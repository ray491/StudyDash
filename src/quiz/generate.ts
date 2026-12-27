import type { ExtractedDoc, Question } from '../types';

const MAX_QUESTIONS = 12;
const AI_CHAR_BUDGET = 48_000;

interface RawQuestion {
  question?: unknown;
  options?: unknown;
  correctIndex?: unknown;
  explanation?: unknown;
}

export interface QuizBuildResult {
  questions: Question[];
  source: 'ai' | 'local';
}

export async function buildQuiz(doc: ExtractedDoc): Promise<QuizBuildResult> {
  const labeled = doc.pages
    .map((page, index) => `[${doc.kind === 'pdf' ? 'Page' : 'Slide'} ${index + 1}]\n${page}`)
    .join('\n\n');
  const textOnly = labeled.replace(/\[(?:Page|Slide) \d+\]/g, '').trim();
  if (textOnly.length < 80) {
    throw new Error('This file has too little text to build a quiz. Try another file.');
  }

  try {
    const aiQuestions = await requestAiQuestions(sampleForAi(labeled));
    if (aiQuestions.length >= 3) {
      return { questions: aiQuestions.slice(0, MAX_QUESTIONS), source: 'ai' };
    }
  } catch {
    // The AI route is optional. It needs GEMINI_API_KEY on the server.
  }

  const localQuestions = buildLocalQuestions(doc.pages);
  if (localQuestions.length === 0) {
    throw new Error('I could not find enough text to make questions. Try a file with longer sentences.');
  }
  return { questions: localQuestions, source: 'local' };
}

function sampleForAi(text: string): string {
  if (text.length <= AI_CHAR_BUDGET) return text;
  const slices = 32;
  const sliceLength = Math.floor(AI_CHAR_BUDGET / slices);
  const pieces: string[] = [];
  for (let i = 0; i < slices; i++) {
    const start = Math.floor((i * (text.length - sliceLength)) / (slices - 1));
    pieces.push(text.slice(start, start + sliceLength));
  }
  return pieces.join('\n...\n');
}

async function requestAiQuestions(text: string): Promise<Question[]> {
  const response = await fetch('/api/questions', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ text }),
  });
  if (!response.ok) throw new Error(`AI route returned ${response.status}`);

  const data = (await response.json()) as { questions?: unknown };
  const list = Array.isArray(data.questions) ? data.questions : [];
  const questions: Question[] = [];
  const seen = new Set<string>();

  for (const raw of list) {
    const parsed = parseRawQuestion(raw, questions.length);
    if (!parsed) continue;
    const key = parsed.question.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    questions.push(parsed);
  }
  return questions;
}

function parseRawQuestion(raw: unknown, index: number): Question | null {
  if (typeof raw !== 'object' || raw === null) return null;
  const item = raw as RawQuestion;
  if (typeof item.question !== 'string' || item.question.trim().length < 8) return null;
  if (!Array.isArray(item.options) || item.options.length !== 4) return null;
  const options = item.options.map((option) => (typeof option === 'string' ? option.trim() : ''));
  if (options.some((option) => option.length === 0)) return null;
  if (new Set(options.map((option) => option.toLowerCase())).size !== 4) return null;
  if (
    typeof item.correctIndex !== 'number' ||
    !Number.isInteger(item.correctIndex) ||
    item.correctIndex < 0 ||
    item.correctIndex > 3
  ) {
    return null;
  }
  return {
    id: `ai-${index + 1}`,
    question: item.question.trim(),
    options,
    correctIndex: item.correctIndex,
    explanation: typeof item.explanation === 'string' ? item.explanation.trim() : '',
  };
}

const STOP_WORDS = new Set(
  `about above across after again against along already although always among another around because become
  becomes before begin begins being below between both cannot could describe different during each either
  every example figure first following found from further generally given have having here however include
  includes including into itself known large later least less like make makes many more most mostly much
  must near need often only other others over part people perhaps place point possible present probably
  provide rather really same section should show shows shown similar since slide small some sometimes such
  table taken than that their theirs them then there therefore these they thing things this those though
  through thus under until usually used uses using various very want were what when where whether which
  while within without would your yours chapter topic lesson content notes speaker page called also just
  well will shall does did done study learn learning`
    .split(/\s+/)
    .filter(Boolean),
);

const FALLBACK_TERMS = [
  'energy', 'climate', 'gravity', 'habitat', 'culture', 'freedom', 'balance', 'pattern',
  'process', 'system', 'theory', 'evidence', 'structure', 'movement', 'resource', 'language',
  'history', 'science', 'reaction', 'solution', 'material', 'distance', 'meaning', 'community',
];

interface LocalCandidate {
  sentence: string;
  term: string;
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function countWholeWord(text: string, word: string): number {
  return (text.match(new RegExp(`\\b${escapeRegExp(word)}\\b`, 'gi')) ?? []).length;
}

function shuffle<T>(items: T[]): T[] {
  for (let i = items.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [items[i], items[j]] = [items[j], items[i]];
  }
  return items;
}

function splitLongPiece(text: string): string[] {
  if (text.length <= 200) return [text];
  const clauses = text.split(/(?<=[;:,])\s+/);
  const merged: string[] = [];
  let current = '';
  for (const clause of clauses) {
    const next = current ? `${current} ${clause}` : clause;
    if (next.length > 190 && current) {
      merged.push(current);
      current = clause;
    } else {
      current = next;
    }
  }
  if (current) merged.push(current);

  const out: string[] = [];
  for (const piece of merged) {
    if (piece.length <= 200) {
      out.push(piece);
      continue;
    }
    let buffer = '';
    for (const word of piece.split(' ')) {
      const next = buffer ? `${buffer} ${word}` : word;
      if (next.length > 180 && buffer) {
        out.push(buffer);
        buffer = word;
      } else {
        buffer = next;
      }
    }
    if (buffer) out.push(buffer);
  }
  return out;
}

function sentencesFromLine(line: string): string[] {
  const clean = line.replace(/\s+/g, ' ').trim();
  if (!clean) return [];
  const out: string[] = [];
  for (const piece of clean.split(/(?<=[.!?])\s+/)) {
    for (const part of splitLongPiece(piece)) {
      const sentence = part.replace(/^[\s\-–—•·*\d.)]+/, '').trim();
      if (sentence.length >= 45 && sentence.length <= 200) out.push(sentence);
    }
  }
  return out;
}

function keywordsIn(text: string): string[] {
  const words = text.match(/[A-Za-z][A-Za-z'-]{3,}/g) ?? [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of words) {
    const word = raw.replace(/^['-]+|['-]+$/g, '');
    const lower = word.toLowerCase();
    if (word.length < 5 || STOP_WORDS.has(lower) || seen.has(lower)) continue;
    seen.add(lower);
    out.push(word);
  }
  return out;
}

function pickTerm(sentence: string, keywords: string[]): string | null {
  const firstWord = ((sentence.match(/[A-Za-z][A-Za-z'-]*/) ?? [''])[0] ?? '').toLowerCase();
  const usable = keywords.filter((word) => {
    const lower = word.toLowerCase();
    if (lower === firstWord) return false;
    if (word.length < 5 || word.length > 22) return false;
    return countWholeWord(sentence, word) === 1;
  });
  if (usable.length === 0) return null;
  usable.sort((a, b) => b.length - a.length);
  return usable[0];
}

function buildOptions(
  answer: string,
  sentence: string,
  keywordDisplay: Map<string, string>,
): { options: string[]; correctIndex: number } | null {
  const answerLower = answer.toLowerCase();
  const answerIsCapital = /^[A-Z]/.test(answer);
  const used = new Set<string>([answerLower]);
  for (const word of keywordsIn(sentence)) used.add(word.toLowerCase());

  const pool = [...keywordDisplay.values()].filter((word) => {
    const lower = word.toLowerCase();
    if (used.has(lower)) return false;
    if (countWholeWord(sentence, word) > 0) return false;
    const ratio = word.length / answer.length;
    if (ratio < 0.55 || ratio > 1.7) return false;
    return /^[A-Z]/.test(word) === answerIsCapital;
  });
  shuffle(pool);

  const distractors: string[] = [];
  for (const word of pool) {
    if (distractors.length === 3) break;
    const lower = word.toLowerCase();
    if (used.has(lower)) continue;
    used.add(lower);
    distractors.push(word);
  }

  if (distractors.length < 3) {
    for (const word of shuffle([...FALLBACK_TERMS])) {
      if (distractors.length === 3) break;
      const formatted = answerIsCapital ? word[0].toUpperCase() + word.slice(1) : word;
      const lower = formatted.toLowerCase();
      if (used.has(lower) || countWholeWord(sentence, formatted) > 0) continue;
      used.add(lower);
      distractors.push(formatted);
    }
  }

  if (distractors.length < 3) return null;
  const options = shuffle([answer, ...distractors]);
  return { options, correctIndex: options.indexOf(answer) };
}

function buildLocalQuestions(pages: string[]): Question[] {
  const candidates: LocalCandidate[] = [];
  const seenSentences = new Set<string>();
  const keywordDisplay = new Map<string, string>();

  for (const page of pages) {
    for (const line of page.split(/\n+/)) {
      for (const sentence of sentencesFromLine(line)) {
        const key = sentence.toLowerCase();
        if (seenSentences.has(key)) continue;
        seenSentences.add(key);
        const keywords = keywordsIn(sentence);
        const term = pickTerm(sentence, keywords);
        if (!term) continue;
        candidates.push({ sentence, term });
        for (const word of keywords) {
          const lower = word.toLowerCase();
          if (!keywordDisplay.has(lower)) keywordDisplay.set(lower, word);
        }
      }
    }
  }

  if (candidates.length === 0) return [];

  const questions: Question[] = [];
  const usedAnswers = new Set<string>();
  shuffle(candidates);

  for (const candidate of candidates) {
    if (questions.length >= MAX_QUESTIONS) break;
    const answerKey = candidate.term.toLowerCase();
    if (usedAnswers.has(answerKey)) continue;

    const blanked = candidate.sentence.replace(
      new RegExp(`\\b${escapeRegExp(candidate.term)}\\b`, 'i'),
      '_____',
    );
    if (!blanked.includes('_____')) continue;

    const built = buildOptions(candidate.term, candidate.sentence, keywordDisplay);
    if (!built) continue;

    usedAnswers.add(answerKey);
    questions.push({
      id: `local-${questions.length + 1}`,
      question: `Fill in the blank: "${blanked}"`,
      options: built.options,
      correctIndex: built.correctIndex,
      explanation: `From your file: "${candidate.sentence}"`,
    });
  }

  return questions;
}
