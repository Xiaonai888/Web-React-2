import {useState} from 'react'
import {useSellerStoreText} from './SellerStoreHeader.jsx'
function Cover({url}){
 const [failed,setFailed]=useState(false)
 return <div className="app-soft flex aspect-[3/4] w-full items-center justify-center overflow-hidden rounded-xl">{!failed&&typeof url==='string'&&url.startsWith('https://')?<img src={url} alt="" loading="lazy" decoding="async" className="h-full w-full object-cover" onError={()=>setFailed(true)}/>:<i className="fa-solid fa-book-open app-muted text-3xl" aria-hidden="true"/>}</div>
}
export default function SellerBookGrid({items,onOpen}){
 const tr=useSellerStoreText()
 return <div className="grid grid-cols-2 gap-x-3 gap-y-5">{items.map(book=><button type="button" key={book.storyId} onClick={()=>onOpen(book)} className="min-w-0 text-left active:opacity-80"><Cover key={book.coverUrl||'empty'} url={book.coverUrl}/><div className="app-title mt-2 line-clamp-2 break-words text-sm font-bold">{book.title}</div><div className="app-muted mt-1 truncate text-xs">{book.authorName}</div><div className="app-muted mt-1 flex flex-wrap gap-x-1 text-xs"><span>{book.storyType}</span>{Number.isFinite(Number(book.totalEpisodes))&&<span>· {book.totalEpisodes} {tr('episodes')}</span>}</div>{book.pdf&&<div className="app-title mt-1 text-xs font-semibold">PDF · ${book.pdf.priceUsd}</div>}</button>)}</div>
}
