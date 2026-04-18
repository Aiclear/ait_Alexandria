import React, { createRef } from 'react'; // we need this to make JSX compile
import styles from './ReaderView.module.scss'
import { Book, Rendition, NavItem } from '@btpf/epubjs'

import {
  Location,
  NavigateFunction,
  Params,
  useLocation,
  useNavigate,
  useParams,
} from "react-router-dom";
import { invoke } from '@tauri-apps/api/tauri';


import { connect, ConnectedProps } from 'react-redux'


import store, {RootState} from '@store/store'
import {RemoveRendition, SetLoadState, SyncedAddRendition} from '@store/slices/bookState'
import registerHandlers from './functions/registerHandlers';
import { Unsubscribe } from '@reduxjs/toolkit';
import { LOADSTATE } from '@store/slices/constants';
import { SyncedAddRenditionPayload } from '@store/slices/EpubJSBackend/epubjsManager';
import { bookStateHydrationStructure } from '@store/slices/EpubJSBackend/epubjsManager.d';
import { ToggleMenu } from '@store/slices/appState';
import {getBookUrlByHash, createBookInstance} from '@shared/scripts/TauriActions'
import { fs } from '@tauri-apps/api';
import { 
  startReadingSessionThunk, 
  endReadingSessionThunk,
  incrementPageTurn,
  setCurrentChapter 
} from '@store/slices/readingStats';
import { ChapterReadingRecord } from '@store/slices/readingStatsTypes';

const COMIC_BOOK_FORMATS = ["cbz", "cbr", "cb7", "cbt"]

const mapState = (state: RootState, ownProps:inheritedProps) => {
  if(Object.keys(state.bookState).includes("0") || Object.keys(state.bookState).includes("1")){
    return {
      LoadState: state.bookState[ownProps.view].loadState,
      UIBackgroundColor: state.appState.themes[state.appState.selectedTheme].ui.primaryBackground,
      ThemeMenuActive: state.bookState[ownProps.view].state.themeMenuActive,
      renderMode:state.bookState[ownProps.view]?.data.theme.renderMode,
      readerMargins: state.appState.readerMargins,
      progress: state.bookState[ownProps.view]?.data?.progress,
      selectedTheme: state.appState.selectedTheme
    }
    
  }else{
    return {LoadState: LOADSTATE.LOADING}
  }

}

const connector = connect(mapState, {ToggleMenu, SetLoadState, RemoveRendition, SyncedAddRendition})

type PropsFromRedux = ConnectedProps<typeof connector>

type inheritedProps = {
  view: number,
  bookHash: string | undefined,
  contributesMountPoint: number
}

type ReaderProps = PropsFromRedux & inheritedProps &  {
  router:{
    location: Location
    navigate: NavigateFunction 
    params: Readonly<Params<string>>
  }
}

// https://stackoverflow.com/questions/59072200/useselector-destructuring-vs-multiple-calls

class Reader extends React.Component<ReaderProps>{
  private renderWindow = createRef<HTMLDivElement>()
  private book!:Book;
  private rendition!: Rendition;
  private UID!:string;
  private IS_COMIC_BOOK = false

  private unsubscribeHandlers!:Unsubscribe;
  
  private readingSessionStarted = false;
  private chaptersRead: ChapterReadingRecord[] = [];
  private currentChapterStartTime = 0;
  private currentChapterIndex = -1;
  private currentChapterId = "";
  private currentChapterHref = "";
  private currentChapterTitle = "";
  private previousLocationIndex = -1;

  constructor(props:ReaderProps){
    super(props)

    // This is used to ensure that in the case multiple renditions are on the page, there will not be conflicts
    this.UID = Math.random().toString()
  }

  private getChapterInfoByIndex = (index: number): { chapter: NavItem | null; title: string; id: string; href: string } => {
    if (!this.book || !this.book.navigation || !this.book.navigation.toc) {
      return { chapter: null, title: `Chapter ${index + 1}`, id: `chapter-${index}`, href: `chapter-${index}` };
    }

    const toc = this.book.navigation.toc;
    
    const findChapterByHref = (items: NavItem[], href: string): NavItem | null => {
      for (const item of items) {
        if (item.href === href) {
          return item;
        }
        if (item.subitems && item.subitems.length > 0) {
          const found = findChapterByHref(item.subitems, href);
          if (found) return found;
        }
      }
      return null;
    };

    const spine = this.book.spine;
    if (spine && spine.items && spine.items[index]) {
      const spineItem = spine.items[index];
      const spineHref = spineItem.href || `spine-${index}`;
      const chapter = findChapterByHref(toc, spineHref);
      if (chapter) {
        return { chapter, title: chapter.label, id: chapter.id || `chapter-${index}`, href: chapter.href || spineHref };
      }
      return { chapter: null, title: `Chapter ${index + 1}`, id: `chapter-${index}`, href: spineHref };
    }

    if (toc[index]) {
      return { chapter: toc[index], title: toc[index].label, id: toc[index].id || `chapter-${index}`, href: toc[index].href || `chapter-${index}` };
    }

    return { chapter: null, title: `Chapter ${index + 1}`, id: `chapter-${index}`, href: `chapter-${index}` };
  };

