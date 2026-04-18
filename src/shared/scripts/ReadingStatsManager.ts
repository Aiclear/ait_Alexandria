import { fs } from '@tauri-apps/api';
import { invoke } from '@tauri-apps/api/tauri';
import { v4 as uuidv4 } from 'uuid';
import {
  ReadingStatistics,
  ReadingSession,
  ChapterReadingRecord,
  BookReadingStats,
  DailyReadingData,
  WeeklyReadingData,
  MonthlyReadingData,
  ChapterStats,
  ActiveReadingSession,
} from './readingStatsTypes';

const STATS_FILE_NAME = 'reading_stats.json';

let cachedStats: ReadingStatistics | null = null;

const getDefaultStats = (): ReadingStatistics => ({
  version: '1.0',
  lastUpdated: Date.now(),
  readingSessions: [],
  bookStats: {},
  dailyStats: {},
  weeklyStats: {},
  monthlyStats: {},
});

const migrateStats = (data: any): ReadingStatistics => {
  const defaultStats = getDefaultStats();
  
  if (!data || typeof data !== 'object') {
    return defaultStats;
  }
  
  return {
    version: data.version || defaultStats.version,
    lastUpdated: data.lastUpdated || defaultStats.lastUpdated,
    readingSessions: Array.isArray(data.readingSessions) ? data.readingSessions : [],
    bookStats: (data.bookStats && typeof data.bookStats === 'object') ? data.bookStats : {},
    dailyStats: (data.dailyStats && typeof data.dailyStats === 'object') ? data.dailyStats : {},
    weeklyStats: (data.weeklyStats && typeof data.weeklyStats === 'object') ? data.weeklyStats : {},
    monthlyStats: (data.monthlyStats && typeof data.monthlyStats === 'object') ? data.monthlyStats : {},
  };
};

const getDateKey = (date: Date): string => {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
};

const getWeekKey = (date: Date): string => {
  const startOfWeek = new Date(date);
  const day = startOfWeek.getDay();
  const diff = startOfWeek.getDate() - day + (day === 0 ? -6 : 1);
  startOfWeek.setDate(diff);
  return getDateKey(startOfWeek);
};

const getMonthKey = (date: Date): string => {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
};

const getStatsFilePath = async (): Promise<string> => {
  const configPath = await invoke<string>('get_config_path_js');
  return `${configPath}/${STATS_FILE_NAME}`;
};

export const loadReadingStats = async (forceReload: boolean = false): Promise<ReadingStatistics> => {
  if (cachedStats && !forceReload) {
    return cachedStats;
  }

  try {
    const filePath = await getStatsFilePath();
    const fileExists = await fs.exists(filePath);
    
    if (!fileExists) {
      const defaultStats = getDefaultStats();
      await saveReadingStats(defaultStats);
      cachedStats = defaultStats;
      return defaultStats;
    }

    const fileContent = await fs.readTextFile(filePath);
    const rawData = JSON.parse(fileContent);
    const stats = migrateStats(rawData);
    cachedStats = stats;
    return stats;
  } catch (error) {
    console.error('Failed to load reading stats:', error);
    const defaultStats = getDefaultStats();
    cachedStats = defaultStats;
    return defaultStats;
  }
};

export const clearStatsCache = (): void => {
  cachedStats = null;
};

export const saveReadingStats = async (stats: ReadingStatistics): Promise<void> => {
  try {
    const filePath = await getStatsFilePath();
    stats.lastUpdated = Date.now();
    cachedStats = stats;
    await fs.writeTextFile({
      path: filePath,
      contents: JSON.stringify(stats, null, 2),
    });
  } catch (error) {
    console.error('Failed to save reading stats:', error);
    throw error;
  }
};

export const createReadingSession = (
  bookHash: string,
  bookTitle: string,
  author: string = ''
): ActiveReadingSession => {
  return {
    bookHash,
    bookTitle,
    startTime: Date.now(),
    currentChapterId: null,
    currentChapterTitle: '',
    chapterStartTime: Date.now(),
    pageTurns: 0,
  };
};

