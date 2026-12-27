export type Difficulty = 'easy' | 'medium' | 'hard';
export type QuizTrigger = 'random' | 'death';

export interface DifficultyOption {
  id: Difficulty;
  label: string;
  seconds: number;
}

export const DIFFICULTY_OPTIONS: DifficultyOption[] = [
  { id: 'easy', label: 'Easy', seconds: 20 },
  { id: 'medium', label: 'Medium', seconds: 14 },
  { id: 'hard', label: 'Hard', seconds: 9 },
];

export interface Question {
  id: string;
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

export interface ExtractedDoc {
  kind: 'pdf' | 'pptx';
  pages: string[];
}