  private getChapterWordCount = (chapterIndex: number): number => {
    return 1000;
  };

  private startReadingSession = () => {
    if (!this.props.bookHash || this.readingSessionStarted) return;

    const bookTitle = this.book?.packaging?.metadata?.title || "Unknown Book";
    const author = this.book?.packaging?.metadata?.creator || "";

    store.dispatch(startReadingSessionThunk({
      bookHash: this.props.bookHash,
      bookTitle,
      author
    }));

    this.readingSessionStarted = true;
    this.chaptersRead = [];
  };

  private endReadingSession = async () => {
    if (!this.readingSessionStarted || !this.props.bookHash) return;

    if (this.currentChapterIndex >= 0) {
      const endTime = Date.now();
      const duration = endTime - this.currentChapterStartTime;
      
      if (duration > 100) {
        this.chaptersRead.push({
          chapterId: this.currentChapterId,
          chapterHref: this.currentChapterHref,
          chapterTitle: this.currentChapterTitle,
          chapterIndex: this.currentChapterIndex,
          startTime: this.currentChapterStartTime,
          endTime,
          duration,
          wordCount: this.getChapterWordCount(this.currentChapterIndex)
        });
      }
    }

    const activeSession = store.getState().readingStats.activeSession;
    if (activeSession) {
      await store.dispatch(endReadingSessionThunk({
        activeSession,
        chaptersRead: this.chaptersRead,
        totalWordsInBook: 0
      }));
    }

    this.readingSessionStarted = false;
    this.chaptersRead = [];
  };

  private handleChapterChange = (newChapterIndex: number) => {
    if (newChapterIndex === this.currentChapterIndex) return;

    const now = Date.now();

    if (this.currentChapterIndex >= 0) {
      const duration = now - this.currentChapterStartTime;
      
      if (duration > 100) {
        this.chaptersRead.push({
          chapterId: this.currentChapterId,
          chapterHref: this.currentChapterHref,
          chapterTitle: this.currentChapterTitle,
          chapterIndex: this.currentChapterIndex,
          startTime: this.currentChapterStartTime,
          endTime: now,
          duration,
          wordCount: this.getChapterWordCount(this.currentChapterIndex)
        });
      }
    }

    this.currentChapterIndex = newChapterIndex;
    this.currentChapterStartTime = now;

    const chapterInfo = this.getChapterInfoByIndex(newChapterIndex);
    this.currentChapterId = chapterInfo.id;
    this.currentChapterHref = chapterInfo.href;
    this.currentChapterTitle = chapterInfo.title;

    store.dispatch(setCurrentChapter({
      chapterId: chapterInfo.id,
      chapterTitle: chapterInfo.title
    }));
  };

  private handlePageTurn = (newLocationIndex: number) => {
    if (newLocationIndex !== this.previousLocationIndex) {
      store.dispatch(incrementPageTurn());
      this.previousLocationIndex = newLocationIndex;
    }
  };

