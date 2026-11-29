import { useNavigate } from 'react-router-dom'
import { ChevronLeft, RefreshCw } from 'lucide-react'
import { useAuthorPageFooterVisibility } from '../AuthorPageFooterShell'
import { useAuthorAutoPost } from './useAuthorAutoPost.js'
import AuthorAutoPostOverview from './AuthorAutoPostOverview.jsx'
import AuthorAutoPostSettings from './AuthorAutoPostSettings.jsx'
import AuthorAutoPostConnections from './AuthorAutoPostConnections.jsx'
import AuthorAutoPostHistory from './AuthorAutoPostHistory.jsx'
import AuthorAutoPostCredit from './AuthorAutoPostCredit.jsx'

const tabs = [['overview', 'Overview'], ['settings', 'Settings'], ['connections', 'Connections'], ['history', 'History'], ['credit', 'Credit']]
export default function AuthorAutoPostPage() {
  useAuthorPageFooterVisibility(false)
  const navigate = useNavigate()
  const vm = useAuthorAutoPost()
  const { overview: data, actions: a } = vm
  return <main className="author-profile-theme mx-auto min-h-dvh w-full max-w-[640px] bg-[var(--shadow-bg-page,var(--shadow-bg-soft))] pb-[max(20px,env(safe-area-inset-bottom))] text-[var(--shadow-text-primary)]">
    <header className="sticky top-0 z-20 border-b border-[var(--shadow-border)] bg-[var(--shadow-bg-card,#fff)] pt-[env(safe-area-inset-top)]">
      <div className="flex items-center justify-between px-3 py-2"><button type="button" aria-label="Back" onClick={() => navigate('/author/profile')} disabled={vm.busy} className="grid h-10 w-10 place-items-center"><ChevronLeft size={24}/></button><h1 className="text-lg font-semibold">Auto Post</h1><button type="button" aria-label="Refresh" disabled={vm.busy || vm.loading} onClick={vm.refresh} className="grid h-10 w-10 place-items-center"><RefreshCw size={19}/></button></div>
      <nav aria-label="Auto Post sections" className="flex overflow-x-auto px-2">{tabs.map(([id, label]) => <button key={id} type="button" disabled={vm.busy} aria-current={vm.tab === id ? 'page' : undefined} onClick={() => vm.navigate(id)} className={`flex-1 whitespace-nowrap border-b-2 px-3 py-3 text-xs font-medium ${vm.tab === id ? 'border-[var(--author-theme-primary,#7c3aed)] text-[var(--author-theme-primary,#7c3aed)]' : 'border-transparent'}`}>{label}</button>)}</nav>
    </header>
    <div className="space-y-3 px-3 pt-3">
      {vm.error && <div role="alert" className="rounded-xl border border-red-500/40 p-3 text-sm"><p>{vm.error}</p><button type="button" onClick={vm.refresh} disabled={vm.loading || vm.busy} className="mt-2 underline">Refresh</button></div>}
      {vm.loading && <p role="status" className="text-sm">Loading Auto Post…</p>}
      {data && <>
        {vm.tab === 'overview' && <AuthorAutoPostOverview snapshot={data.snapshot} membership={data.membership} summary={data.summary} onNavigate={vm.navigate}/>}
        {vm.tab === 'settings' && <AuthorAutoPostSettings key={data.snapshot.settings.updated_at || 'initial'} settings={data.snapshot.settings} stories={vm.stories?.items || []} storyPage={vm.storyPage} storyTotal={vm.stories?.total || 0} onStoryPage={vm.setStoryPage} onSave={a.save} busy={vm.busy}/>}
        {vm.tab === 'connections' && <AuthorAutoPostConnections membership={data.membership} selection={vm.selection} onConnect={a.connect} onSelect={a.select} onCancelSelection={vm.cancelSelection} onAction={a.action} onPrimary={a.primary} onPremium={() => vm.navigate('credit')} busy={vm.busy} supportedPlatforms={Array.isArray(data.snapshot.system.enabled_platforms)?data.snapshot.system.enabled_platforms.filter(p=>['facebook','instagram','telegram','threads','tiktok'].includes(p)):[]}/>}
        {vm.tab === 'history' && <AuthorAutoPostHistory data={vm.history} filter={vm.filter} onFilter={vm.setFilter} onPage={vm.setHistoryPage} busy={vm.tabLoading || vm.busy} consentActions={a}/>}
        <div hidden={vm.tab !== 'credit'}><AuthorAutoPostCredit membership={data.membership} snapshot={data.snapshot} history={vm.creditHistory} historyKind={vm.creditKind} onHistoryKind={vm.setCreditKind} onHistoryPage={vm.setCreditPage} onPurchase={a.purchase} busy={vm.busy}/></div>
        {vm.tabError && <div role="alert" className="text-sm text-red-500">{vm.tabError} <button className="underline" type="button" onClick={vm.retryTab}>Retry</button></div>}
        {vm.tabLoading && vm.tab !== 'history' && ['settings','credit'].includes(vm.tab) && <p role="status" className="text-xs">Loading records…</p>}
      </>}
    </div>
  </main>
}
