import styles from './Characters.module.scss'
import React, { useEffect, useRef, useState, useCallback } from 'react'
import { useAppSelector } from '@store/hooks'

const STOP_WORDS = new Set([
  'The', 'A', 'An', 'And', 'Or', 'But', 'So', 'For', 'Of', 'In', 'On', 'At',
  'To', 'From', 'With', 'By', 'About', 'Into', 'Over', 'Under', 'Above',
  'He', 'She', 'It', 'We', 'You', 'They', 'I', 'Me', 'Him', 'Her', 'Us', 'Them',
  'His', 'Her', 'Their', 'My', 'Your', 'Its', 'Our', 'This', 'That', 'These', 'Those',
  'Is', 'Are', 'Was', 'Were', 'Be', 'Been', 'Being', 'Have', 'Has', 'Had',
  'Do', 'Does', 'Did', 'Will', 'Would', 'Could', 'Should', 'May', 'Might',
  'Must', 'Shall', 'Can', 'Need', 'Dare', 'Ought', 'Used',
  'What', 'When', 'Where', 'Which', 'Who', 'Whom', 'Whose', 'Why', 'How',
  'If', 'Because', 'As', 'Since', 'While', 'Although', 'Though', 'Even',
  'Unless', 'Until', 'Before', 'After', 'During', 'Once', 'Whenever',
  'Wherever', 'However', 'Whatever', 'Whoever', 'Whichever',
  'Not', 'No', 'None', 'Nothing', 'Nobody', 'Nowhere', 'Never',
  'All', 'Every', 'Each', 'Both', 'Either', 'Neither', 'Some', 'Any',
  'Many', 'Much', 'More', 'Most', 'Few', 'Little', 'Less', 'Least',
  'Other', 'Another', 'Such', 'Same', 'Different', 'Own',
  'Chapter', 'Book', 'Part', 'Section', 'Volume', 'Edition',
  'Copyright', 'Published', 'Printed', 'Written', 'Edited',
  'January', 'February', 'March', 'April', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
  'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday',
  'Mr', 'Mrs', 'Ms', 'Miss', 'Dr', 'Prof', 'Rev', 'Sir', 'Lady', 'Lord',
  'Jr', 'Sr', 'PhD', 'MD', 'Esq', 'Hon', 'Rt', 'Very', 'Most',
  'Please', 'Thank', 'Thanks', 'Hello', 'Hi', 'Goodbye', 'Bye',
  'Yes', 'Yeah', 'No', 'Nope', 'Maybe', 'Perhaps', 'Probably',
  'Well', 'Oh', 'Ah', 'Wow', 'Hey', 'Hmm', 'Um',
  'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten',
  'First', 'Second', 'Third', 'Fourth', 'Fifth', 'Sixth', 'Seventh', 'Eighth', 'Ninth', 'Tenth',
  'Last', 'Next', 'Previous', 'Middle',
  'New', 'Old', 'Young', 'Big', 'Small', 'Large', 'Great',
  'Good', 'Bad', 'Better', 'Worse', 'Best', 'Worst',
  'Right', 'Left', 'Up', 'Down', 'Forward', 'Back',
  'High', 'Low', 'Deep', 'Shallow', 'Wide', 'Narrow',
  'Long', 'Short', 'Tall', 'Thick', 'Thin', 'Flat',
  'Hot', 'Cold', 'Warm', 'Cool', 'Wet', 'Dry',
  'Happy', 'Sad', 'Angry', 'Calm', 'Excited', 'Bored',
  'Beautiful', 'Ugly', 'Pretty', 'Handsome', 'Nice',
  'Important', 'Unimportant', 'Necessary', 'Unnecessary',
  'Possible', 'Impossible', 'Likely', 'Unlikely',
  'Easy', 'Hard', 'Difficult', 'Simple', 'Complex',
  'True', 'False', 'Real', 'Fake', 'Actual', 'Virtual',
  'Only', 'Just', 'Even', 'Also', 'Too', 'Either',
  'Still', 'Yet', 'Already', 'Soon', 'Later', 'Now',
  'Here', 'There', 'Everywhere', 'Nowhere', 'Somewhere',
  'Again', 'Once', 'Twice', 'Often', 'Seldom',
  'Always', 'Never', 'Sometimes', 'Usually', 'Rarely',
  'Almost', 'Nearly', 'Quite', 'Rather', 'Very',
  'Come', 'Go', 'Take', 'Make', 'Get', 'Have',
  'Give', 'Keep', 'Let', 'Put', 'Set', 'Send', 'Bring',
  'Use', 'Find', 'Tell', 'Ask', 'Say', 'Speak', 'Talk',
  'Know', 'Think', 'Believe', 'Understand', 'Remember', 'Forget',
  'Want', 'Need', 'Like', 'Love', 'Hate', 'Dislike',
  'See', 'Hear', 'Feel', 'Smell', 'Taste', 'Touch',
  'Look', 'Listen', 'Watch', 'Read', 'Write', 'Draw',
  'Buy', 'Sell', 'Pay', 'Cost', 'Spend', 'Save',
  'Start', 'Stop', 'Begin', 'End', 'Continue', 'Finish',
  'Open', 'Close', 'Turn', 'Switch', 'Press', 'Push', 'Pull',
  'Walk', 'Run', 'Jump', 'Fly', 'Swim', 'Drive', 'Ride',
  'Eat', 'Drink', 'Sleep', 'Wake', 'Live', 'Die',
  'Work', 'Play', 'Study', 'Learn', 'Teach', 'Help',
  'Call', 'Visit', 'Meet', 'Leave', 'Arrive', 'Depart',
  'Stay', 'Move', 'Change', 'Grow', 'Develop', 'Improve',
  'Break', 'Fix', 'Repair', 'Build', 'Destroy', 'Create',
  'Lose', 'Win', 'Gain',
  'Appear', 'Disappear', 'Happen', 'Occur', 'Exist', 'Seem',
  'Become', 'Remain', 'Stay', 'Keep', 'Continue', 'Last',
  'According', 'Due', 'Instead', 'Regardless',
  'Apart', 'Besides',
  'Among', 'Between', 'Through', 'Across', 'Along', 'Around',
  'Against', 'Behind', 'Below', 'Beneath',
  'Beside', 'Beyond', 'Down', 'Inside', 'Into',
  'Near', 'Off', 'Onto', 'Opposite', 'Outside',
  'Past', 'Round', 'Throughout',
  'Toward', 'Under', 'Underneath', 'Upon', 'Within', 'Without',
])