  async componentDidMount(){
    console.log("DID MOUNT")
    type bookData = string
    let bookValue: bookData = ""

    if(window.__TAURI__ && this.props.bookHash){
      bookValue = await getBookUrlByHash(this.props.bookHash);
      // Needed for special handling where book needs to be regenerated for comics when view style changes
      this.IS_COMIC_BOOK = COMIC_BOOK_FORMATS.includes(bookValue.split(".").slice(-1)[0])
      this.book = (await createBookInstance(bookValue, this.props.bookHash)) as Book
    }

    if(this.book == undefined){
      console.log("Book could not be loaded")
      return
    }

    this.book.ready.then(async ()=>{




      console.log("Book is ready!")

      await this.initializeRendition();

      // This code will handle the edge case where a book is still loading but the user leaves the page, unmounting the component.
      // We use the standard subscribe here since react-redux will not pass the state updates once unmounted.
      let cancel_Load = false
      const unsubscribe = store.subscribe(()=>{
        const load_state = store.getState().bookState[this.props.view].loadState
        if(load_state == LOADSTATE.CANCELED){
          cancel_Load = true
          // unsubscribe immediately
          unsubscribe()
          // unsubscribe from registerHandlers.tsx
          this.unsubscribeHandlers()
          // Remove rendition from state immediately to prevent duplicate removals
          this.props.RemoveRendition(this.props.view)
        }
      })
      let myLocations = null

      const config_path = await invoke("get_config_path_js")
      const locations_path = config_path + "/books/" + this.props.bookHash + "/" + "locations_cache.json"
      if (true && await fs.exists(locations_path)){
        myLocations = JSON.parse(await fs.readTextFile(locations_path))
        this.book.locations.load(myLocations)
      }else{
        myLocations = await (this.book as Book).locations.generate(1024)
        fs.writeTextFile(locations_path, JSON.stringify(myLocations))
      }

      unsubscribe()

      // This will destroy the rendition only once the generations have been generated.
      // This prevents the application from crashing
      if(cancel_Load){
        this.rendition.destroy();
        return
      }
      

      // This is also found in the epubjsManager
      // If loading the data has finished, when we reach this state, the book parsing is complete
      // So set the overall state to complete
      // This allows us to ensure the app is completely loaded before moving forward.
      switch (store.getState().bookState[this.props.view].loadState) {
      case LOADSTATE.DATA_PARSING_COMPLETE:
        this.props.SetLoadState({view:this.props.view, state:LOADSTATE.COMPLETE})
        break;
      case LOADSTATE.LOADING:
        this.props.SetLoadState({view:this.props.view, state:LOADSTATE.BOOK_PARSING_COMPLETE})
        break;
      }

      this.startReadingSession();
      
      if (this.rendition) {
        this.rendition.on("locationChanged", (location: any) => {
          if (location && location.start) {
            const chapterIndex = location.start.index;
            this.handleChapterChange(chapterIndex);
            this.handlePageTurn(chapterIndex);
          }
        });
      }
      

    })

  }


  render(): React.ReactNode {
    return(
      <>
        {/* This will help prevent flashbang */}
        <div style={{backgroundColor:this.props.UIBackgroundColor, width: `${this.props.readerMargins}%`, marginLeft:"auto", marginRight:"auto"}}
          className={styles.epubContainer} id={"BookArea-" + this.props.contributesMountPoint}
          ref={this.renderWindow}/>
        {/* <DialogPopup resetMouse={()=>this.instanceVariables.mouseUp = false}/> */}
      </>
    )
  }


  async componentWillUnmount(){
    console.log("UNMOUNTING")
    
    if (this.readingSessionStarted) {
      console.log("Saving reading session before unmount...");
      await this.endReadingSession();
    }
    
    // This handles the edgecase where the locations are loading, but the user exits the page.
    if(this.props.LoadState != LOADSTATE.COMPLETE){
      this.props.SetLoadState({view: this.props.view, state:LOADSTATE.CANCELED})
      return
    }
    this.unsubscribeHandlers();

    this.props.RemoveRendition(this.props.view)
    this.rendition.destroy();
  }


  async componentDidUpdate(prevProps: any, prevState: any) {
    // Do nothing if the bookstate is not complete
    if(this.props.LoadState != LOADSTATE.COMPLETE) return


    if(this.props.LoadState != prevProps.LoadState){
      const loadedCFI = store.getState().bookState[this.props.view].data.cfi
      // Handle case where book is opened for first time
      if(!loadedCFI){
        this.rendition.display()
      }else{
        this.rendition.display(loadedCFI).then(()=>{
          this.rendition.display(loadedCFI)
        })
      }
    }
   
    if(
      (this.props.renderMode != prevProps.renderMode && prevProps.renderMode)
      || (this.props.view != prevProps.view)
    ){
      // Get the renderMode before removing the rendition
      const newRenderMode = this.props.renderMode
      this.rendition.destroy();
      this.unsubscribeHandlers()

      // In the case of the dual reader mode, this will work as the two renditions will cross remove eachother
      this.props.RemoveRendition(this.props.view)

      
      this.initializeRendition(newRenderMode, LOADSTATE.BOOK_PARSING_COMPLETE);
    }

    if(this.props.readerMargins != prevProps.readerMargins){
      // This will be undefined on the first load.
      // Undefined -> Initial default value -> Value from data
      if(prevProps.readerMargins && this.rendition && this.rendition.currentLocation){
        console.log("2 reset", this.props.readerMargins)
        let currentLocation = 0;

        // // Logic if using [epubjs-myh](MrMYHuang/epub.js)
        // if(this.props.readerMargins < prevProps.readerMargins){
        //   // @ts-expect-error currentLocation has missing typescript definitions
        //   currentLocation = this.rendition.currentLocation().start.cfi
        // }else{
        //   // @ts-expect-error currentLocation has missing typescript definitions
        //   currentLocation = this.rendition.currentLocation().end.cfi
        // }

        // If using [epubjs-myh](MrMYHuang/epub.js), use this instead of clear
        // This will update the injected iframe styles to reflect the new properties of the stage helper
        // This will adjust the formatting of all text, but will not update
        // the side scrolling css trick that is used by epubjs
        // // @ts-expect-error updateLayout has no typescript definition
        // this.rendition.manager.updateLayout();



        /* Begin Logic if using epub-js */

        const result = this.rendition.currentLocation()
        if(!result){
          console.log("Caught set margins crash on initial load")
          return
        }
        if(Object.keys(result).length == 0){
          return
        }
        // @ts-expect-error Missing Definition
        currentLocation = this.rendition.currentLocation().end.cfi



        // Not needed if using [epubjs-myh](MrMYHuang/epub.js)
        // Removing this clear eliminates the flicker. So using this fork may be better.
        this.rendition.clear()

        /* End base epub-js logic */
        
        
        // This will 'scroll' to the correct location
        this.rendition.display(currentLocation)
        //   newState.bookState["0"].instance.clear()
        // 
      }
      console.log("3")
    }
  }


