export type Difficulty = 'easy' | 'medium' | 'hard';
export type QuizDifficultyFilter = 'all' | Difficulty;
export type Channel = 'web' | 'whatsapp';
export type LeaderboardScope = 'global' | 'weekly' | 'monthly' | 'category';

export type AppRoute =
  | 'home'
  | 'login'
  | 'dashboard'
  | 'play'
  | 'categories'
  | 'leaderboard'
  | 'profile'
  | 'about'
  | 'admin';

export interface Category {
  id: string;
  name: string;
  shortName: string;
  description: string;
  isActive: boolean;
  sortOrder: number;
}

export interface Question {
  id: string;
  categoryId: string;
  text: string;
  options: [string, string, string, string];
  correctIndex: 0 | 1 | 2 | 3;
  difficulty: Difficulty;
  explanation: string;
  isActive: boolean;
}

export interface LevelDefinition {
  id: string;
  level: number;
  title: string;
  minXp: number;
}

export interface BadgeDefinition {
  id: string;
  name: string;
  description: string;
  criteria: string;
}

export interface AnswerRecord {
  questionId: string;
  selectedIndex: 0 | 1 | 2 | 3;
  isCorrect: boolean;
  pointsAwarded: 0 | 10;
  correctIndex: 0 | 1 | 2 | 3;
  explanation: string;
}

export interface QuizSession {
  sessionId: string;
  categoryId: string; // 'all' or specific category ID
  difficulty: QuizDifficultyFilter;
  channel: Channel;
  questionIds: string[];
  answers: Record<string, AnswerRecord>;
  currentIndex: number;
  currentStreak: number;
  bestStreak: number;
  score: number;
  startedAtIso: string;
  completed: boolean;
}

export interface QuizAttempt {
  id: string;
  uid: string;
  categoryId: string;
  difficulty: QuizDifficultyFilter;
  questionIds: string[];
  correctCount: number;
  totalQuestions: number;
  score: number;
  xpEarned: number;
  bestStreak: number;
  channel: Channel;
  status: 'completed';
  weekKey: string;
  monthKey: string;
  createdAtIso: string;
}

export interface PrivateUser {
  uid: string;
  email: string;
  phoneNumber?: string;
  displayName: string;
  username: string;
  role: 'player' | 'admin';
  createdAtIso: string;
}

export interface PublicProfile {
  uid: string;
  username: string;
  displayName: string;
  favoriteClub?: string;
  bio?: string;
  showUsernamePublicly?: boolean;
  totalPoints: number;
  weeklyPoints: number;
  monthlyPoints: number;
  xp: number;
  level: number;
  quizzesCompleted: number;
  correctAnswers: number;
  totalAnswered: number;
  bestStreak: number;
  categoryPoints: Record<string, number>;
  unlockedBadgeIds: string[];
  createdAtIso: string;
  updatedAtIso: string;
}

export interface LeaderboardRow {
  rank: number;
  uid: string;
  username: string;
  displayName: string;
  points: number;
  level: number;
  quizzesCompleted: number;
  accuracy: number;
  usernameHidden?: boolean;
}

export interface LevelProgress {
  level: number;
  title: string;
  currentXp: number;
  currentMinXp: number;
  nextMinXp: number | null;
  progressPct: number;
}
