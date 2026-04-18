import styles from './Chapters.module.scss'
import React, { useState, useEffect } from 'react'
import { NavItem, Rendition } from '@btpf/epubjs';
import produce from 'immer';
import ChevronRight from '@resources/feathericons/chevron-right.svg'
import ChevronDown from '@resources/feathericons/chevron-down.svg'

import { useAppDispatch } from '@store/hooks'
import { SelectSidebarMenu } from '@store/slices/appState';
import { getChapterDifficulty } from '@shared/scripts/ReadingStatsManager';

type SidebarTypes = {
    renditionInstance: Rendition,
    bookHash?: string
  };
type ExpandingTree = { [member: string]: any|null }

type ChapterDifficulty = 'easy' | 'medium' | 'hard' | null;

const getDifficultyColor = (difficulty: ChapterDifficulty): string => {
  switch (difficulty) {
    case 'hard':
      return '#ef4444';
    case 'medium':
      return '#f59e0b';
    case 'easy':
      return '#22c55e';
    default:
      return 'transparent';
  }
};

const Sidebar = (props:SidebarTypes)=>{
  const dispatch = useAppDispatch()
  
  const [expandableTree, setExpandableTree] = useState<ExpandingTree>({});
  const [chapterDifficulties, setChapterDifficulties] = useState<{ [chapterHref: string]: ChapterDifficulty }>({});
  
  useEffect(() => {
    const loadDifficulties = async () => {
      if (!props.bookHash || !props.renditionInstance?.book?.navigation?.toc) return;
      
      const toc = props.renditionInstance.book.navigation.toc;
      const newDifficulties: { [chapterHref: string]: ChapterDifficulty } = {};
      
      const loadChapterDifficulty = async (items: NavItem[]) => {
        for (const item of items) {
          if (item.href) {
            const difficulty = await getChapterDifficulty(props.bookHash!, item.href);
            newDifficulties[item.href] = difficulty;
          }
          if (item.subitems && item.subitems.length > 0) {
            await loadChapterDifficulty(item.subitems);
          }
        }
      };
      
      await loadChapterDifficulty(toc);
      setChapterDifficulties(newDifficulties);
    };
    
    loadDifficulties();
  }, [props.bookHash, props.renditionInstance]);
  
  const toggleLevel = (level:any)=>{
    const nextState = produce(expandableTree, (draftState:ExpandingTree) => {
      let currentState = draftState

      let index = 0
      for(const chapter of level){
        if (currentState[chapter]){
          if(index + 1 == level.length){
            delete currentState[chapter]
            break
          }
          currentState = currentState[chapter]
        }else{
          currentState[chapter] = {}
          break
        }
        index += 1
      }
    })
    setExpandableTree(nextState)
  }
  
  const recursiveMap = (chapterList:NavItem[], level:Array<string>, currentTree:ExpandingTree=expandableTree) =>{
    return chapterList.map((item)=>{
      const difficulty = item.href ? chapterDifficulties[item.href] : null;
      const difficultyColor = getDifficultyColor(difficulty);
      const itemKey = item.href || item.id || item.label;
      
      return (
        <div className={styles.TocMapContainer} style={{paddingLeft: 20 * level.length}} key={`${item.href} + ${item.id}`}
          onClick={(e)=>{
            e.stopPropagation()
            e.preventDefault()
            props.renditionInstance?.display(item.href)
            dispatch(SelectSidebarMenu(false))
          }}
        >
          <div className={styles.rootChapterFlexContainer}>
            {difficulty !== null && (
              <div 
                className={styles.difficultyBar} 
                style={{ backgroundColor: difficultyColor }}
                title={`难易度: ${difficulty === 'hard' ? '难' : difficulty === 'medium' ? '中等' : '易'}`}
              />
            )}
            {difficulty === null && (
              <div 
                className={styles.difficultyBar} 
                style={{ backgroundColor: 'transparent', width: '4px', flexShrink: 0 }}
              />
            )}
            <div className={styles.tocChapterTitle}>{item.label}</div>

            <div className={styles.tocExpander} onClick={(e)=>{
              e.stopPropagation();
              e.preventDefault()
              if(item.subitems){
                toggleLevel([...level, itemKey])
              }
            }}> 
              {item?.subitems?.length ?currentTree[itemKey]?<ChevronDown/>:<ChevronRight/>:""}
            </div>



          </div>
          <div>{item.subitems && currentTree[itemKey]? recursiveMap(item.subitems, [...level, itemKey], currentTree[itemKey]):""}</div>
        </div>
      )
    })
  }

  return (
    <div>
      {recursiveMap(props.renditionInstance?.book.navigation.toc, [])}
    </div>
  )
}

export default Sidebar