export const endReadingSession = async (
  activeSession: ActiveReadingSession,
  chaptersRead: ChapterReadingRecord[] = [],
  totalWordsInBook: number = 0
): Promise<void> => {
  const stats = await loadReadingStats(true);
  const endTime = Date.now();
  const duration = endTime - activeSession.startTime;

  if (duration < 100) {
    console.log('Reading session too short, not recording');
    return;
  }

  const session: ReadingSession = {
    id: uuidv4(),
    bookHash: activeSession.bookHash,
    bookTitle: activeSession.bookTitle,
    startTime: activeSession.startTime,
    endTime,
    duration,
    pageTurns: activeSession.pageTurns,
    chaptersRead,
  };

  console.log('Saving reading session:', {
    bookHash: session.bookHash,
    duration: session.duration,
    pageTurns: session.pageTurns,
    chaptersCount: session.chaptersRead.length
  });

  stats.readingSessions.push(session);

  updateBookStats(stats, session, totalWordsInBook);
  updateTimeStats(stats, session);

  await saveReadingStats(stats);
  console.log('Reading session saved successfully');
};

const updateBookStats = (
  stats: ReadingStatistics,
  session: ReadingSession,
  totalWordsInBook: number
): void => {
  const bookHash = session.bookHash;
  
  if (!stats.bookStats[bookHash]) {
    stats.bookStats[bookHash] = {
      bookHash,
      bookTitle: session.bookTitle,
      author: '',
      totalReadingTime: 0,
      totalPageTurns: 0,
      totalWordsRead: 0,
      readingSessions: 0,
      averageReadingSpeed: 0,
      estimatedTimeRemaining: 0,
      totalWordsInBook,
      longestReadingChapter: null,
      chapterStats: {},
    };
  }

  const bookStats = stats.bookStats[bookHash];
  bookStats.totalReadingTime += session.duration;
  bookStats.totalPageTurns += session.pageTurns;
  bookStats.readingSessions += 1;

  let totalWordsInSession = 0;
  for (const chapter of session.chaptersRead) {
    totalWordsInSession += chapter.wordCount;
    updateChapterStats(bookStats, chapter);
  }
  bookStats.totalWordsRead += totalWordsInSession;

  const totalMinutes = bookStats.totalReadingTime / 60000;
  if (totalMinutes > 0 && bookStats.totalWordsRead > 0) {
    bookStats.averageReadingSpeed = Math.round(bookStats.totalWordsRead / totalMinutes);
  }

  if (bookStats.totalWordsInBook > 0 && bookStats.averageReadingSpeed > 0) {
    const remainingWords = bookStats.totalWordsInBook - bookStats.totalWordsRead;
    if (remainingWords > 0) {
      bookStats.estimatedTimeRemaining = (remainingWords / bookStats.averageReadingSpeed) * 60000;
    }
  }

  updateLongestChapter(bookStats);
};

const updateChapterStats = (
  bookStats: BookReadingStats,
  chapterRecord: ChapterReadingRecord
): void => {
  const chapterHref = chapterRecord.chapterHref;
  
  if (!bookStats.chapterStats[chapterHref]) {
    bookStats.chapterStats[chapterHref] = {
      chapterId: chapterRecord.chapterId,
      chapterHref,
      chapterTitle: chapterRecord.chapterTitle,
      chapterIndex: chapterRecord.chapterIndex,
      totalReadingTime: 0,
      readingCount: 0,
      wordCount: chapterRecord.wordCount,
      difficultyLevel: 'easy',
    };
  }

  const chapterStats = bookStats.chapterStats[chapterHref];
  chapterStats.totalReadingTime += chapterRecord.duration;
  chapterStats.readingCount += 1;

  const avgReadingTime = chapterStats.totalReadingTime / chapterStats.readingCount;
  const avgMinutes = avgReadingTime / 60000;

  if (avgMinutes >= 5) {
    chapterStats.difficultyLevel = 'hard';
  } else if (avgMinutes >= 3) {
    chapterStats.difficultyLevel = 'medium';
  } else {
    chapterStats.difficultyLevel = 'easy';
  }
};