interface NameCount {
  name: string
  count: number
}

const extractTextFromDocument = (doc: Document): string => {
  const scripts = doc.querySelectorAll('script, style, noscript')
  scripts.forEach(s => s.remove())
  return doc.body?.textContent || ''
}

const extractNames = (text: string): Map<string, number> => {
  const nameCounts = new Map<string, number>()
  
  const sentences = text.split(/[.!?]+/)
  
  for (const sentence of sentences) {
    const trimmedSentence = sentence.trim()
    if (!trimmedSentence) continue
    
    const namePattern = /(?:(?:Mr|Mrs|Ms|Miss|Dr|Prof|Rev|Sir|Lady|Lord)\.?\s+)?([A-Z][a-z]+(?:\s+[A-Z][a-z]+){0,2})(?:\s+(?:Jr|Sr|I{1,3}|IV|V|VI|VII|VIII|IX|X)\.?)?/g
    const matches = [...trimmedSentence.matchAll(namePattern)]
    
    for (const match of matches) {
      const name = match[1]?.trim()
      if (!name) continue
      
      const words = name.split(/\s+/)
      
      if (words.length === 1) {
        const word = words[0]
        if (STOP_WORDS.has(word)) continue
        if (word.length <= 2) continue
        
        const matchIndex = match.index || 0
        const beforeMatch = trimmedSentence.substring(0, matchIndex).trim()
        if (beforeMatch === '') continue
      } else {
        const hasStopWord = words.some(word => STOP_WORDS.has(word))
        if (hasStopWord) continue
      }
      
      const currentCount = nameCounts.get(name) || 0
      nameCounts.set(name, currentCount + 1)
    }
  }
  
  return nameCounts
}

const BarChart: React.FC<{ data: NameCount[]; maxCount: number }> = ({ data, maxCount }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const selectedTheme = useAppSelector((state) => state.appState.selectedTheme)
  const themes = useAppSelector((state) => state.appState.themes)
  const currentTheme = themes[selectedTheme]
  const isDark = currentTheme?.ui?.bg && currentTheme.ui.bg.toLowerCase().includes('dark')

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas || data.length === 0) return

    const ctx = canvas.getContext('2d')
    if (!ctx) return

    const dpr = window.devicePixelRatio || 1
    const rect = canvas.getBoundingClientRect()
    
    canvas.width = rect.width * dpr
    canvas.height = rect.height * dpr
    ctx.scale(dpr, dpr)

    const padding = { top: 20, right: 40, bottom: 80, left: 50 }
    const chartWidth = rect.width - padding.left - padding.right
    const chartHeight = rect.height - padding.top - padding.bottom

    const barWidth = Math.min(chartWidth / data.length - 8, 40)
    const barGap = 8

    const bgColor = isDark ? '#1e1e1e' : '#ffffff'
    const textColor = isDark ? '#e0e0e0' : '#333333'
    const gridColor = isDark ? 'rgba(255,255,255,0.1)' : 'rgba(0,0,0,0.1)'
    const barColors = [
      '#4CAF50', '#2196F3', '#FF9800', '#E91E63', '#9C27B0',
      '#00BCD4', '#8BC34A', '#FFEB3B', '#FF5722', '#607D8B',
      '#3F51B5', '#795548', '#009688', '#C2185B', '#7B1FA2',
      '#1976D2', '#388E3C', '#F57C00', '#D32F2F', '#512DA8'
    ]

    ctx.fillStyle = bgColor
    ctx.fillRect(0, 0, rect.width, rect.height)

    ctx.strokeStyle = gridColor
    ctx.lineWidth = 1
    
    const numGridLines = 5
    for (let i = 0; i <= numGridLines; i++) {
      const y = padding.top + (chartHeight / numGridLines) * i
      ctx.beginPath()
      ctx.moveTo(padding.left, y)
      ctx.lineTo(rect.width - padding.right, y)
      ctx.stroke()
      
      const value = Math.round(maxCount - (maxCount / numGridLines) * i)
      ctx.fillStyle = textColor
      ctx.font = '10px sans-serif'
      ctx.textAlign = 'right'
      ctx.fillText(value.toString(), padding.left - 10, y + 4)
    }

    data.forEach((item, index) => {
      const barHeight = (item.count / maxCount) * chartHeight
      const x = padding.left + index * (barWidth + barGap)
      const y = padding.top + chartHeight - barHeight

      const gradient = ctx.createLinearGradient(x, y, x, padding.top + chartHeight)
      gradient.addColorStop(0, barColors[index % barColors.length])
      gradient.addColorStop(1, barColors[index % barColors.length] + '80')

      ctx.fillStyle = gradient
      ctx.fillRect(x, y, barWidth, barHeight)

      ctx.save()
      ctx.translate(x + barWidth / 2, padding.top + chartHeight + 10)
      ctx.rotate(-Math.PI / 3)
      ctx.fillStyle = textColor
      ctx.font = '9px sans-serif'
      ctx.textAlign = 'right'
      ctx.fillText(item.name, 0, 0)
      ctx.restore()
    })

    ctx.fillStyle = textColor
    ctx.font = '11px sans-serif'
    ctx.textAlign = 'center'
    ctx.save()
    ctx.translate(15, padding.top + chartHeight / 2)
    ctx.rotate(-Math.PI / 2)
    ctx.fillText('Occurrences', 0, 0)
    ctx.restore()
  }, [data, maxCount, isDark])

  return (
    <canvas
      ref={canvasRef}
      className={styles.chartCanvas}
    />
  )
}

