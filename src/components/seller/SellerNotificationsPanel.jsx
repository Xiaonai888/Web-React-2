import {
  useEffect,
  useRef,
  useState,
} from 'react'

import { useSellerStore } from
  '../../providers/SellerStoreProvider.jsx'

import { registerTranslationNamespace } from
  '../../i18n/registerTranslations'

import { useDisplayTranslation } from
  '../../utils/displayLanguage'

registerTranslationNamespace(
  'sellerNotifications',
  {
    en: {
      title: 'Notifications',
      loading: 'Loading…',
      empty: 'No notifications',
      failed: 'Unable to load notifications.',
      retry: 'Retry',
      read: 'Mark as read',
      previous: 'Previous',
      next: 'Next',
      sale: 'New sale',
      commission: 'You earned a new store commission.',
    },
    km: {
      title: 'ការជូនដំណឹង',
      loading: 'កំពុងផ្ទុក…',
      empty: 'មិនមានការជូនដំណឹង',
      failed: 'មិនអាចផ្ទុកការជូនដំណឹង។',
      retry: 'ព្យាយាមម្តងទៀត',
      read: 'សម្គាល់ថាបានអាន',
      previous: 'មុន',
      next: 'បន្ទាប់',
      sale: 'ការលក់ថ្មី',
      commission: 'អ្នកទទួលបានចំណូលពីហាង។',
    },
    zh: {
      title: '通知',
      loading: '加载中…',
      empty: '暂无通知',
      failed: '无法加载通知。',
      retry: '重试',
      read: '标记为已读',
      previous: '上一页',
      next: '下一页',
      sale: '新销售',
      commission: '您获得了新的商店佣金。',
    },
    ja: {
      title: '通知',
      loading: '読み込み中…',
      empty: '通知はありません',
      failed: '通知を読み込めません。',
      retry: '再試行',
      read: '既読にする',
      previous: '前へ',
      next: '次へ',
      sale: '新しい売上',
      commission: '新しい販売手数料を獲得しました。',
    },
    ko: {
      title: '알림',
      loading: '불러오는 중…',
      empty: '알림 없음',
      failed: '알림을 불러올 수 없습니다.',
      retry: '다시 시도',
      read: '읽음으로 표시',
      previous: '이전',
      next: '다음',
      sale: '새 판매',
      commission: '새 스토어 수익이 발생했습니다.',
    },
  }
)

export default function SellerNotificationsPanel() {
  const context = useSellerStore()

  if (
    context?.status !== 'ready' ||
    context?.store?.status !== 'active'
  ) return null

  return (
    <NotificationPanel
      key={
        context.accountId +
        ':' +
        context.store.id
      }
      context={context}
    />
  )
}

function NotificationPanel({ context }) {
  const { t } = useDisplayTranslation()
  const [open, setOpen] = useState(false)

  const count =
    context.storeNotificationCount

  return (
    <section
      className="app-card mx-4 my-3 overflow-hidden rounded-xl border"
    >
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen(v => !v)}
        className="app-title flex w-full items-center gap-3 px-4 py-3 text-left font-normal"
      >
        <i
          className="fa-regular fa-bell"
          aria-hidden="true"
        />

        <span className="flex-1">
          {t('sellerNotifications.title')}
        </span>

        {Number.isSafeInteger(count) &&
          count > 0 && (
            <span className="rounded-full bg-red-500 px-2 py-0.5 text-[10px] text-white">
              {count > 99 ? '99+' : count}
            </span>
          )}

        <i
          className={`fa-solid fa-chevron-${open ? 'up' : 'down'} text-xs`}
          aria-hidden="true"
        />
      </button>

      {open && (
        <NotificationList
          api={context.api}
          refreshCount={
            context.refreshNotificationCount
          }
        />
      )}
    </section>
  )
}

