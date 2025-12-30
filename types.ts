
export interface Department {
  code: string;
  name: string;
  capital: string;
  region?: string;
}

export enum GameMode {
  IDENTIFY_ON_MAP = 'IDENTIFY_ON_MAP',
  GUESS_CAPITAL = 'GUESS_CAPITAL',
  GUESS_DEPARTMENT = 'GUESS_DEPARTMENT'
}

export interface GameState {
  score: number;
  totalAttempts: number;
  currentMode: GameMode;
  targetDepartment: Department | null;
  feedback: 'correct' | 'wrong' | 'none';
  selectedCode: string | null;
  isGameOver: boolean;
  questionIndex: number; // 0 to 11
  timeLeft: number;
  isSeriesActive: boolean;
}

export interface BestScores {
  [key: string]: number;
}
