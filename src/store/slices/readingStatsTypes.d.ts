export interface ReadingSession {
  id: string;
  bookHash: string;
  bookTitle: string;
  startTime: number;
  endTime: number;
  duration: number;
  pageTurns: number;
  chaptersRead: ChapterReadingRecord[];
}

export interface ChapterReadingRecord {
  chapterId: string;
  chapterHref: string;
  chapterTitle: string;
  chapterIndex: number;
  startTime: number;
  endTime: number;
  duration: number;
  wordCount: number;
}

export interface BookReadingStats {
  bookHash: string;
  bookTitle: string;
  author: string;
  totalReadingTime: number;
  totalPageTurns: number;
  totalWordsRead: number;
  readingSessions: number;
  averageReadingSpeed: number;
  estimatedTimeRemaining: number;
  totalWordsInBook: number;
  longestReadingChapter: ChapterReadingSummary | null;
  chapterStats: { [chapterHref: string]: ChapterStats };
}

export interface ChapterStats {
  chapterId: string;
  chapterHref: string;
  chapterTitle: string;
  chapterIndex: number;
  totalReadingTime: number;
  readingCount: number;
  wordCount: number;
  difficultyLevel: 'easy' | 'medium' | 'hard';
}

export interface ChapterReadingSummary {
  chapterId: string;
  chapterTitle: string;
  totalTime: number;
}

export interface DailyReadingData {
  date: string;
  totalMinutes: number;
  books: { [bookHash: string]: number };
}

export interface WeeklyReadingData {
  weekStart: string;
  totalMinutes: number;
  dailyData: DailyReadingData[];
}

export interface MonthlyReadingData {
  month: string;
  totalMinutes: number;
  weeklyData: WeeklyReadingData[];
}

export interface ReadingStatistics {
  version: string;
  lastUpdated: number;
  readingSessions: ReadingSession[];
  bookStats: { [bookHash: string]: BookReadingStats };
  dailyStats: { [dateKey: string]: DailyReadingData };
  weeklyStats: { [weekKey: string]: WeeklyReadingData };
  monthlyStats: { [monthKey: string]: MonthlyReadingData };
}

export interface ActiveReadingSession {
  bookHash: string;
  bookTitle: string;
  startTime: number;
  currentChapterId: string | null;
  currentChapterTitle: string;
  chapterStartTime: number;
  pageTurns: number;
}