const updateLongestChapter = (bookStats: BookReadingStats): void => {
  let longestTime = 0;
  let longestChapter: string | null = null;
  let longestTitle = '';

  for (const [chapterHref, stats] of Object.entries(bookStats.chapterStats)) {
    if (stats.totalReadingTime > longestTime) {
      longestTime = stats.totalReadingTime;
      longestChapter = chapterHref;
      longestTitle = stats.chapterTitle;
    }
  }

  if (longestChapter) {
    bookStats.longestReadingChapter = {
      chapterId: longestChapter,
      chapterTitle: longestTitle,
      totalTime: longestTime,
    };
  }
};

const updateTimeStats = (stats: ReadingStatistics, session: ReadingSession): void => {
  const startTime = new Date(session.startTime);
  const dateKey = getDateKey(startTime);
  const weekKey = getWeekKey(startTime);
  const monthKey = getMonthKey(startTime);
  const minutes = session.duration / 60000;

  if (!stats.dailyStats[dateKey]) {
    stats.dailyStats[dateKey] = {
      date: dateKey,
      totalMinutes: 0,
      books: {},
    };
  }
  stats.dailyStats[dateKey].totalMinutes += minutes;
  if (!stats.dailyStats[dateKey].books[session.bookHash]) {
    stats.dailyStats[dateKey].books[session.bookHash] = 0;
  }
  stats.dailyStats[dateKey].books[session.bookHash] += minutes;

  if (!stats.weeklyStats[weekKey]) {
    stats.weeklyStats[weekKey] = {
      weekStart: weekKey,
      totalMinutes: 0,
      dailyData: [],
    };
  }
  stats.weeklyStats[weekKey].totalMinutes += minutes;

  if (!stats.monthlyStats[monthKey]) {
    stats.monthlyStats[monthKey] = {
      month: monthKey,
      totalMinutes: 0,
      weeklyData: [],
    };
  }
  stats.monthlyStats[monthKey].totalMinutes += minutes;
};

export const getTodayStats = async (): Promise<DailyReadingData | null> => {
  const stats = await loadReadingStats();
  const todayKey = getDateKey(new Date());
  return stats.dailyStats[todayKey] || null;
};

export const getWeeklyStats = async (): Promise<WeeklyReadingData[]> => {
  const stats = await loadReadingStats();
  const now = new Date();
  const weeks: WeeklyReadingData[] = [];

  for (let i = 0; i < 4; i++) {
    const weekDate = new Date(now);
    weekDate.setDate(weekDate.getDate() - i * 7);
    const weekKey = getWeekKey(weekDate);
    
    if (stats.weeklyStats[weekKey]) {
      weeks.push(stats.weeklyStats[weekKey]);
    }
  }

  return weeks;
};

export const getMonthlyStats = async (): Promise<MonthlyReadingData[]> => {
  const stats = await loadReadingStats();
  const now = new Date();
  const months: MonthlyReadingData[] = [];

  for (let i = 0; i < 6; i++) {
    const monthDate = new Date(now);
    monthDate.setMonth(monthDate.getMonth() - i);
    const monthKey = getMonthKey(monthDate);
    
    if (stats.monthlyStats[monthKey]) {
      months.push(stats.monthlyStats[monthKey]);
    }
  }

  return months;
};

export const getBookStats = async (bookHash: string): Promise<BookReadingStats | null> => {
  const stats = await loadReadingStats();
  return stats.bookStats[bookHash] || null;
};

export const getAllBookStats = async (): Promise<BookReadingStats[]> => {
  const stats = await loadReadingStats();
  return Object.values(stats.bookStats);
};

export const getChapterDifficulty = async (
  bookHash: string,
  chapterHref: string
): Promise<'easy' | 'medium' | 'hard' | null> => {
  const bookStats = await getBookStats(bookHash);
  if (!bookStats || !bookStats.chapterStats[chapterHref]) {
    return null;
  }
  return bookStats.chapterStats[chapterHref].difficultyLevel;
};

export const formatDuration = (ms: number): string => {
  const minutes = Math.floor(ms / 60000);
  const hours = Math.floor(minutes / 60);
  const remainingMinutes = minutes % 60;
  
  if (hours > 0) {
    return `${hours}小时${remainingMinutes}分钟`;
  }
  return `${minutes}分钟`;
};

export const formatReadingSpeed = (wordsPerMinute: number): string => {
  return `${wordsPerMinute} 字/分钟`;
};
