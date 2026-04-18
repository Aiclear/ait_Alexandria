import { createAsyncThunk, createSlice, PayloadAction } from '@reduxjs/toolkit'
import {
  ReadingStatistics,
  ReadingSession,
  BookReadingStats,
  DailyReadingData,
  WeeklyReadingData,
  MonthlyReadingData,
  ActiveReadingSession,
  ChapterReadingRecord,
} from './readingStatsTypes'
import {
  loadReadingStats,
  saveReadingStats,
  endReadingSession as endSessionInStorage,
  createReadingSession,
  getTodayStats,
  getWeeklyStats,
  getMonthlyStats,
  getBookStats,
  getAllBookStats,
} from '@shared/scripts/ReadingStatsManager'

export interface ReadingStatsState {
  stats: ReadingStatistics | null;
  activeSession: ActiveReadingSession | null;
  loading: boolean;
  error: string | null;
  todayStats: DailyReadingData | null;
  weeklyStats: WeeklyReadingData[];
  monthlyStats: MonthlyReadingData[];
  allBookStats: BookReadingStats[];
}

const initialState: ReadingStatsState = {
  stats: null,
  activeSession: null,
  loading: false,
  error: null,
  todayStats: null,
  weeklyStats: [],
  monthlyStats: [],
  allBookStats: [],
}

export const loadStatsThunk = createAsyncThunk(
  'readingStats/loadStats',
  async (forceReload: boolean = true) => {
    return await loadReadingStats(forceReload)
  }
)

export const refreshAllStatsThunk = createAsyncThunk(
  'readingStats/refreshAllStats',
  async () => {
    const stats = await loadReadingStats(true)
    const today = await getTodayStats()
    const weekly = await getWeeklyStats()
    const monthly = await getMonthlyStats()
    const books = await getAllBookStats()
    return { stats, today, weekly, monthly, books }
  }
)

export const loadTodayStatsThunk = createAsyncThunk(
  'readingStats/loadTodayStats',
  async () => {
    return await getTodayStats()
  }
)

export const loadWeeklyStatsThunk = createAsyncThunk(
  'readingStats/loadWeeklyStats',
  async () => {
    return await getWeeklyStats()
  }
)

export const loadMonthlyStatsThunk = createAsyncThunk(
  'readingStats/loadMonthlyStats',
  async () => {
    return await getMonthlyStats()
  }
)

export const loadAllBookStatsThunk = createAsyncThunk(
  'readingStats/loadAllBookStats',
  async () => {
    return await getAllBookStats()
  }
)

export const startReadingSessionThunk = createAsyncThunk(
  'readingStats/startSession',
  async (payload: { bookHash: string; bookTitle: string; author?: string }) => {
    return createReadingSession(payload.bookHash, payload.bookTitle, payload.author || '')
  }
)

export const endReadingSessionThunk = createAsyncThunk(
  'readingStats/endSession',
  async (payload: {
    activeSession: ActiveReadingSession;
    chaptersRead: ChapterReadingRecord[];
    totalWordsInBook?: number;
  }) => {
    await endSessionInStorage(
      payload.activeSession,
      payload.chaptersRead,
      payload.totalWordsInBook || 0
    )
    return true
  }
)

export const readingStatsSlice = createSlice({
  name: 'readingStats',
  initialState,
  reducers: {
    incrementPageTurn: (state) => {
      if (state.activeSession) {
        state.activeSession.pageTurns += 1
      }
    },
    setCurrentChapter: (state, action: PayloadAction<{ chapterId: string; chapterTitle: string }>) => {
      if (state.activeSession) {
        state.activeSession.currentChapterId = action.payload.chapterId
        state.activeSession.currentChapterTitle = action.payload.chapterTitle
        state.activeSession.chapterStartTime = Date.now()
      }
    },
    clearActiveSession: (state) => {
      state.activeSession = null
    },
    setError: (state, action: PayloadAction<string | null>) => {
      state.error = action.payload
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(loadStatsThunk.pending, (state) => {
        state.loading = true
        state.error = null
      })
      .addCase(loadStatsThunk.fulfilled, (state, action) => {
        state.loading = false
        state.stats = action.payload
      })
      .addCase(loadStatsThunk.rejected, (state, action) => {
        state.loading = false
        state.error = action.error.message || 'Failed to load stats'
      })
      .addCase(startReadingSessionThunk.fulfilled, (state, action) => {
        state.activeSession = action.payload
      })
      .addCase(endReadingSessionThunk.fulfilled, (state) => {
        state.activeSession = null
      })
      .addCase(loadTodayStatsThunk.fulfilled, (state, action) => {
        state.todayStats = action.payload
      })
      .addCase(loadWeeklyStatsThunk.fulfilled, (state, action) => {
        state.weeklyStats = action.payload
      })
      .addCase(loadMonthlyStatsThunk.fulfilled, (state, action) => {
        state.monthlyStats = action.payload
      })
      .addCase(loadAllBookStatsThunk.fulfilled, (state, action) => {
        state.allBookStats = action.payload
      })
      .addCase(refreshAllStatsThunk.pending, (state) => {
        state.loading = true
      })
      .addCase(refreshAllStatsThunk.fulfilled, (state, action) => {
        state.loading = false
        state.stats = action.payload.stats
        state.todayStats = action.payload.today
        state.weeklyStats = action.payload.weekly
        state.monthlyStats = action.payload.monthly
        state.allBookStats = action.payload.books
      })
      .addCase(refreshAllStatsThunk.rejected, (state) => {
        state.loading = false
      })
  },
})

export const {
  incrementPageTurn,
  setCurrentChapter,
  clearActiveSession,
  setError,
} = readingStatsSlice.actions

export default readingStatsSlice.reducer