  async initializeRendition(forceRenderMode = undefined, forceLoadState:(LOADSTATE|undefined) = undefined){


    type layoutTypes = keyof typeof layouts
    
    const {params} = this.props.router

    const layouts = {
      'auto': { width: '100%', flow: 'paginated', maxSpreadColumns: 2 },
        
      'single': { width: '100%', flow: 'paginated', spread: 'none' },
        
      'scrolled': { width: '100%', flow: 'scrolled-doc' },
        
      'continuous': { width: '100%', flow: 'scrolled', manager: 'continuous' },  
    }




    let mySettings:any = {
      width: "100%", 
      height: "100%",
      spread: "always",
      allowScriptedContent: true}


    /* Begin Book Load Pattern - Can be extracted into function in future */
    // Param: useRenderMode props (from settings) -> settings (If defined) -> default
    let payload!:SyncedAddRenditionPayload;
    let result!: bookStateHydrationStructure;

    let firstLoad = false;
    if(window.__TAURI__){
      try {
        result = await invoke("load_book_data", {checksum: this.props.bookHash})
      } catch (error) {
        if(error == "First Read"){
          console.log("First Read, Populating with default data")
  
          // return
        }
        firstLoad = true
        console.log("Error Caught in invoke Load_book_data:", error)
        // return 
      }
    }







      

    const renderMode:layoutTypes = forceRenderMode || (result?.data?.theme?.renderMode as layoutTypes) || "single";

    if(this.IS_COMIC_BOOK){
      this.book.destroy()
      const bookValue = await getBookUrlByHash((this.props.bookHash as string));
      const layouts = {
        'auto': 'automatic',
        'single': "single-column",
        'scrolled': "scrolled",
        'continuous': 'continuous',  
      }

      this.book = (await createBookInstance(bookValue, (this.props.bookHash as string), layouts[renderMode as keyof typeof layouts])) as Book
    }
    
    mySettings = {...mySettings, 
      ...layouts[renderMode]
    }


    const mountPoint = "BookArea-" + this.props.view
    this.rendition = this.book.renderTo(mountPoint || "", mySettings);

    // eslint-disable-next-line prefer-const
    payload = {
      instance: this.rendition,
      UID:this.props.view,
      hash: this.props.bookHash || "hashPlaceholder",
      saveData: result || {},
      initialLoadState: forceLoadState,
      firstLoad: firstLoad
    }


    this.unsubscribeHandlers = registerHandlers(this.rendition, this.props.view)


      
    // const displayed = this.rendition.display();


    await this.props.SyncedAddRendition(payload)

  }

}

// https://stackoverflow.com/questions/66277647/how-to-use-redux-toolkit-createslice-with-react-class-components




function withRouter(Component: React.ComponentClass<ReaderProps>) {
  function ComponentWithRouterProp(props: any) {
    const location: Location = useLocation();
    const navigate: NavigateFunction = useNavigate();
    const params: Readonly<Params<string>> = useParams();
    return (
      <Component
        {...props}
        router={{ location, navigate, params }}
      />


    );
  }

  return ComponentWithRouterProp;
}

export default connector( withRouter(Reader))