function NotificationList({
  api,
  refreshCount,
}) {
  const { t } = useDisplayTranslation()

  const tr = key =>
    t('sellerNotifications.' + key)

  const [page, setPage] = useState(1)
  const [revision, setRevision] = useState(0)
  const [items, setItems] = useState([])
  const [hasNext, setHasNext] = useState(false)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(false)
  const [writeError, setWriteError] =
    useState(false)
  const [busy, setBusy] = useState(null)

  const writing = useRef(null)

  useEffect(() => {
    const controller = new AbortController()

    setLoading(true)
    setError(false)

    api.notifications(
      page,
      controller.signal
    ).then(result => {
      if (controller.signal.aborted) return

      if (!Array.isArray(result?.items)) {
        throw new Error('Invalid notifications')
      }

      setItems(result.items)
      setHasNext(result.hasNext === true)
    }).catch(() => {
      if (!controller.signal.aborted) {
        setError(true)
      }
    }).finally(() => {
      if (!controller.signal.aborted) {
        setLoading(false)
      }
    })

    return () => controller.abort()
  }, [api, page, revision])

  useEffect(() => {
    return () => {
      writing.current?.abort()
    }
  }, [api])

  async function markRead(id) {
    if (writing.current) return

    const controller = new AbortController()
    writing.current = controller

    setBusy(id)
    setWriteError(false)

    try {
      const result =
        await api.markNotificationRead(
          id,
          controller.signal
        )

      if (controller.signal.aborted) return

      if (typeof result?.updated !== 'boolean') {
        throw new Error('Invalid response')
      }

      setItems(previous =>
        previous.map(item =>
          item.id === id
            ? { ...item, is_read: true }
            : item
        )
      )

      void refreshCount?.(true)
    } catch {
      if (!controller.signal.aborted) {
        setWriteError(true)
      }
    } finally {
      if (writing.current === controller) {
        writing.current = null
      }

      if (!controller.signal.aborted) {
        setBusy(null)
      }
    }
  }

  if (loading) {
    return (
      <p className="app-muted p-4 text-sm">
        {tr('loading')}
      </p>
    )
  }

  if (error) {
    return (
      <div className="app-muted p-4 text-sm">
        <p>{tr('failed')}</p>

        <button
          type="button"
          onClick={() =>
            setRevision(v => v + 1)
          }
          className="mt-2 underline"
        >
          {tr('retry')}
        </button>
      </div>
    )
  }

  return (
    <div className="border-t">
      {writeError && (
        <p
          role="alert"
          className="app-muted px-4 py-2 text-xs"
        >
          {tr('failed')}
        </p>
      )}

      {!items.length && (
        <p className="app-muted p-4 text-sm">
          {tr('empty')}
        </p>
      )}

      {items.map(item => (
        <div
          key={item.id}
          className="flex items-start gap-3 border-b px-4 py-3"
        >
          <span className="app-soft flex h-10 w-10 shrink-0 items-center justify-center rounded-full">
            <i
              className="fa-solid fa-bag-shopping"
              aria-hidden="true"
            />
          </span>

          <div className="min-w-0 flex-1">
            <p className="app-title text-sm font-normal">
              {item.type === 'sale_commission'
                ? tr('sale')
                : item.title}
            </p>

            <p className="app-muted mt-1 text-xs">
              {item.type === 'sale_commission'
                ? tr('commission')
                : item.message}
            </p>

            <p className="app-muted mt-1 text-[10px]">
              {item.created_at
                ? new Date(
                    item.created_at
                  ).toLocaleString()
                : ''}
            </p>

            {!item.is_read && (
              <button
                type="button"
                disabled={busy !== null}
                onClick={() => markRead(item.id)}
                className="app-title mt-2 text-xs underline disabled:opacity-50"
              >
                {tr('read')}
              </button>
            )}
          </div>

          {!item.is_read && (
            <span className="mt-2 h-2 w-2 shrink-0 rounded-full bg-red-500" />
          )}
        </div>
      ))}

      {(page > 1 || hasNext) && (
        <div className="flex justify-between p-3 text-xs">
          <button
            type="button"
            disabled={page === 1 || busy !== null}
            onClick={() => setPage(v => v - 1)}
            className="app-title disabled:opacity-30"
          >
            {tr('previous')}
          </button>

          <span className="app-muted">
            {page}
          </span>

          <button
            type="button"
            disabled={!hasNext || busy !== null}
            onClick={() => setPage(v => v + 1)}
            className="app-title disabled:opacity-30"
          >
            {tr('next')}
          </button>
        </div>
      )}
    </div>
  )
}
