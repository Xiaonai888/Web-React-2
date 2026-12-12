import {useEffect,useRef,useState} from 'react'
import {useNavigate} from 'react-router-dom'
import {PageShell,PageHeader,SurfaceCard,PageLoadingState,PageErrorState} from '../../components/common/PagePrimitives'
import {registerTranslationNamespace} from '../../i18n/registerTranslations'
import {useDisplayTranslation} from '../../utils/displayLanguage'
import {useSellerStore} from '../../providers/SellerStoreProvider.jsx'
import {sellerSlug} from '../../services/sellerApi.js'
import {sellerStorePath} from '../../utils/sellerNavigation.js'
registerTranslationNamespace('sellerCreate',{
 en:{title:'Create Store',name:'Store Name',slug:'Store Username',hint:'3–40 English letters, numbers, underscores or hyphens. Your store link uses this username.',bio:'Bio (optional)',create:'Create Store',saving:'Creating…',back:'Go back',error:'Could not create store.',invalid:'Check the store name, username and bio.',unavailable:'Store creation is not available.',existing:'You already have a store.',open:'Open Store',loading:'Loading…',retry:'Retry',photo:'You can add a profile image later.'},
 km:{title:'បង្កើតហាង',name:'ឈ្មោះហាង',slug:'ឈ្មោះអ្នកប្រើហាង',hint:'អក្សរអង់គ្លេស លេខ សញ្ញា _ ឬ - ចំនួន 3–40 តួ។ Link ហាងប្រើឈ្មោះនេះ។',bio:'ការពិពណ៌នា (ស្រេចចិត្ត)',create:'បង្កើតហាង',saving:'កំពុងបង្កើត…',back:'ត្រឡប់ក្រោយ',error:'មិនអាចបង្កើតហាងបាន។',invalid:'សូមពិនិត្យឈ្មោះហាង ឈ្មោះអ្នកប្រើ និងការពិពណ៌នា។',unavailable:'មិនទាន់អាចបង្កើតហាងបាន។',existing:'អ្នកមានហាងរួចហើយ។',open:'បើកហាង',loading:'កំពុងផ្ទុក…',retry:'ព្យាយាមម្ដងទៀត',photo:'អ្នកអាចបន្ថែមរូបប្រវត្តិរូបពេលក្រោយ។'},
 zh:{title:'创建商店',name:'商店名称',slug:'商店用户名',hint:'3–40 个英文字母、数字、下划线或连字符。用户名用于商店链接。',bio:'简介（可选）',create:'创建商店',saving:'正在创建…',back:'返回',error:'无法创建商店。',invalid:'请检查名称、用户名和简介。',unavailable:'暂时无法创建商店。',existing:'您已有商店。',open:'打开商店',loading:'加载中…',retry:'重试',photo:'您可以稍后添加头像。'},
 ja:{title:'ストアを作成',name:'ストア名',slug:'ユーザー名',hint:'英数字、下線またはハイフンを3〜40文字。ストアリンクに使われます。',bio:'紹介（任意）',create:'ストアを作成',saving:'作成中…',back:'戻る',error:'ストアを作成できません。',invalid:'名前、ユーザー名、紹介を確認してください。',unavailable:'現在ストアを作成できません。',existing:'すでにストアがあります。',open:'ストアを開く',loading:'読み込み中…',retry:'再試行',photo:'プロフィール画像は後で追加できます。'},
 ko:{title:'스토어 만들기',name:'스토어 이름',slug:'사용자 이름',hint:'영문, 숫자, 밑줄, 하이픈 3~40자. 스토어 링크에 사용됩니다.',bio:'소개 (선택)',create:'스토어 만들기',saving:'만드는 중…',back:'뒤로',error:'스토어를 만들 수 없습니다.',invalid:'이름, 사용자 이름, 소개를 확인하세요.',unavailable:'지금은 스토어를 만들 수 없습니다.',existing:'이미 스토어가 있습니다.',open:'스토어 열기',loading:'불러오는 중…',retry:'다시 시도',photo:'프로필 이미지는 나중에 추가할 수 있습니다.'},
})
const inputClass='app-input w-full rounded-xl border px-3 py-3 text-sm'
export default function CreateSellerStorePage(){
 const {t}=useDisplayTranslation(),navigate=useNavigate(),ctx=useSellerStore(),lock=useRef(null)
 const [name,setName]=useState(''),[slug,setSlug]=useState(''),[bio,setBio]=useState(''),[busy,setBusy]=useState(false),[error,setError]=useState('')
 const [diagnostic, setDiagnostic] =
  useState(null)

const tr=k=>t('sellerCreate.'+k)

useEffect(() => {
  setDiagnostic(null)
}, [ctx?.accountId])
 useEffect(()=>{setName('');setSlug('');setBio('');setBusy(false);setError('');return ()=>{lock.current?.abort();lock.current=null}},[ctx?.accountId])
 async function submit(e){e.preventDefault();if(lock.current||ctx?.status!=='ready'||ctx.store||!ctx.api)return
  setDiagnostic(null)

let username

try {
  username = sellerSlug(slug)

  if (
    !name.trim() ||
    Array.from(name.trim()).length > 50 ||
    Array.from(bio).length > 250
  ) {
    throw new Error()
  }
} catch {
  setError('invalid')
  return
}
  const controller=new AbortController();lock.current=controller;setBusy(true);setError('')
  try {
  console.info(
    '[Create Store] Web validation: PASS'
  )

  console.info(
    '[Create Store] Request started'
  )

  const result = await ctx.api.createStore(
    {
      name: name.trim(),
      slug: username,
      bio,
      avatarUrl: null,
    },
    controller.signal
  )

  if (controller.signal.aborted) return

  console.info(
    '[Create Store] Create API: PASS'
  )

  const path = sellerStorePath(result.slug)

  const refreshed = await ctx.refresh()

  if (controller.signal.aborted) return

  console.info(
    '[Create Store] Profile refresh:',
    refreshed?.store?.id === result.id
      ? 'PASS'
      : 'FAIL'
  )

  console.info(
    '[Create Store] Navigation requested'
  )

  navigate(path, { replace: true })
}
  catch (err) {
  if (controller.signal.aborted) return

  const code =
    typeof err?.code === 'string' &&
    /^SELLER_[A-Z0-9_]+$/.test(err.code)
      ? err.code
      : 'error'

 setError(code)

setDiagnostic(
  err?.diagnostic || {
    version: 'client-diagnostic',
    stage: 'client_or_network',
    code,
    stages: [],
  }
)

  console.warn('[Create Store]', {
    code,
    websiteOrigin: window.location.origin,
  })

  if (
    [
      'SELLER_DUPLICATE',
      'SELLER_STORE_ALREADY_EXISTS'
    ].includes(code)
  ) {
    void ctx.refresh()
  }
}
  finally{if(lock.current===controller){lock.current=null;setBusy(false)}}
 }
 return <PageShell><PageHeader title={tr('title')} onBack={()=>navigate(-1)} backLabel={tr('back')}/><main className="mx-auto max-w-[520px] px-4 py-5">
 {ctx?.status==='loading'?<PageLoadingState label={tr('loading')}/>:ctx?.status==='error'?<PageErrorState title={tr('error')} actionLabel={tr('retry')} onAction={ctx.refresh}/>:ctx?.status!=='ready'?<PageErrorState title={tr('unavailable')}/>:ctx.store?<SurfaceCard className="p-4"><p>{tr('existing')}</p>{ctx.store.status==='active'&&<button className="mt-4 app-title font-bold" onClick={()=>navigate(sellerStorePath(ctx.store.slug),{replace:true})}>{tr('open')}</button>}</SurfaceCard>:<SurfaceCard className="p-4"><form onSubmit={submit} className="grid gap-4">
 <label className="grid gap-2"><span className="app-title font-bold">{tr('name')}</span><input className={inputClass} value={name} onChange={e=>setName(e.target.value)} required maxLength={100} disabled={busy}/></label>
 <label className="grid gap-2"><span className="app-title font-bold">{tr('slug')}</span><input className={inputClass} value={slug} onChange={e=>setSlug(e.target.value.toLowerCase())} required maxLength={40} autoCapitalize="none" autoCorrect="off" spellCheck={false} disabled={busy}/><span className="app-muted text-xs">{tr('hint')}</span></label>
 <label className="grid gap-2"><span className="app-title font-bold">{tr('bio')}</span><textarea className={inputClass} rows={4} value={bio} onChange={e=>setBio(e.target.value)} maxLength={500} disabled={busy}/></label>
 <p className="app-muted text-xs">{tr('photo')}</p>
 {error && (
  <div
    role="alert"
    className="app-danger text-sm"
  >
    <p>
      {error.startsWith('SELLER_')
        ? tr('error')
        : tr(error)}
    </p>

    {error.startsWith('SELLER_') && (
      <p className="mt-1 break-all text-[11px]">
        Error: {error}
      </p>
    )}
  </div>
)}

  {diagnostic && (
  <section className="rounded-xl border p-3 text-xs">

    <p className="app-title mb-3 font-normal">
      Create Store Diagnostic
    </p>

    <div className="app-muted space-y-1 break-all">
      <p>Version: {diagnostic.version}</p>
      <p>Stage: {diagnostic.stage}</p>
      <p>HTTP: {diagnostic.httpStatus ?? '—'}</p>
      <p>Error: {diagnostic.code ?? '—'}</p>

      {diagnostic.originState && (
        <p>
          Origin state: {diagnostic.originState}
        </p>
      )}

      {diagnostic.originState && (
        <p>
          Received Origin: {
            diagnostic.receivedOrigin ?? 'null'
          }
        </p>
      )}

      {typeof diagnostic.durationMs === 'number' && (
        <p>Time: {diagnostic.durationMs} ms</p>
      )}
    </div>

    <div className="mt-3 space-y-2">
      {Array.isArray(diagnostic.stages) &&
        diagnostic.stages.map(item => (
          <div
            key={item.stage}
            className="flex items-center justify-between gap-2 border-t pt-2"
          >
            <span className="app-title">
              {item.stage.replaceAll('_', ' ')}
            </span>

            <span className={
              item.status === 'PASS'
                ? 'text-green-600'
                : item.status === 'FAIL'
                  ? 'text-red-500'
                  : 'text-gray-400'
            }>
              {item.status}
            </span>
          </div>
        ))}
    </div>

  </section>
)}
  
 <button type="submit" disabled={busy} className="rounded-xl bg-[var(--shadow-text-primary)] px-4 py-3 font-bold text-[var(--shadow-bg-surface)] disabled:opacity-50">{tr(busy?'saving':'create')}</button>
 </form></SurfaceCard>}
 </main></PageShell>
}
