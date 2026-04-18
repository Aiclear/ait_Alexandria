import React, { useEffect, useRef, useState } from 'react'; // we need this to make JSX compile
import { Link, useNavigate } from "react-router-dom";

import styles from './Home.module.scss'
import Test from '@resources/feathericons/more-vertical.svg'
import Search from '@resources/feathericons/search.svg'
import Filter from '@resources/feathericons/filter.svg'
import Settings from '@resources/feathericons/settings.svg'

import Logo from '@resources/logo.svg'

import RightArrow from "@resources/feathericons/arrow-right.svg"
import Boomark from '@resources/figma/Bookmark.svg'
import Trash from '@resources/feathericons/trash-2.svg'
import CheckCircle from '@resources/feathericons/check-circle.svg'

import { listen } from '@tauri-apps/api/event'
import { open } from '@tauri-apps/api/dialog';




import { convertFileSrc, invoke } from '@tauri-apps/api/tauri'
import { useAppDispatch, useAppSelector } from '@store/hooks'

import SortIcon from '@resources/iconmonstr/iconmonstr-sort-25.svg'


import TitleBarButtons  from '@shared/components/TitleBarButtons';
import FakeCover from './FakeCover/FakeCover';
import { SetDualReaderMode, SetSortSettings } from '@store/slices/appState';

import AddFiles from "@resources/feathericons/folder-plus.svg"
import toast from 'react-hot-toast';

import { platform } from '@tauri-apps/api/os';
import { importBook, SUPPORTED_FORMATS, Group, getGroups, createGroup, addBookToGroup, removeBookFromGroup, deleteGroup } from '@shared/scripts/TauriActions'

let IS_LINUX = false
interface BookData {
  author: string;
  title:string,
  progress: number,
  hash: string,
  cover_url: string,
  modified: number,
  group_id?: string | null
}

const Home = () =>{

  return (
    <>
      <Shelf/>
    </>
  )
} 