const Characters: React.FC = () => {
  const selectedRendition = useAppSelector((state) => state.appState.state.selectedRendition)
  const renditionInstance = useAppSelector((state) => state.bookState[selectedRendition]?.instance)
  
  const [nameCounts, setNameCounts] = useState<NameCount[]>([])
  const [isLoading, setIsLoading] = useState(false)
  const [progress, setProgress] = useState(0)
  const [totalChapters, setTotalChapters] = useState(0)

  const analyzeNames = useCallback(async () => {
    if (!renditionInstance?.book?.spine?.spineItems) return
    
    setIsLoading(true)
    setProgress(0)
    
    const spineItems = renditionInstance.book.spine.spineItems
    setTotalChapters(spineItems.length)
    
    const allNameCounts = new Map<string, number>()
    
    for (let i = 0; i < spineItems.length; i++) {
      const item = spineItems[i]
      try {
        await item.load(renditionInstance.book.load.bind(renditionInstance.book))
        
        if (item.document) {
          const text = extractTextFromDocument(item.document)
          const names = extractNames(text)
          
          names.forEach((count, name) => {
            const current = allNameCounts.get(name) || 0
            allNameCounts.set(name, current + count)
          })
        }
        
        item.unload()
      } catch (e) {
        console.error('Error loading chapter:', e)
      }
      
      setProgress(Math.round(((i + 1) / spineItems.length) * 100))
    }
    
    const sortedNames = Array.from(allNameCounts.entries())
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 20)
    
    setNameCounts(sortedNames)
    setIsLoading(false)
  }, [renditionInstance])

  useEffect(() => {
    if (renditionInstance) {
      analyzeNames()
    }
  }, [renditionInstance, analyzeNames])

  const maxCount = nameCounts.length > 0 ? Math.max(...nameCounts.map(n => n.count)) : 1

  return (
    <div className={styles.container}>
      <div className={styles.header}>
        <h3>Character Name Frequency</h3>
        <div className={styles.actions}>
          <button 
            className={styles.refreshBtn}
            onClick={analyzeNames}
            disabled={isLoading}
          >
            {isLoading ? 'Analyzing...' : 'Refresh'}
          </button>
        </div>
      </div>

      {isLoading && (
        <div className={styles.loading}>
          <div className={styles.progressBar}>
            <div 
              className={styles.progressFill}
              style={{ width: `${progress}%` }}
            />
          </div>
          <p>Analyzing chapters: {progress}% ({Math.round((progress / 100) * totalChapters)}/{totalChapters})</p>
        </div>
      )}

      {!isLoading && nameCounts.length === 0 && (
        <div className={styles.empty}>
          <p>No character names found. This feature works best with English books.</p>
        </div>
      )}

      {!isLoading && nameCounts.length > 0 && (
        <div className={styles.chartContainer}>
          <BarChart data={nameCounts} maxCount={maxCount} />
        </div>
      )}

      {!isLoading && nameCounts.length > 0 && (
        <div className={styles.listContainer}>
          <h4>Top {nameCounts.length} Characters</h4>
          <div className={styles.nameList}>
            {nameCounts.map((item, index) => (
              <div key={item.name} className={styles.nameItem}>
                <span className={styles.rank}>{index + 1}</span>
                <span className={styles.name}>{item.name}</span>
                <span className={styles.count}>{item.count}x</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}

export default Characters