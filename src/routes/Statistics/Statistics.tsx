import React, { useEffect, useState } from 'react';
import { useNavigate } from "react-router-dom";
import styles from './Statistics.module.scss';
import BackArrow from '@resources/feathericons/arrow-left.svg';
import RefreshIcon from '@resources/feathericons/refresh-cw.svg';
import TitleBarButtons from "@shared/components/TitleBarButtons";
import { useAppDispatch, useAppSelector } from '@store/hooks';
import {
  loadTodayStatsThunk,
  loadWeeklyStatsThunk,
  loadMonthlyStatsThunk,
  loadAllBookStatsThunk,
  loadStatsThunk,
  refreshAllStatsThunk
} from '@store/slices/readingStats';
import { 
  DailyReadingData, 
  WeeklyReadingData, 
  MonthlyReadingData,
  BookReadingStats,
  ChapterStats
} from '@store/slices/readingStatsTypes';
import { formatDuration, formatReadingSpeed } from '@shared/scripts/ReadingStatsManager';

type TimePeriod = 'today' | 'week' | 'month';

const Statistics = () => {
  const navigate = useNavigate();
  const dispatch = useAppDispatch();
  
  const [selectedPeriod, setSelectedPeriod] = useState<TimePeriod>('today');
  const [maxMinutes, setMaxMinutes] = useState(0);
  
  const { todayStats, weeklyStats, monthlyStats, allBookStats, loading } = useAppSelector((state) => state.readingStats);

  useEffect(() => {
    dispatch(refreshAllStatsThunk());
  }, [dispatch]);

  const getChartData = () => {
    switch (selectedPeriod) {
      case 'today':
        return formatTodayData(todayStats);
      case 'week':
        return formatWeeklyData(weeklyStats);
      case 'month':
        return formatMonthlyData(monthlyStats);
      default:
        return [];
    }
  };

  const formatTodayData = (data: DailyReadingData | null) => {
    if (!data) return [];
    return [{
      label: '今日',
      minutes: data.totalMinutes
    }];
  };

  const formatWeeklyData = (data: WeeklyReadingData[]) => {
    if (!data || data.length === 0) return [];
    
    const days = ['周一', '周二', '周三', '周四', '周五', '周六', '周日'];
    const today = new Date();
    const dayOfWeek = today.getDay();
    const mondayOffset = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
    
    const result = [];
    for (let i = 0; i < 7; i++) {
      const date = new Date(today);
      date.setDate(date.getDate() + mondayOffset + i);
      const dateKey = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
      
      let minutes = 0;
      if (data[0]?.dailyData) {
        const dayData = data[0].dailyData.find(d => d.date === dateKey);
        if (dayData) {
          minutes = dayData.totalMinutes;
        }
      }
      
      result.push({
        label: days[i],
        minutes
      });
    }
    return result;
  };

  const formatMonthlyData = (data: MonthlyReadingData[]) => {
    if (!data || data.length === 0) return [];
    
    const weeks = ['第1周', '第2周', '第3周', '第4周'];
    const result = weeks.map((label, i) => ({
      label,
      minutes: data[0]?.weeklyData?.[i]?.totalMinutes || 0
    }));
    
    return result;
  };

  const chartData = getChartData();
  
  useEffect(() => {
    const max = Math.max(...chartData.map(d => d.minutes), 60);
    setMaxMinutes(max);
  }, [chartData]);

  const getTotalReadingTime = () => {
    if (!allBookStats || allBookStats.length === 0) return 0;
    return allBookStats.reduce((sum, book) => sum + book.totalReadingTime, 0);
  };

  const getTotalBooksRead = () => {
    return allBookStats?.length || 0;
  };

  const getTotalReadingSessions = () => {
    if (!allBookStats || allBookStats.length === 0) return 0;
    return allBookStats.reduce((sum, book) => sum + book.readingSessions, 0);
  };

  const getDifficultyColor = (difficulty: string) => {
    switch (difficulty) {
      case 'hard':
        return '#ef4444';
      case 'medium':
        return '#f59e0b';
      case 'easy':
        return '#22c55e';
      default:
        return '#6b7280';
    }
  };

  const getDifficultyLabel = (difficulty: string) => {
    switch (difficulty) {
      case 'hard':
        return '难';
      case 'medium':
        return '中等';
      case 'easy':
        return '易';
      default:
        return '未知';
    }
  };

  const renderChart = () => {
    if (loading) {
      return (
        <div className={styles.loadingContainer}>
          加载中...
        </div>
      );
    }

    if (chartData.length === 0 || chartData.every(d => d.minutes === 0)) {
      return (
        <div className={styles.emptyState}>
          <div className={styles.emptyIcon}>📚</div>
          <div className={styles.emptyText}>暂无阅读数据</div>
          <div className={styles.emptySubtext}>开始阅读一本书来记录您的阅读统计</div>
        </div>
      );
    }

    return (
      <div className={styles.chartContainer}>
        {chartData.map((data, index) => {
          const height = maxMinutes > 0 ? (data.minutes / maxMinutes) * 200 : 0;
          return (
            <div key={index} className={styles.barContainer}>
              <div 
                className={styles.bar} 
                style={{ height: `${Math.max(height, 4)}px` }}
                data-minutes={data.minutes.toFixed(1)}
              />
              <div className={styles.barLabel}>{data.label}</div>
            </div>
          );
        })}
      </div>
    );
  };

  const renderBookStats = () => {
    if (!allBookStats || allBookStats.length === 0) {
      return (
        <div className={styles.emptyState}>
          <div className={styles.emptyIcon}>📖</div>
          <div className={styles.emptyText}>暂无书籍统计</div>
          <div className={styles.emptySubtext}>阅读书籍后将显示详细统计</div>
        </div>
      );
    }

    return (
      <div className={styles.booksGrid}>
        {allBookStats.map((book: BookReadingStats) => (
          <div key={book.bookHash} className={styles.bookCard}>
            <div className={styles.bookHeader}>
              <div className={styles.bookTitle}>{book.bookTitle}</div>
            </div>
            
            <div className={styles.statsRow}>
              <div className={styles.statItem}>
                <div className={styles.statLabel}>总阅读时长</div>
                <div className={styles.statValue}>{formatDuration(book.totalReadingTime)}</div>
              </div>
              <div className={styles.statItem}>
                <div className={styles.statLabel}>阅读次数</div>
                <div className={styles.statValue}>{book.readingSessions} 次</div>
              </div>
            </div>
            
            <div className={styles.statsRow}>
              <div className={styles.statItem}>
                <div className={styles.statLabel}>阅读速度</div>
                <div className={styles.statValue}>
                  {book.averageReadingSpeed > 0 
                    ? formatReadingSpeed(book.averageReadingSpeed)
                    : '计算中'}
                </div>
              </div>
              <div className={styles.statItem}>
                <div className={styles.statLabel}>剩余时间</div>
                <div className={styles.statValue}>
                  {book.estimatedTimeRemaining > 0 
                    ? formatDuration(book.estimatedTimeRemaining)
                    : '未知'}
                </div>
              </div>
            </div>

            {book.longestReadingChapter && (
              <div className={styles.longestChapter}>
                <div className={styles.chapterLabel}>阅读最久章节</div>
                <div className={styles.chapterTitle}>{book.longestReadingChapter.chapterTitle}</div>
                <div className={styles.chapterTime}>
                  累计阅读: {formatDuration(book.longestReadingChapter.totalTime)}
                </div>
              </div>
            )}

            {Object.keys(book.chapterStats).length > 0 && (
              <div className={styles.longestChapter}>
                <div className={styles.chapterLabel}>章节难易度</div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', marginTop: '8px' }}>
                  {Object.values(book.chapterStats).slice(0, 5).map((chapter: ChapterStats, idx: number) => (
                    <div 
                      key={idx}
                      style={{
                        width: '8px',
                        height: '24px',
                        borderRadius: '2px',
                        backgroundColor: getDifficultyColor(chapter.difficultyLevel),
                        cursor: 'pointer'
                      }}
                      title={`${chapter.chapterTitle}: ${getDifficultyLabel(chapter.difficultyLevel)} (${formatDuration(chapter.totalReadingTime)})`}
                    />
                  ))}
                  {Object.keys(book.chapterStats).length > 5 && (
                    <div style={{ fontSize: '12px', color: 'var(--secondary-text)', alignSelf: 'center' }}>
                      +{Object.keys(book.chapterStats).length - 5} 更多
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        ))}
      </div>
    );
  };

  return (
    <div className={styles.statisticsPageContainer}>
      <div data-tauri-drag-region className={styles.titleBar}>
        <div 
          data-tauri-no-drag-region
          onClick={() => navigate("/")} 
          className={styles.backButtonContainer}
        >
          <BackArrow viewBox="0 0 24 24"/>
        </div>
        <div className={styles.titleText}>阅读统计</div>
        <div 
          data-tauri-no-drag-region
          onClick={() => dispatch(refreshAllStatsThunk())} 
          className={styles.refreshButtonContainer}
        >
          <RefreshIcon viewBox="0 0 24 24"/>
        </div>
        <div className={styles.titleBarButtonsContainer}>
          <TitleBarButtons/>
        </div>
      </div>

      <div className={styles.contentContainer}>
        <div className={styles.summaryGrid}>
          <div className={styles.summaryCard}>
            <div className={styles.summaryLabel}>总阅读时长</div>
            <div className={styles.summaryValue}>{formatDuration(getTotalReadingTime())}</div>
          </div>
          <div className={styles.summaryCard}>
            <div className={styles.summaryLabel}>统计书籍</div>
            <div className={styles.summaryValue}>{getTotalBooksRead()}</div>
          </div>
          <div className={styles.summaryCard}>
            <div className={styles.summaryLabel}>阅读次数</div>
            <div className={styles.summaryValue}>{getTotalReadingSessions()}</div>
          </div>
        </div>

        <div className={styles.card}>
          <div className={styles.sectionTitle}>阅读时长统计</div>
          
          <div className={styles.tabContainer}>
            <button 
              className={`${styles.tabButton} ${selectedPeriod === 'today' ? styles.active : ''}`}
              onClick={() => setSelectedPeriod('today')}
            >
              今日
            </button>
            <button 
              className={`${styles.tabButton} ${selectedPeriod === 'week' ? styles.active : ''}`}
              onClick={() => setSelectedPeriod('week')}
            >
              本周
            </button>
            <button 
              className={`${styles.tabButton} ${selectedPeriod === 'month' ? styles.active : ''}`}
              onClick={() => setSelectedPeriod('month')}
            >
              本月
            </button>
          </div>

          {renderChart()}
        </div>

        <div className={styles.card}>
          <div className={styles.sectionTitle}>书籍统计</div>
          {renderBookStats()}
        </div>

        <div className={styles.card}>
          <div className={styles.sectionTitle}>难易度说明</div>
          <div style={{ display: 'flex', gap: '24px', flexWrap: 'wrap' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <div style={{ width: '12px', height: '24px', borderRadius: '2px', backgroundColor: '#ef4444' }} />
              <span>≥ 5 分钟（难）</span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <div style={{ width: '12px', height: '24px', borderRadius: '2px', backgroundColor: '#f59e0b' }} />
              <span>3-5 分钟（中等）</span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <div style={{ width: '12px', height: '24px', borderRadius: '2px', backgroundColor: '#22c55e' }} />
              <span>＜ 3 分钟（易）</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Statistics;
