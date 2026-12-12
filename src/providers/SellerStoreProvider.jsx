import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react'

import {
  createSellerApi,
  sellerId,
} from '../services/sellerApi.js'

const SellerContext = createContext(null)

const NOTIFICATION_TTL = 60_000

const EMPTY = {
  status: 'disabled',
  store: null,
  bookCount: null,
  bookLimit: null,
  categoryLimit: null,
  storeNotificationCount: null,
  error: null,
}

function validCount(value) {
  return Number.isSafeInteger(value) &&
    value >= 0
}

export function SellerStoreProvider({
  enabled = false,
  readerId = null,
  request,
  children,
}) {
  const api = useMemo(
    () => typeof request === 'function'
      ? createSellerApi(request)
      : null,
    [request]
  )

  let account = null

  try {
    if (readerId !== null) {
      account = sellerId(readerId)
    }
  } catch {}

  const available =
    enabled === true && !!api && !!account

  const [requested, setRequested] = useState(null)

  const requestOverview = useCallback(() => {
    if (!available) return

    setRequested(previous =>
      previous?.account === account &&
      previous?.api === api
        ? previous
        : { account, api }
    )
  }, [available, account, api])

  const [entry, setEntry] = useState({
    account: null,
    api: null,
    value: EMPTY,
  })

  const pending = useRef(null)
  const countRequest = useRef(null)
  const lastCount = useRef(null)

  const refresh = useCallback(async () => {
    if (!available) return null

    pending.current?.abort()
    countRequest.current?.abort()
    countRequest.current = null

    const controller = new AbortController()
    pending.current = controller

    setEntry({
      account,
      api,
      value: {
        ...EMPTY,
        status: 'loading',
      },
    })

    try {
      const result = await api.overview(
        controller.signal
      )

      if (controller.signal.aborted) return null

      if (!result || !Object.hasOwn(result, 'store')) {
        throw new Error(
          'SELLER_INVALID_DATABASE_RESPONSE'
        )
      }

      const count = validCount(
        result.storeNotificationCount
      )
        ? result.storeNotificationCount
        : null

      if (count !== null) {
        lastCount.current = {
          account,
          api,
          at: Date.now(),
        }
      }

      setEntry({
        account,
        api,
        value: {
          ...EMPTY,
          ...result,
          storeNotificationCount: count,
          status: 'ready',
          error: null,
        },
      })

      return result
    } catch (e) {
      if (!controller.signal.aborted) {
        setEntry({
          account,
          api,
          value: {
            ...EMPTY,
            status: 'error',
            error:
              e?.code ||
              'SELLER_OPERATION_FAILED',
          },
        })
      }

      return null
    } finally {
      if (pending.current === controller) {
        pending.current = null
      }
    }
  }, [available, account, api])

  const refreshNotificationCount = useCallback(
    async (force = false) => {
      if (!available || pending.current) {
        return null
      }

      const cached = lastCount.current

      if (
        !force &&
        cached?.account === account &&
        cached?.api === api &&
        Date.now() - cached.at < NOTIFICATION_TTL
      ) {
        return null
      }

      if (countRequest.current) {
        if (!force) return null
        countRequest.current.abort()
      }

      const controller = new AbortController()
      countRequest.current = controller

      try {
        const result = await api.overview(
          controller.signal
        )

        if (controller.signal.aborted) {
          return null
        }

        const count =
          result?.storeNotificationCount

        if (
          result?.store?.status !== 'active' ||
          !validCount(count)
        ) {
          return null
        }

        lastCount.current = {
          account,
          api,
          at: Date.now(),
        }

        setEntry(previous => {
          if (
            previous.account !== account ||
            previous.api !== api ||
            previous.value.status !== 'ready' ||
            previous.value.store?.id !==
              result.store.id
          ) {
            return previous
          }

          return {
            ...previous,
            value: {
              ...previous.value,
              storeNotificationCount: count,
            },
          }
        })

        return count
      } catch {
        return null
      } finally {
        if (
          countRequest.current === controller
        ) {
          countRequest.current = null
        }
      }
    },
    [available, account, api]
  )

  useEffect(() => {
    if (
      available &&
      requested?.account === account &&
      requested?.api === api
    ) {
      void refresh()
    }

    return () => {
      pending.current?.abort()
      countRequest.current?.abort()

      pending.current = null
      countRequest.current = null
      lastCount.current = null
    }
  }, [available, account, api, requested, refresh])

  const value =
    available &&
    entry.account === account &&
    entry.api === api
      ? entry.value
      : available
        ? { ...EMPTY, status: 'loading' }
        : EMPTY

  const context = useMemo(
    () => ({
      ...value,
      enabled: available,
      accountId: available ? account : null,
      api: available ? api : null,
           refresh,
      refreshNotificationCount,
      requestOverview,
    }),
    [
      value,
      available,
      account,
      api,
      refresh,
      refreshNotificationCount,
      requestOverview,
    ]
  )

  return (
    <SellerContext.Provider value={context}>
      {children}
    </SellerContext.Provider>
  )
}

export function useSellerStore() {
  const context = useContext(SellerContext)
  const requestOverview = context?.requestOverview

  useEffect(() => {
    requestOverview?.()
  }, [requestOverview])

  return context
}
