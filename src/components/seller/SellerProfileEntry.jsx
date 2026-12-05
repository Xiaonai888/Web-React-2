import {registerTranslationNamespace} from '../../i18n/registerTranslations'
import {useDisplayTranslation} from '../../utils/displayLanguage'
import {useSellerStore} from '../../providers/SellerStoreProvider.jsx'
import {SELLER_CREATE_PATH,sellerStorePath} from '../../utils/sellerNavigation.js'
registerTranslationNamespace('sellerProfileEntry',{
 en:{create:'Create Store',store:'Store'},km:{create:'បង្កើតហាង',store:'ហាង'},zh:{create:'创建商店',store:'商店'},ja:{create:'ストアを作成',store:'ストア'},ko:{create:'스토어 만들기',store:'스토어'},
})
// Insert once inside existing Settings or shared ProfileSwitcherSheet. The
// parent handles drawer close and navigation. No duplicate profile switcher.
export default function SellerProfileEntry({mode='switcher',activeProfile='reader',onNavigate}){
 const context=useSellerStore(),{t}=useDisplayTranslation()
 if(context?.status!=='ready'||typeof onNavigate!=='function')return null
 const s=context.store
 if(mode==='settings'&&s)return null
 if(s&&s.status!=='active')return null
 let path=SELLER_CREATE_PATH;try{if(s)path=sellerStorePath(s.slug)}catch{return null}
 const selected=!!s&&activeProfile==='seller'
 return <button type="button" aria-current={selected?'page':undefined} onClick={()=>onNavigate(path)} className="flex w-full items-center gap-3 px-4 py-4 text-left app-title active:scale-[0.99]">
  <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full app-soft"><i className={s?'fa-solid fa-store':'fa-solid fa-plus'} aria-hidden="true"/></span>
  <span className="min-w-0 flex-1 truncate text-[16px] font-extrabold">{s?s.name||t('sellerProfileEntry.store'):t('sellerProfileEntry.create')}</span>
  <i className={selected?'fa-solid fa-check-circle':'fa-solid fa-chevron-right'} aria-hidden="true"/>
 </button>
}