const Shelf = () =>{

  const dispatch = useAppDispatch();
  const [searchValue, setSearchValue] = useState("")
  // const [filterValue, setFilterValue] = useState("title")
  // const [sortDirection, setSortDirection] = useState("ASC")

  const [bottomBarActive, setBottomBarActive] = useState(false)
  const sortDirection = useAppSelector((state) => state.appState.sortDirection)
  const sortBy = useAppSelector((state) => state.appState.sortBy)

  const [myBooks, setBooks] = useState<BookData[]>([])
  const [groups, setGroups] = useState<Group[]>([])
  const [selectedGroupId, setSelectedGroupId] = useState<string | null>(null)
  const [showGroupCreateModal, setShowGroupCreateModal] = useState(false)
  const [newGroupName, setNewGroupName] = useState("")
  const [newGroupColor, setNewGroupColor] = useState("#3b82f6")

  const [selectedBooks, setSelectedBooks] = useState<Set<string>>(new Set());

  const navigate = useNavigate();

  const importBooks = async (files: any) =>{
    const importPromises = files.map(async (file:string)=>{
      try {
        const response = await importBook(file)
        if(!response){
          return null
        }
        
        if(selectedGroupId) {
          await addBookToGroup(selectedGroupId, response.hash)
        }
        
        return response
      } catch (error:any) {
        toast.error(error)
        return null
      }
    })

    const results = await Promise.all(importPromises)
    const newBooks = results.filter((book): book is BookData => book !== null)
    
    if(newBooks.length > 0) {
      if(selectedGroupId) {
        toast.success(`Added ${newBooks.length} book(s) to group`)
      } else {
        toast.success(`Imported ${newBooks.length} book(s)`)
      }
    }
    
    getGroups().then((data)=>{
      setGroups(data)
    })
    
    invoke("get_books").then((data)=>{
      setBooks((data as BookData[]))
    })
  }

  const fileOpener = async ()=>{
    const files = await open({
      multiple: true,
      filters: [{
        name: `Ebook Formats (${SUPPORTED_FORMATS.join(", ")})`,
        extensions: SUPPORTED_FORMATS
      }]
    });
    if(!files) return
    importBooks(files)
  }

  useEffect(()=>{
    const unmountPointer = {pointer:()=>{return}}
    if(window.__TAURI__){
      listen('tauri://file-drop', event => {
        console.log(event)
        const files:any = event.payload

        importBooks(files)



      }).then((unmount)=>{
        unmountPointer.pointer = unmount
      })
    }

    return ()=> unmountPointer.pointer()

  }, [myBooks])

  useEffect(()=>{
    console.log("Home Page Loaded")
    if(window.__TAURI__){
      platform().then((result)=>{
        if(result == "linux"){
          IS_LINUX = true
        }
        invoke("get_books").then((data)=>{
          setBooks((data as BookData[]))
        })
        getGroups().then((data)=>{
          setGroups(data)
        })
      })


      
    }
    
    

  }, [])

  // https://stackoverflow.com/a/21002544
  const [isDragActive, setDragActive] = useState(false)
  let mouseDownTime = new Date();
  const [mouseWasHeld, setMouseWasHeld] = useState(false)
  const holdClickTimeout = useRef<ReturnType<typeof setTimeout> | null>(null);

  const titleBarHotTimeout = useRef<ReturnType<typeof setTimeout> | null>(null)

  // This is used to handle a bug where double clicking on the titlebar to maximize it will cause
  // a book to be selected/opened
  const [isTitlebarHot, setHotTitlebar] = useState(false)

  return (
    <>
      <div onMouseDown={()=>{
        setHotTitlebar(true)
        if(titleBarHotTimeout.current){
          clearTimeout(titleBarHotTimeout.current)
        }
        titleBarHotTimeout.current = setTimeout(()=>{
          setHotTitlebar(false)
          titleBarHotTimeout.current = null
        }, 1000)

      }} data-tauri-drag-region className={styles.titleBar}>
        
        <div className={styles.titleBarLogo}>
          <Logo viewBox="0 0 24 24" height={25} />
          <div className={styles.titleBarTitle}>Alexandria</div>
        </div>
        <div className={styles.searchbarContainer}>
          <Search
            viewBox="0 0 24 24 "
            height={16}
            width={16}
            style={{
              position:"absolute", 
              marginLeft:"5px",
              opacity: 0.6, 
              marginTop:"8px", 
              color:"var(--text-secondary)",
              strokeWidth:"2px",
              height:"16px"
            }} 
          />
          <input style={{paddingLeft:"26px"}} placeholder={"Search Book Titles"} className={styles.searchbarDesktop}
            onChange={(e)=>setSearchValue(e.target.value)} value={searchValue}/>

        </div>
        <div className={styles.rightContainer}>
          <div style={{display:"flex", height:"100%"}}>
            <Filter className={styles.iconButton} style={{ strokeWidth: 1.5, cursor:"pointer", height:"100%"}}  viewBox="0 0 24 24" onClick={()=>setBottomBarActive(!bottomBarActive)}/>
            <Link className={`${styles.iconButton} ${styles.unstyleLink}`} state={{ backPath: false }} to="/settings">
              <Settings viewBox="0 0 24 24" style={{strokeWidth: 1.5}}/>
            </Link></div>

          <TitleBarButtons/>
        </div>


        

      </div>

      <div style={(selectedBooks.size > 1)?{}:{display:"none"}} className={styles.multiSelectMenuContainer}>
        
        
        {
          selectedBooks.size == 2? 
       
            <div style={{marginLeft:15, cursor:"pointer"}} onClick={()=>{
              const booksArray = Array.from(selectedBooks)
              const navPath = "/reader/" + booksArray[0] + "/" + booksArray[1]
              dispatch(SetDualReaderMode(true))
              navigate(navPath)
            }}>Dual Reader (Experimental)</div>

            :
            <></>}


        <div onClick={()=>setSelectedBooks(new Set([]))} 
          style={{marginLeft:"auto", height:18, width:18, border:"1px solid var(--text-secondary)", borderRadius:2, marginRight:5, cursor:"pointer"}}></div>
        <Trash
          className={styles.multiSelectDelete} style={{color:"red", cursor:"pointer"}}
          onClick={()=>{
            for(const checksum of selectedBooks){
              console.log(checksum)
              invoke("delete_book",{checksum})
            }
            invoke("get_books").then((data)=>{
              setBooks((data as BookData[]))
            })
            
            setSelectedBooks(new Set([]))
          }}
        />
      </div>


      <div onDragEnter={()=>{
        setDragActive(true)
      }} onDragLeave={()=>{
        setDragActive(false)
      }}
      className={`${styles.bookCase} ${isDragActive && styles.bookCaseDragging}`}
      style={(selectedBooks.size > 1)?{marginTop:35}:{}}
      >
        {
          isDragActive && <div style={{height:"100%", width:"100%", pointerEvents:"none"}}> Add book to library...</div> 
        }
        
        {(myBooks.length==0)&&<div onClick={fileOpener} className={styles.getStarted}>
          <div>
            <AddFiles viewBox="0 0 24 24"/><br/><br/><div>Drag & drop your books to get started</div>
          </div>
          
          
          
        </div>}

        {myBooks
          .filter((bookObj)=> bookObj.title.toLowerCase().includes(searchValue.toLowerCase()))
          .filter((bookObj)=> selectedGroupId === null || bookObj.group_id === selectedGroupId)
          .sort((a, b) =>{
            const typedSortBy = sortBy as keyof typeof a
            if(sortDirection =="ASC"){
              return (a[typedSortBy] > b[typedSortBy]) ? 1 : -1
            }else{
              return (a[typedSortBy] < b[typedSortBy]) ? 1 : -1
            }
            
          })
          .map((book)=>{

            const isBookSelected = selectedBooks.has(book.hash)
            return (
              <div key={book.hash} className={styles.boxPlaceholder}
                onMouseDown={()=>{
                  if(isTitlebarHot) return
                  clearTimeout((holdClickTimeout.current as NodeJS.Timeout))
                  mouseDownTime = new Date();
                  const timeMs = mouseDownTime.getTime();
                  holdClickTimeout.current = setTimeout(()=>{
                    if(mouseDownTime.getTime() == timeMs){
                      setMouseWasHeld(true)
                      setSelectedBooks(new Set([...selectedBooks, book.hash]))
                    }
                  }, 500)
                }}
                onMouseUp={()=>{
                  if(isTitlebarHot) return


                  clearTimeout((holdClickTimeout.current as NodeJS.Timeout))
                  
                  

                  if(mouseWasHeld){
                    setMouseWasHeld(false)
                    return
                  }

                  if(selectedBooks.size >= 1){
                    if(isBookSelected){
                      setSelectedBooks(new Set([...selectedBooks].filter((item)=> item != book.hash)))
                    }else{
                      setSelectedBooks(new Set([...selectedBooks, book.hash]))
                    }
                    return
                  }
                  const navPath = "/reader/" + book.hash
                  navigate(navPath)
                  
                }}
              >

                {/* This container is used to handle top bar in CSS in case where book is a short height */}
                <div className={styles.bookImageContainer}>
                  <div className={styles.boxTopBar}>
                    <Boomark/>
                    <div>{Math.round(book.progress*100)}%</div>
                    <Test onMouseDown={(e:React.MouseEvent<HTMLElement>)=>{
                      e.preventDefault()
                      e.stopPropagation()
                    }} onMouseUp={(e: React.MouseEvent<HTMLElement>)=>{
                      clearTimeout((holdClickTimeout.current as NodeJS.Timeout))
                      e.preventDefault()
                      e.stopPropagation()
                      setSelectedBooks(new Set([...selectedBooks, book.hash]))

                        
                    }}/>
                  </div>
                  <div style={(isBookSelected && selectedBooks.size < 2)?{}:{display:"none"}} onClick={(e)=>e.preventDefault()} className={styles.bookOptionsMenu}>

                    <div
                      onMouseDown={(e)=>e.stopPropagation()}
                      onMouseUp={(e)=>{
                        e.preventDefault()
                        e.stopPropagation()
                        
                      }} onClick={()=>{
                        setSelectedBooks(new Set([...selectedBooks].filter((item)=> item != book.hash)))
                      }} className={styles.bookOptionsReturn}><div>Back</div> <div><RightArrow/></div></div>
                    <div onClick={()=> navigate("/info/" + book.hash)} className={styles.bookOptionsInfo}>Info</div>
                    
                    {groups.length > 0 && (
                      <div style={{padding: "10px", backgroundColor: "var(--background-secondary)", borderBottom: "1px solid var(--text-secondary)"}}>
                        <div style={{fontSize: "12px", fontWeight: "bold", marginBottom: "8px", color: "var(--text-primary)"}}>Add to Group:</div>
                        <div style={{display: "flex", flexWrap: "wrap", gap: "5px"}}>
                          {groups.map((group) => (
                            <div 
                              key={group.id}
                              onClick={(e)=>{
                                e.stopPropagation();
                                addBookToGroup(group.id, book.hash).then((success) => {
                                  if(success) {
                                    toast.success(`Added to ${group.name}`);
                                    setSelectedBooks(new Set([]));
                                    getGroups().then((data)=>{
                                      setGroups(data)
                                    });
                                    invoke("get_books").then((data)=>{
                                      setBooks((data as BookData[]))
                                    });
                                  }
                                });
                              }}
                              style={{
                                padding: "5px 10px", 
                                backgroundColor: group.color, 
                                borderRadius: "4px", 
                                cursor: "pointer",
                                color: "white",
                                fontSize: "12px",
                                opacity: book.group_id === group.id ? 0.5 : 1
                              }}
                            >
                              {group.name} {book.group_id === group.id ? "(Current)" : ""}
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                    
                    {book.group_id && (
                      <div 
                        onClick={(e)=>{
                          e.stopPropagation();
                          removeBookFromGroup(book.group_id!, book.hash).then((success) => {
                            if(success) {
                              toast.success("Removed from group");
                              setSelectedBooks(new Set([]));
                              getGroups().then((data)=>{
                                setGroups(data)
                              });
                              invoke("get_books").then((data)=>{
                                setBooks((data as BookData[]))
                              });
                            }
                          });
                        }} 
                        className={styles.bookOptionsInfo}
                        style={{backgroundColor: "rgba(255,193,7,0.2)", borderBottom: "1px solid #ffc107", color: "#856404"}}
                      >
                        Remove from Group
                      </div>
                    )}
                    
                    <div onClick={()=>{
                      invoke("delete_book",{checksum:book.hash})
                                  
                      setSelectedBooks(new Set([...selectedBooks].filter((item)=> item != book.hash)))
                      invoke("get_books").then((data)=>{
                        setBooks((data as BookData[]))
                      })
                    }} className={styles.bookOptionsRemove}>Remove Book</div>
                  </div>
                  <div style={(isBookSelected && selectedBooks.size > 1)?{}:{display:"none"}} onClick={(e)=>e.preventDefault()} className={styles.bookOptionsMenu}>

                    <div className={styles.multiSelectCircleContainer}>
                      <CheckCircle viewBox="0 0 24 24"/>
                    </div>
                  </div>

                  {book.cover_url?
                    <img className={styles.bookImage} style={{backgroundColor:"white"}} src={IS_LINUX? "http://127.0.0.1:16780/" + book.cover_url.split('/').slice(-4).join("/"): convertFileSrc(book.cover_url)}/>
                    :
                    <FakeCover title={book.title} author={book.author}/>
                  }
                    
                </div>
              
                <div className={styles.boxBottomBar} >
                  <div className={styles.bookTitle}>{book.title}</div>

                </div>
              </div>
            )
          })}

        {(myBooks.length>0)&&<div className={styles.placeholderBook} onClick={fileOpener} ><AddFiles viewBox="0 0 24 24"/></div>}
      </div>
      <div style={bottomBarActive?{}:{display:"none"}} className={styles.sortOffOverlay} onClick={()=>{
        setBottomBarActive(false)
      }}/>
      <div style={!bottomBarActive?{transform:"translateY(110%)"}:{}} className={styles.bottomBar}>
        <div className={styles.bottomBarContainer}>
          <div style={{display:"flex", justifyContent: "space-between",fontSize: "14px", marginBottom:0, color:"var(--text-secondary)", fontWeight:'500'}}>
            SORT BY & GROUPS
            <SortIcon className={styles.optionSortButton}
              style={sortDirection=="ASC"?{transform:"scale(1,-1)"}:{}}
              onClick={()=> dispatch(SetSortSettings({sortDirection:(sortDirection=="ASC"?"DESC":"ASC"), sortBy: sortBy}))}/>
          </div>
          
          <div style={{marginTop: "10px", marginBottom: "10px"}}>
            <div style={{fontSize: "12px", color: "var(--text-secondary)", marginBottom: "8px"}}>Groups:</div>
            <div style={{display: "flex", flexWrap: "wrap", gap: "8px", marginBottom: "10px"}}>
              <div 
                onClick={()=> setSelectedGroupId(null)}
                style={{
                  padding: "6px 12px", 
                  backgroundColor: selectedGroupId === null ? "var(--text-primary)" : "var(--background-secondary)", 
                  color: selectedGroupId === null ? "var(--background-primary)" : "var(--text-primary)",
                  borderRadius: "16px", 
                  cursor: "pointer",
                  fontSize: "13px",
                  fontWeight: "500"
                }}
              >
                All Books
              </div>
              {groups.map((group) => (
                <div 
                  key={group.id}
                  onClick={()=> setSelectedGroupId(selectedGroupId === group.id ? null : group.id)}
                  style={{
                    padding: "6px 12px", 
                    backgroundColor: selectedGroupId === group.id ? group.color : "var(--background-secondary)", 
                    color: selectedGroupId === group.id ? "white" : "var(--text-primary)",
                    borderRadius: "16px", 
                    cursor: "pointer",
                    fontSize: "13px",
                    fontWeight: "500",
                    display: "flex",
                    alignItems: "center",
                    gap: "5px"
                  }}
                >
                  {group.name}
                  <span style={{fontSize: "11px", opacity: 0.7}}>({group.book_ids.length})</span>
                </div>
              ))}
              <div 
                onClick={()=> setShowGroupCreateModal(true)}
                style={{
                  padding: "6px 12px", 
                  backgroundColor: "var(--background-secondary)", 
                  color: "var(--text-primary)",
                  borderRadius: "16px", 
                  cursor: "pointer",
                  fontSize: "13px",
                  fontWeight: "500",
                  border: "2px dashed var(--text-secondary)"
                }}
              >
                + Create Group
              </div>
            </div>
            
            {selectedGroupId && (
              <div style={{padding: "10px", backgroundColor: "var(--background-secondary)", borderRadius: "8px", marginBottom: "10px"}}>
                <div style={{display: "flex", justifyContent: "space-between", alignItems: "center"}}>
                  <span style={{fontWeight: "bold"}}>
                    {groups.find(g => g.id === selectedGroupId)?.name}
                  </span>
                  <div style={{display: "flex", gap: "10px"}}>
                    <div 
                      onClick={()=>{
                        const group = groups.find(g => g.id === selectedGroupId);
                        if(group) {
                          setNewGroupName(group.name);
                          setNewGroupColor(group.color);
                        }
                      }}
                      style={{color: "var(--text-secondary)", cursor: "pointer", fontSize: "12px"}}
                    >
                      Edit
                    </div>
                    <div 
                      onClick={()=>{
                        if(confirm("Delete this group? Books in this group will not be deleted.")) {
                          deleteGroup(selectedGroupId).then((success) => {
                            if(success) {
                              toast.success("Group deleted");
                              setSelectedGroupId(null);
                              getGroups().then((data)=>{
                                setGroups(data)
                              });
                            }
                          });
                        }
                      }}
                      style={{color: "red", cursor: "pointer", fontSize: "12px"}}
                    >
                      Delete
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
          
          <div className={styles.optionContainer}>
            {["Title", "Progress", "Recently Opened"].map((item)=>{
              const updateMapping = {
                "Title": "title",
                "Progress": "progress",
                "Recently Opened": "modified"
              }
              const typedItem = item as keyof typeof updateMapping
              return (<div onClick={()=>
              {
                dispatch(SetSortSettings({sortDirection, sortBy: updateMapping[typedItem]}))
              }
              } className={styles.sortOption} style={(updateMapping[typedItem] == sortBy)?{fontWeight:"bold"}:{}} key={item}>{item}</div>)
            })}
          </div>

        </div>



      </div>
      
      {showGroupCreateModal && (
        <div 
          style={{
            position: "absolute",
            top: 0,
            left: 0,
            width: "100%",
            height: "100%",
            backgroundColor: "rgba(0, 0, 0, 0.5)",
            display: "flex",
            justifyContent: "center",
            alignItems: "center",
            zIndex: 1000
          }}
          onClick={()=> setShowGroupCreateModal(false)}
        >
          <div 
            style={{
              backgroundColor: "var(--background-primary)",
              borderRadius: "12px",
              padding: "24px",
              minWidth: "350px",
              maxWidth: "90%",
              color: "var(--text-primary)"
            }}
            onClick={(e)=> e.stopPropagation()}
          >
            <h3 style={{marginBottom: "20px", color: "var(--text-primary)"}}>Create New Group</h3>
            
            <div style={{marginBottom: "16px"}}>
              <label style={{display: "block", marginBottom: "8px", fontSize: "14px", color: "var(--text-secondary)"}}>
                Group Name
              </label>
              <input 
                type="text"
                value={newGroupName}
                onChange={(e)=> setNewGroupName(e.target.value)}
                placeholder="Enter group name"
                style={{
                  width: "100%",
                  padding: "10px 12px",
                  borderRadius: "8px",
                  border: "1px solid var(--background-secondary)",
                  backgroundColor: "var(--background-secondary)",
                  color: "var(--text-primary)",
                  fontSize: "14px",
                  boxSizing: "border-box"
                }}
              />
            </div>
            
            <div style={{marginBottom: "24px"}}>
              <label style={{display: "block", marginBottom: "8px", fontSize: "14px", color: "var(--text-secondary)"}}>
                Color
              </label>
              <div style={{display: "flex", gap: "10px", flexWrap: "wrap"}}>
                {["#3b82f6", "#ef4444", "#10b981", "#f59e0b", "#8b5cf6", "#ec4899", "#06b6d4", "#6b7280"].map((color) => (
                  <div 
                    key={color}
                    onClick={()=> setNewGroupColor(color)}
                    style={{
                      width: "32px",
                      height: "32px",
                      backgroundColor: color,
                      borderRadius: "50%",
                      cursor: "pointer",
                      border: newGroupColor === color ? "3px solid var(--text-primary)" : "3px solid transparent",
                      boxSizing: "border-box"
                    }}
                  />
                ))}
              </div>
            </div>
            
            <div style={{display: "flex", gap: "12px", justifyContent: "flex-end"}}>
              <div 
                onClick={()=> setShowGroupCreateModal(false)}
                style={{
                  padding: "10px 20px",
                  borderRadius: "8px",
                  backgroundColor: "var(--background-secondary)",
                  color: "var(--text-primary)",
                  cursor: "pointer",
                  fontWeight: "500"
                }}
              >
                Cancel
              </div>
              <div 
                onClick={()=>{
                  if(newGroupName.trim()) {
                    createGroup(newGroupName.trim(), newGroupColor).then((group) => {
                      toast.success(`Group "${group.name}" created`);
                      setShowGroupCreateModal(false);
                      setNewGroupName("");
                      setNewGroupColor("#3b82f6");
                      getGroups().then((data)=>{
                        setGroups(data)
                      });
                    });
                  }
                }}
                style={{
                  padding: "10px 20px",
                  borderRadius: "8px",
                  backgroundColor: newGroupColor,
                  color: "white",
                  cursor: "pointer",
                  fontWeight: "500"
                }}
              >
                Create
              </div>
            </div>
          </div>
        </div>
      )}
    </>

  )
}

export default Home

