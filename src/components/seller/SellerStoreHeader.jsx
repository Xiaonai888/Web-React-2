import {useEffect,useRef,useState} from 'react'
import AuthLanguageMenu from '../shared/AuthLanguageMenu'
import {registerTranslationNamespace} from '../../i18n/registerTranslations'
import {useDisplayTranslation} from '../../utils/displayLanguage'

const keys=['menu','search','more','close','switchProfile','books','all','pdf','share','copy','explore','install','copied','shareError','loading','failed','retry','empty','loadMore','manageBooks','categories','finance','settings','storyLanguage','allLanguages','episodes','report']
const words={
 en:['Store menu','Search books','More options','Close','Switch Profile','Books','All','PDF','Share Store','Copy Link','Explore Shadow','Install Shadow','Link copied','Unable to share. Copy the link instead.','Loading…','Unable to load store','Retry','No books found','Load more','Manage Books','Categories','Finance','Settings','Story language','All languages','Episodes','Report Store'],
 km:['Menu ហាង','ស្វែងរករឿង','ជម្រើសបន្ថែម','បិទ','ប្តូរ Profile','រឿង','ទាំងអស់','PDF','ចែករំលែកហាង','ចម្លង Link','ស្វែងយល់ពី Shadow','ដំឡើង Shadow','បានចម្លង Link','មិនអាចចែករំលែកបាន។ សូមចម្លង Link។','កំពុងផ្ទុក…','មិនអាចផ្ទុកហាងបាន','ព្យាយាមម្តងទៀត','រកមិនឃើញរឿង','មើលបន្ថែម','គ្រប់គ្រងរឿង','ប្រភេទ','ហិរញ្ញវត្ថុ','ការកំណត់','ភាសារឿង','គ្រប់ភាសា','ភាគ','រាយការណ៍ហាង'],
 zh:['商店菜单','搜索书籍','更多选项','关闭','切换个人资料','书籍','全部','PDF','分享商店','复制链接','探索 Shadow','安装 Shadow','链接已复制','无法分享，请复制链接。','加载中…','无法加载商店','重试','没有找到书籍','加载更多','管理书籍','分类','财务','设置','作品语言','全部语言','章节','举报商店'],
 ja:['ストアメニュー','作品を検索','その他の操作','閉じる','プロフィール切替','作品','すべて','PDF','ストアを共有','リンクをコピー','Shadow を探索','Shadow をインストール','リンクをコピーしました','共有できません。リンクをコピーしてください。','読み込み中…','ストアを読み込めません','再試行','作品がありません','もっと見る','作品管理','カテゴリー','収益','設定','作品の言語','すべての言語','話','ストアを報告'],
 ko:['스토어 메뉴','작품 검색','더보기','닫기','프로필 전환','작품','전체','PDF','스토어 공유','링크 복사','Shadow 둘러보기','Shadow 설치','링크 복사 완료','공유할 수 없습니다. 링크를 복사하세요.','불러오는 중…','스토어를 불러올 수 없습니다','다시 시도','작품이 없습니다','더 보기','작품 관리','카테고리','재정','설정','작품 언어','모든 언어','회차','스토어 신고'],
}
registerTranslationNamespace('sellerStore',Object.fromEntries(Object.entries(words).map(([lang,values])=>[lang,Object.fromEntries(keys.map((k,i)=>[k,values[i]]))])))
export function useSellerStoreText(){const {t}=useDisplayTranslation();return key=>t('sellerStore.'+key)}
export const sellerIconClass='app-title flex h-10 w-10 shrink-0 items-center justify-center rounded-full active:bg-[var(--shadow-bg-hover)]'
export function SellerAvatar({store,size='h-14 w-14'}){
 const [failed,setFailed]=useState(false),url=store?.avatarUrl
 useEffect(()=>{setFailed(false)},[url])
 return <span className={`app-soft flex ${size} shrink-0 items-center justify-center overflow-hidden rounded-full ring-1 ring-[var(--shadow-border)]`}>{!failed&&typeof url==='string'&&url.startsWith('https://')?<img src={url} alt="" className="h-full w-full object-cover" onError={()=>setFailed(true)}/>:<span className="app-title text-xl font-bold">{Array.from(store?.name||'S')[0]}</span>}</span>
}
export default function SellerStoreHeader({owner,photo,store,bookCount,keyword,onKeyword,language,onLanguage,onMenu,onSwitchProfile,onExplore,onInstall,onReport,shareUrl,onBack,backLabel}){
 const tr=useSellerStoreText(),[search,setSearch]=useState(Boolean(keyword)),[more,setMore]=useState(false),[notice,setNotice]=useState(''),moreRef=useRef(null),searchRef=useRef(null)
 useEffect(()=>{if(!more)return;const close=e=>{if(!moreRef.current?.contains(e.target))setMore(false)},key=e=>{if(e.key==='Escape')setMore(false)};document.addEventListener('pointerdown',close);document.addEventListener('keydown',key);return()=>{document.removeEventListener('pointerdown',close);document.removeEventListener('keydown',key)}},[more])
 useEffect(()=>{if(search)searchRef.current?.focus()},[search])
 async function copy(){try{await navigator.clipboard.writeText(shareUrl);setNotice('copied');setMore(false)}catch{setNotice('shareError')}}
 async function share(){if(typeof navigator.share!=='function'){await copy();return}try{await navigator.share({title:store?.name,url:shareUrl});setMore(false)}catch(e){if(e?.name!=='AbortError')setNotice('shareError')}}
 const act=fn=>()=>{setMore(false);fn?.()}
 const items=[['fa-share-nodes','share',share],['fa-link','copy',copy],['fa-house','explore',act(onExplore)],...(onInstall?[['fa-download','install',act(onInstall)]]:[]),...(!owner&&onReport?[['fa-flag','report',act(onReport)]]:[])]
 return <>
 <header className="app-nav sticky top-0 z-40 border-b"><div className="mx-auto flex min-h-14 max-w-[960px] items-center gap-2 px-3">
 {typeof onBack==='function'&&<button type="button" aria-label={backLabel||'Back'} onClick={onBack} className={sellerIconClass}><i className="fa-solid fa-chevron-left text-[17px]" aria-hidden="true"/></button>}
 {owner?<button type="button" aria-label={tr('menu')} onClick={onMenu} className={sellerIconClass}><i className="fa-solid fa-bars text-lg" aria-hidden="true"/></button>:<span className="app-title flex h-10 w-10 items-center justify-center"><i className="fa-solid fa-store" aria-hidden="true"/></span>}
 <div className="flex-1"/><AuthLanguageMenu/>
 <button type="button" aria-label={tr('search')} aria-expanded={search} className={sellerIconClass} onClick={()=>setSearch(v=>!v)}><i className="fa-solid fa-magnifying-glass" aria-hidden="true"/></button>
 <div className="relative" ref={moreRef}><button type="button" aria-label={tr('more')} aria-expanded={more} className={sellerIconClass} onClick={()=>{setNotice('');setMore(v=>!v)}}><i className="fa-solid fa-ellipsis-vertical text-xl" aria-hidden="true"/></button>
 {more&&<div className="app-card absolute right-0 top-full z-[165] w-52 rounded-xl border p-1 shadow-lg">{items.map(([icon,label,fn])=><button key={label} type="button" onClick={fn} className="app-title flex w-full items-center gap-3 rounded-lg px-3 py-3 text-left text-sm active:bg-[var(--shadow-bg-hover)]"><i className={`fa-solid ${icon} w-5`} aria-hidden="true"/>{tr(label)}</button>)}</div>}</div>
 </div>{search&&<div className="mx-auto flex max-w-[960px] flex-wrap gap-2 px-4 pb-3"><input ref={searchRef} value={keyword} onChange={e=>onKeyword(Array.from(e.target.value).slice(0,120).join(''))} placeholder={tr('search')} aria-label={tr('search')} className="app-input min-w-0 flex-1 rounded-xl border px-3 py-2 text-sm"/><select className="app-input max-w-[45%] rounded-xl border px-2 text-sm" aria-label={tr('storyLanguage')} value={language} onChange={e=>onLanguage(e.target.value)}>{[['all',tr('allLanguages')],['Khmer','ខ្មែរ'],['English','English'],['Chinese','中文'],['Japanese','日本語'],['Korean','한국어']].map(([id,label])=><option key={id} value={id}>{label}</option>)}</select></div>}
 {notice&&<div role="status" className="app-muted mx-auto max-w-[960px] px-4 pb-2 text-xs">{tr(notice)}</div>}</header>
 {store&&<section className="mx-auto max-w-[960px] px-4 py-4"><div className="flex items-center gap-3">{owner&&photo?photo:<SellerAvatar
 store={store}
 size="h-[92px] w-[92px] sm:h-[112px] sm:w-[112px]"
/>}<div className="min-w-0 flex-1"><h1 className="app-title break-words text-xl font-extrabold">{store.name}</h1><p className="app-muted text-xs">{bookCount??0} {tr('books')}</p></div>{owner&&typeof onSwitchProfile==='function'&&<button type="button" onClick={onSwitchProfile} aria-label={tr('switchProfile')} className={sellerIconClass}><i className="fa-solid fa-chevron-down" aria-hidden="true"/></button>}</div>{store.bio&&<p className="app-title mt-3 whitespace-pre-wrap break-words text-sm">{store.bio}</p>}</section>}
 </>
}
