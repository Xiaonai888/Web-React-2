import { useEffect, useMemo, useRef, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { getDisplayText, useDisplayTranslation } from '../utils/displayLanguage'
import { registerTranslationNamespace } from '../i18n/registerTranslations'
import {
  fetchAuthorStorePdfOwnership,
  hasAuthorStoreReaderSession,
} from '../services/authorStorePdfOwnershipApi'

registerTranslationNamespace('authorStoreTab', {
  en: {
    all: 'All',
    books: 'Books',
    pdf: 'PDF',
    untitledBook: 'Untitled book',
    newBooks: 'New Books',
    newCondition: 'New',
    preOrder: 'PRE-ORDER',
    inStock: 'IN STOCK',
    outOfStock: 'OUT OF STOCK',
    failedLoad: 'Failed to load store products',
    addToCart: 'Add to cart',
    owned: 'Owned',
    readPdf: 'Read PDF',
    checkingPdf: 'Checking PDF',
    pendingLabel: 'Payment Pending',
    reviewLabel: 'Check Payment',
    recoveryLabel: 'Restore Access',
    retryLabel: 'Retry Check',
    reviewPdf: 'Your previous payment needs verification. Do not pay again.',
    recoveryPdf: 'Your PDF payment was recorded, but access needs recovery.',
    pendingPdf: 'Your PDF payment is being checked. Do not pay again.',
    verifyPdfFailed: 'Unable to verify PDF ownership. Please try again.',
    seeMore: 'See more >',
    categorySubtitle: 'Books and PDFs in this category.',
    addedToCart: '{{title}} added to cart.',
    author: 'Author',
    storeBannerAlt: '{{author}} Store banner',
    authorStore: 'Author Store',
    bannerSubtitle: 'Books, PDFs & Special Releases',
    shopNow: 'Shop Now →',
    manage: 'Manage',
    noProducts: 'No products yet',
    emptyStore: 'This author store is empty right now.',
  },
  km: {
    all: 'ទាំងអស់',
    books: 'សៀវភៅ',
    pdf: 'PDF',
    untitledBook: 'សៀវភៅគ្មានចំណងជើង',
    newBooks: 'សៀវភៅថ្មី',
    newCondition: 'ថ្មី',
    preOrder: 'កុម្ម៉ង់ទុកមុន',
    inStock: 'មានក្នុងស្តុក',
    outOfStock: 'អស់ពីស្តុក',
    failedLoad: 'មិនអាចផ្ទុកទំនិញក្នុងហាងបានទេ',
    addToCart: 'បន្ថែមទៅកន្ត្រក',
    owned: 'បានទិញរួច',
    readPdf: 'អាន PDF',
    checkingPdf: 'កំពុងពិនិត្យ PDF',
    pendingLabel: 'កំពុងរង់ចាំបង់ប្រាក់',
    reviewLabel: 'ពិនិត្យការទូទាត់',
    recoveryLabel: 'ស្តារសិទ្ធិអាន',
    retryLabel: 'ពិនិត្យម្តងទៀត',
    reviewPdf: 'ការទូទាត់ចាស់ត្រូវការផ្ទៀងផ្ទាត់។ សូមកុំបង់ប្រាក់ម្ដងទៀត។',
    recoveryPdf: 'អ្នកបានបង់ប្រាក់រួច ប៉ុន្តែសិទ្ធិអាន PDF ត្រូវការស្តារ។',
    pendingPdf: 'ការទូទាត់ PDF កំពុងត្រូវបានពិនិត្យ។ សូមកុំទិញម្តងទៀត។',
    verifyPdfFailed: 'មិនអាចពិនិត្យសិទ្ធិ PDF បានទេ។ សូមព្យាយាមម្តងទៀត។',
    seeMore: 'មើលបន្ថែម >',
    categorySubtitle: 'សៀវភៅ និង PDF ក្នុងប្រភេទនេះ។',
    addedToCart: 'បានបន្ថែម {{title}} ទៅកន្ត្រក។',
    author: 'អ្នកនិពន្ធ',
    storeBannerAlt: 'បដាហាងរបស់ {{author}}',
    authorStore: 'ហាងអ្នកនិពន្ធ',
    bannerSubtitle: 'សៀវភៅ PDF និងការចេញផ្សាយពិសេស',
    shopNow: 'ទិញឥឡូវ →',
    manage: 'គ្រប់គ្រង',
    noProducts: 'មិនទាន់មានទំនិញទេ',
    emptyStore: 'ហាងអ្នកនិពន្ធនេះនៅទទេឥឡូវនេះ។',
  },
  zh: {
    all: '全部',
    books: '书籍',
    pdf: 'PDF',
    untitledBook: '无标题书籍',
    newBooks: '新书',
    newCondition: '全新',
    preOrder: '预售',
    inStock: '有库存',
    outOfStock: '缺货',
    failedLoad: '无法加载商店商品',
    addToCart: '加入购物车',
    owned: '已购买',
    readPdf: '阅读 PDF',
    checkingPdf: '正在核验 PDF',
    pendingLabel: '等待付款确认',
    reviewLabel: '核实付款',
    recoveryLabel: '恢复阅读权限',
    retryLabel: '重新检查',
    reviewPdf: '之前的付款需要核实，请勿重复付款。',
    recoveryPdf: '付款已记录，但 PDF 阅读权限需要恢复。',
    pendingPdf: 'PDF 付款正在核验，请勿重复付款。',
    verifyPdfFailed: '无法核验 PDF 所有权，请重试。',
    seeMore: '查看更多 >',
    categorySubtitle: '此分类中的书籍和 PDF。',
    addedToCart: '{{title}} 已加入购物车。',
    author: '作者',
    storeBannerAlt: '{{author}} 的商店横幅',
    authorStore: '作者商店',
    bannerSubtitle: '书籍、PDF 与特别发行',
    shopNow: '立即购买 →',
    manage: '管理',
    noProducts: '暂无商品',
    emptyStore: '此作者商店目前为空。',
  },
  ja: {
    all: 'すべて',
    books: '書籍',
    pdf: 'PDF',
    untitledBook: '無題の本',
    newBooks: '新刊',
    newCondition: '新品',
    preOrder: '予約注文',
    inStock: '在庫あり',
    outOfStock: '在庫切れ',
    failedLoad: 'ストア商品を読み込めませんでした',
    addToCart: 'カートに追加',
    owned: '購入済み',
    readPdf: 'PDF を読む',
    checkingPdf: 'PDF を確認中',
    pendingLabel: '決済確認待ち',
    reviewLabel: '決済を確認',
    recoveryLabel: '閲覧権限を復旧',
    retryLabel: '再確認',
    reviewPdf: '以前の決済を確認する必要があります。再度支払わないでください。',
    recoveryPdf: '決済済みですが、PDF の閲覧権限を復旧する必要があります。',
    pendingPdf: 'PDF の支払いを確認中です。再購入しないでください。',
    verifyPdfFailed: 'PDF の購入状態を確認できません。再試行してください。',
    seeMore: 'もっと見る >',
    categorySubtitle: 'このカテゴリーの書籍と PDF。',
    addedToCart: '{{title}} をカートに追加しました。',
    author: '作者',
    storeBannerAlt: '{{author}} のストアバナー',
    authorStore: '作者ストア',
    bannerSubtitle: '書籍、PDF、特別リリース',
    shopNow: '今すぐ購入 →',
    manage: '管理',
    noProducts: '商品はまだありません',
    emptyStore: 'この作者のストアには現在商品がありません。',
  },
  ko: {
    all: '전체',
    books: '도서',
    pdf: 'PDF',
    untitledBook: '제목 없는 책',
    newBooks: '신간',
    newCondition: '새 상품',
    preOrder: '예약 판매',
    inStock: '재고 있음',
    outOfStock: '품절',
    failedLoad: '스토어 상품을 불러오지 못했습니다',
    addToCart: '장바구니에 추가',
    owned: '구매 완료',
    readPdf: 'PDF 읽기',
    checkingPdf: 'PDF 확인 중',
    pendingLabel: '결제 확인 대기',
    reviewLabel: '결제 확인',
    recoveryLabel: '읽기 권한 복구',
    retryLabel: '다시 확인',
    reviewPdf: '이전 결제를 확인해야 합니다. 다시 결제하지 마세요.',
    recoveryPdf: '결제되었지만 PDF 읽기 권한을 복구해야 합니다.',
    pendingPdf: 'PDF 결제를 확인 중입니다. 다시 결제하지 마세요.',
    verifyPdfFailed: 'PDF 구매 상태를 확인할 수 없습니다. 다시 시도하세요.',
    seeMore: '더 보기 >',
    categorySubtitle: '이 카테고리의 도서와 PDF입니다.',
    addedToCart: '{{title}}을(를) 장바구니에 추가했습니다.',
    author: '작가',
    storeBannerAlt: '{{author}} 스토어 배너',
    authorStore: '작가 스토어',
    bannerSubtitle: '도서, PDF 및 특별 출시',
    shopNow: '지금 구매 →',
    manage: '관리',
    noProducts: '아직 상품이 없습니다',
    emptyStore: '현재 이 작가의 스토어가 비어 있습니다.',
  },
})

const API_BASE_URL =
  window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1'
    ? 'http://localhost:5000'
    : 'https://shadow-backend-kucw.onrender.com'

const STORE_TYPE_FILTERS = ['All', 'Books', 'PDF']

const STORE_SECTIONS = [
  {
    key: 'new-books',
    title: 'New Books',
    subtitle: 'Fresh copies and latest arrivals.',
    types: ['Book'],
    categories: ['New Books', 'New Release', 'Special Edition'],
  },
  {
    key: 'pdf-books',
    title: 'PDF Books',
    subtitle: 'Digital books from this author.',
    types: ['PDF'],
  },
  {
    key: 'pre-order',
    title: 'Pre-order',
    subtitle: 'Reserve upcoming books before release.',
    types: ['Book'],
    preOrder: true,
  },
  {
    key: 'best-seller',
    title: 'Best Seller',
    subtitle: 'Books readers are choosing most.',
    types: ['Book'],
    categories: ['Best Seller'],
  },
  {
    key: 'second-hand',
    title: 'Second Hand',
    subtitle: 'Checked condition, lower price, limited stock.',
    types: ['Book'],
    conditions: ['Second Hand'],
  },
  {
    key: 'author-picks',
    title: 'Author Picks',
    subtitle: 'Selected books recommended by this author.',
    types: ['Book', 'PDF'],
    categories: ['Author Picks'],
  },
  {
    key: 'sold-out',
    title: 'Sold out',
    subtitle: 'Books that readers already bought out.',
    types: ['Book'],
    soldOut: true,
  },
]

function getStoreTypeLabel(type, t) {
  if (type === 'All') return t('authorStoreTab.all')
  if (type === 'Books') return t('authorStoreTab.books')
  if (type === 'PDF') return t('authorStoreTab.pdf')
  return type
}

function getStockLabel(stockLabel, t) {
  if (stockLabel === 'PRE-ORDER') return t('authorStoreTab.preOrder')
  if (stockLabel === 'IN STOCK') return t('authorStoreTab.inStock')
  if (stockLabel === 'OUT OF STOCK') return t('authorStoreTab.outOfStock')
  return stockLabel
}

function formatMoney(value) {
  const number = Number(value || 0)
  if (!Number.isFinite(number)) return '$0.00'
  return `$${number.toFixed(2)}`
}

function normalizeProduct(product) {
  const type = product.type || (product.product_type === 'pdf' ? 'PDF' : 'Book')
  const salePrice = Number(product.sale_price || 0)
  const originalPrice = Number(product.original_price || 0)
  const price = salePrice || originalPrice
  const stockQuantity = Number(product.stock_quantity || product.stock_count || 0)

  return {
    id: product.id,
    author_page_id: product.author_page_id,
    title: product.title || '',
    titleFallback: !product.title,
    type,
    category: product.category || 'New Books',
    categoryFallback: !product.category,
    description: product.description || '',
    cover_url: product.cover_url || '',
    price: formatMoney(price),
    old_price: salePrice && originalPrice && salePrice !== originalPrice ? formatMoney(originalPrice) : '',
    stock_label: product.pre_order ? 'PRE-ORDER' : stockQuantity > 0 || type === 'PDF' ? 'IN STOCK' : 'OUT OF STOCK',
    stock_quantity: stockQuantity,
    sold_count: Number(product.sold_count || 0),
    condition: product.book_condition || 'New',
    conditionFallback: !product.book_condition,
    pre_order: Boolean(product.pre_order),
    created_at: product.created_at || '',
  }
}

async function fetchPublicAuthorStoreProducts(pageUsername) {
  const response = await fetch(`${API_BASE_URL}/api/author-store/page/${encodeURIComponent(pageUsername)}/products?include_sold=1`)
  const data = await response.json().catch(() => ({}))

  if (!response.ok || data.ok === false) {
    throw new Error(data.message || getDisplayText('authorStoreTab.failedLoad'))
  }

  return Array.isArray(data.products) ? data.products.map(normalizeProduct) : []
}

function sectionMatchesProduct(section, product) {
  if (section.types?.length && !section.types.includes(product.type)) return false
  if (section.preOrder && !product.pre_order) return false
  if (section.soldOut && product.stock_label !== 'OUT OF STOCK') return false
  if (section.conditions?.length && !section.conditions.includes(product.condition)) return false
  if (section.categories?.length && !section.categories.includes(product.category)) return false
  return true
}

const PDF_PENDING_MAX_MS = 15 * 60 * 1000

function getPdfPendingDeadline(row) {
  const expiresAt = Date.parse(String(row?.expires_at || ''))
  const createdAt = Date.parse(String(row?.created_at || ''))
  const deadlines = [
    Number.isFinite(expiresAt) ? expiresAt : Infinity,
    Number.isFinite(createdAt) ? createdAt + PDF_PENDING_MAX_MS : Infinity,
  ]
  return Math.min(...deadlines)
}

function getPdfCardState(row, now = Date.now()) {
  const state = String(row?.state || 'loading')
  if (state !== 'checking_payment') return state
  const deadline = getPdfPendingDeadline(row)
  return Number.isFinite(deadline) && deadline > now
    ? 'checking_payment'
    : 'payment_recheck_required'
}

function AuthorStoreProductCard({ item, onOpen, onAddToCart, t, pdfState, pdfBusy }) {
  const isOutOfStock = item.stock_label === 'OUT OF STOCK'
  const isPdf = item.type === 'PDF'
  const isOwned = isPdf && pdfState === 'purchased'
  const isLoading = isPdf && (pdfState === 'loading' || pdfBusy)
  const isPending = isPdf && pdfState === 'checking_payment'
  const isReview = isPdf && pdfState === 'payment_recheck_required'
  const isRecovery = isPdf && pdfState === 'access_recovery'
  const isUnavailable = isPdf && pdfState === 'unavailable'
  const isPdfBlocked = isPdf && pdfState !== 'available' && !isOwned

  const statusLabel = isOwned
    ? t('authorStoreTab.owned')
    : isLoading
      ? t('authorStoreTab.checkingPdf')
      : isPending
        ? t('authorStoreTab.pendingLabel')
        : isReview
          ? t('authorStoreTab.reviewLabel')
          : isRecovery
            ? t('authorStoreTab.recoveryLabel')
            : isUnavailable
              ? t('authorStoreTab.retryLabel')
              : getStockLabel(item.stock_label, t)
  const displayTitle = item.title || t('authorStoreTab.untitledBook')
  const displayCategory = item.categoryFallback
    ? t('authorStoreTab.newBooks')
    : item.category || item.type

  return (
    <article className="overflow-hidden rounded-[18px] bg-[var(--shadow-bg-surface)] shadow-sm ring-1 ring-[var(--shadow-border)]">
      <button
        type="button"
        onClick={() => onOpen?.(item)}
        className="relative block aspect-[3/4] w-full overflow-hidden bg-[var(--shadow-bg-soft)] text-left"
      >
        {item.cover_url ? (
          <img src={item.cover_url} alt={displayTitle} className="h-full w-full object-cover" />
        ) : (
          <div className="flex h-full w-full items-center justify-center text-[var(--shadow-text-tertiary)]">
            <i className="fa-regular fa-bookmark text-[26px]" />
          </div>
        )}

        {item.stock_label || isOwned || isPdfBlocked ? (
          <span
            className={`absolute left-2 top-2 inline-flex items-center gap-1 rounded-full px-2 py-1 text-[9px] font-semibold tracking-wide ${
              isOwned
                ? 'bg-[#ecfdf3] text-[#027a48] dark:bg-emerald-400/15 dark:text-emerald-300'
                : isPdfBlocked || isOutOfStock
                  ? 'bg-[var(--shadow-bg-soft)] text-[var(--shadow-text-secondary)]'
                  : 'bg-[#ecfdf3] text-[#027a48] dark:bg-emerald-400/10 dark:text-emerald-300'
            }`}
          >
            {isOwned ? <i className="fa-solid fa-circle-check" /> : null}
                      {statusLabel}
          </span>
        ) : null}
      </button>

      <div className="p-3">
        <button type="button" onClick={() => onOpen?.(item)} className="block w-full text-left">
          <h3 className="line-clamp-2 min-h-[36px] text-[13px] font-black leading-[18px] text-[var(--shadow-text-primary)]">
            {displayTitle}
          </h3>

          <div className="relative">
  <p className="mt-1 line-clamp-1 text-[11px] font-semibold text-[var(--shadow-text-tertiary)]">
    {displayCategory}
  </p>

  {isPdf && item.sold_count >= 10 ? (
    <p className="absolute left-0 top-full whitespace-nowrap text-[11px] font-semibold text-[var(--shadow-text-tertiary)]">
      {item.sold_count >= 1000
        ? '1K+ Sold'
        : `${item.sold_count}+ Sold`}
    </p>
  ) : null}
</div>
        </button>

        <div className="mt-3 flex items-end justify-between gap-2">
          <div>
            <div className="text-[13px] font-black text-[#e5484d]">{item.price}</div>
            {item.old_price ? (
              <div className="text-[11px] font-semibold text-[var(--shadow-text-tertiary)] line-through">{item.old_price}</div>
            ) : null}
          </div>

                   <button
            type="button"
            onClick={() =>
  isOwned || isPending || isReview || isRecovery
    ? onOpen?.(item)
    : onAddToCart?.(item)
}
disabled={
  (isOutOfStock && !isOwned && !isPending && !isReview && !isRecovery)
  || isLoading
}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[var(--shadow-text-primary)] text-[var(--shadow-bg-page)] active:scale-95 disabled:bg-[var(--shadow-bg-soft)] disabled:text-[var(--shadow-text-tertiary)]"
            aria-label={isOwned ? t('authorStoreTab.readPdf') : isPdfBlocked ? statusLabel : t('authorStoreTab.addToCart')}
          >
            <i className={`fa-solid ${
              isOwned
                ? 'fa-book-open'
                : isLoading || isPending
                  ? 'fa-clock'
                  : isReview || isRecovery || isUnavailable
                    ? 'fa-rotate'
                    : 'fa-cart-shopping'
            } text-[13px]`} />
          </button>
        </div>
      </div>
    </article>
  )
}

function AuthorStoreShelf({
  section, items, onMore, onOpenItem, onAddToCart,
    t, pdfStates, pdfBusyId, readerSignedIn, pdfClock,
}) {
  const previewItems = items.slice(0, 6)

  return (
    <section className="rounded-[22px] bg-[var(--shadow-bg-surface)] p-4 shadow-sm ring-1 ring-[var(--shadow-border)]">
      <div className="mb-3 flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-[17px] font-black leading-5 text-[var(--shadow-text-primary)]">{section.title}</h2>
          <p className="mt-1 text-[11px] font-semibold leading-4 text-[var(--shadow-text-tertiary)]">{section.subtitle}</p>
        </div>

        {items.length ? (
          <button
            type="button"
            onClick={() => onMore?.(section)}
            className="shrink-0 pt-0.5 text-[12px] font-black text-[var(--shadow-text-tertiary)] active:opacity-70"
          >
            {t('authorStoreTab.seeMore')}
          </button>
        ) : null}
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {previewItems.map((item) => (
          <AuthorStoreProductCard
            key={item.id}
            item={item}
            onOpen={onOpenItem}
            onAddToCart={onAddToCart}
            t={t}
            pdfState={item.type === 'PDF'
              ? readerSignedIn
                ? getPdfCardState(pdfStates[item.id], pdfClock)
                : 'available'
              : 'available'}
            pdfBusy={pdfBusyId === item.id}
          />
        ))}
      </div>
    </section>
  )
}

export default function AuthorStoreTab({ author, cartCount = 0, onCartCountChange, onMessage }) {
  const navigate = useNavigate()
  const location = useLocation()
  const { t } = useDisplayTranslation()
  const [activeType, setActiveType] = useState('All')
  const [products, setProducts] = useState([])
  const [loading, setLoading] = useState(false)
  const [loadError, setLoadError] = useState('')
  const [pdfStates, setPdfStates] = useState({})
  const [pdfClock, setPdfClock] = useState(() => Date.now())
  const [pdfBusyId, setPdfBusyId] = useState('')
  const pdfBusyRef = useRef(false)
  const readerSignedIn = hasAuthorStoreReaderSession()


useEffect(() => {
  if (location.state?.activeTab === 'Store') return

  navigate(location.pathname + location.search + location.hash, {
    replace: true,
    state: { ...(location.state || {}), activeTab: 'Store' },
  })
}, [location.pathname, location.search, location.hash, location.state, navigate])

useEffect(() => {
  let ignore = false

    async function loadProducts() {
      if (!author?.page_username) return

      try {
        setLoading(true)
        setLoadError('')
        const nextProducts = await fetchPublicAuthorStoreProducts(author.page_username)

        if (!ignore) setProducts(nextProducts)
      } catch (error) {
        if (!ignore) {
          setProducts([])
          setLoadError(error.message || t('authorStoreTab.failedLoad'))
        }
      } finally {
        if (!ignore) setLoading(false)
      }
    }

    loadProducts()

    return () => {
      ignore = true
    }
  }, [author?.page_username, t])

  const visibleSections = useMemo(() => {
    const typeFilteredProducts = products.filter((product) => {
      return activeType === 'All' || product.type === activeType.slice(0, -1) || product.type === activeType
    })

    const customCategories = Array.from(
      new Set(typeFilteredProducts.map((product) => product.category).filter(Boolean))
    )

    return customCategories
      .map((category) => {
        const items = typeFilteredProducts.filter((product) => product.category === category)

        return {
          key: category.toLowerCase().replace(/\s+/g, '-'),
          title: category,
          subtitle: t('authorStoreTab.categorySubtitle'),
          items,
        }
      })
      .filter((section) => section.items.length > 0)
  }, [activeType, products, t])

  const visiblePdfIds = useMemo(() => [
    ...new Set(
      visibleSections
        .flatMap((section) => section.items.slice(0, 6))
        .filter((item) => item.type === 'PDF' && item.id)
        .map((item) => String(item.id))
    ),
  ], [visibleSections])
  const visiblePdfKey = visiblePdfIds.join(',')

  useEffect(() => {
    const controller = new AbortController()
    const ids = visiblePdfKey ? visiblePdfKey.split(',') : []
    let active = true

    setPdfStates({})

    if (!ids.length || !readerSignedIn) {
      return () => {
        active = false
        controller.abort()
      }
    }

    setPdfStates(
      Object.fromEntries(ids.map((id) => [id, { state: 'loading' }]))
    )

    const markUnresolvedUnavailable = () => {
      setPdfStates((previous) => ({
        ...previous,
        ...Object.fromEntries(
          ids
            .filter((id) => !previous[id] || previous[id].state === 'loading')
            .map((id) => [id, { state: 'unavailable' }])
        ),
      }))
    }

    const requestTimeout = window.setTimeout(() => {
      if (!active) return
      controller.abort()
      markUnresolvedUnavailable()
    }, 12000)

    const checkOwnership = async () => {
      try {
        for (let start = 0; start < ids.length; start += 30) {
          const batch = ids.slice(start, start + 30)
          const response = await fetchAuthorStorePdfOwnership(batch, {
            signal: controller.signal,
          })

          if (!active || controller.signal.aborted) return

          const next = Object.fromEntries(
            batch.map((id) => [id, { state: 'unavailable' }])
          )

          for (const item of response.products || []) {
            if (item.product_type === 'pdf') {
              next[String(item.product_id)] = item
            }
          }

          setPdfStates((previous) => ({ ...previous, ...next }))
          setPdfClock(Date.now())
        }
      } catch {
        if (active) markUnresolvedUnavailable()
      } finally {
        window.clearTimeout(requestTimeout)
      }
    }

    void checkOwnership()

    return () => {
      active = false
      window.clearTimeout(requestTimeout)
      controller.abort()
    }
  }, [visiblePdfKey, readerSignedIn])

  useEffect(() => {
    const now = Date.now()

    const deadlines = Object.values(pdfStates)
      .filter((row) => row?.state === 'checking_payment')
      .map(getPdfPendingDeadline)
      .filter((deadline) => Number.isFinite(deadline) && deadline > now)

    if (!deadlines.length) return undefined

    const nextDeadline = Math.min(...deadlines)

    const timer = window.setTimeout(() => {
      setPdfClock(Date.now())
    }, Math.max(1, nextDeadline - now + 50))

    return () => window.clearTimeout(timer)
  }, [pdfStates, pdfClock])

  const isOwner = Boolean(author?.is_owner)

  function openOwnedPdf(item) {
    try {
      const current = JSON.parse(localStorage.getItem('shadow_author_cart_items') || '[]')
      if (Array.isArray(current)) {
        const remaining = current.filter((entry) => String(entry.id) !== String(item.id))
        if (remaining.length !== current.length) {
          localStorage.setItem('shadow_author_cart_items', JSON.stringify(remaining))
          window.dispatchEvent(new Event('shadow-author-cart-updated'))
          onCartCountChange?.(remaining.reduce((total, entry) => total + Number(entry.quantity || 1), 0))
        }
      }
    } catch {}

    navigate(`/discover/pdf/${encodeURIComponent(item.id)}`, {
      state: {
        title: item.title,
        from: location.pathname + location.search + location.hash,
      },
    })
  }

  async function addToCart(item) {
    if (item.type === 'PDF' && hasAuthorStoreReaderSession()) {
      if (pdfBusyRef.current) return
      pdfBusyRef.current = true
      setPdfBusyId(item.id)

           const controller = new AbortController()
      const timeoutId = window.setTimeout(() => controller.abort(), 12000)

      try {
        const response = await fetchAuthorStorePdfOwnership([item.id], {
          signal: controller.signal,
        })
        const ownership = response.products?.find(
          (row) =>
            String(row.product_id) === String(item.id) &&
            row.product_type === 'pdf'
        )

        if (!ownership?.state) throw new Error('Ownership missing')

        const state = getPdfCardState(ownership)

        setPdfStates((previous) => ({
          ...previous,
          [item.id]: ownership,
        }))
        setPdfClock(Date.now())

        if (state === 'purchased') {
          openOwnedPdf(item)
          return
        }

        if (state !== 'available') {
          onMessage?.(
            t(
              state === 'payment_recheck_required'
                ? 'authorStoreTab.reviewPdf'
                : state === 'access_recovery'
                  ? 'authorStoreTab.recoveryPdf'
                  : 'authorStoreTab.pendingPdf'
            )
          )
          return
        }
      } catch {
                setPdfStates((previous) => ({
          ...previous,
          [item.id]: { state: 'unavailable' },
        }))
        onMessage?.(t('authorStoreTab.verifyPdfFailed'))
        return
      } finally {
        window.clearTimeout(timeoutId)
        pdfBusyRef.current = false
        setPdfBusyId('')
      }
    }

    const rawCart = localStorage.getItem('shadow_author_cart_items') || '[]'
    const cartItems = JSON.parse(rawCart)
    const safeCartItems = Array.isArray(cartItems) ? cartItems : []
    const existingItem = safeCartItems.find((cartItem) => cartItem.id === item.id)

    const nextCartItems = existingItem
      ? safeCartItems.map((cartItem) => (
          cartItem.id === item.id ? { ...cartItem, quantity: Number(cartItem.quantity || 1) + 1 } : cartItem
        ))
      : [
          ...safeCartItems,
          {
            id: item.id,
            title: item.title,
            type: item.type,
            cover_url: item.cover_url,
            price_value: Number(String(item.price || '0').replace('$', '')) || 0,
            quantity: 1,
            author_page_id: author?.id || item.author_page_id || '',
            author_page_name: author?.page_name || '',
            author_page_username: author?.page_username || '',
          },
        ]

    localStorage.setItem('shadow_author_cart_items', JSON.stringify(nextCartItems))
    window.dispatchEvent(new Event('shadow-author-cart-updated'))
    onCartCountChange?.(nextCartItems.reduce((total, cartItem) => total + Number(cartItem.quantity || 1), 0))
    onMessage?.(t('authorStoreTab.addedToCart', { title: item.title || t('authorStoreTab.untitledBook') }))
  }

  return (
  <div className="space-y-4">
    {author?.profile_details?.store_banner_url ? (
  <div className="relative aspect-video overflow-hidden rounded-[18px] bg-[var(--shadow-bg-soft)]">
    <img
      src={author.profile_details.store_banner_url}
      alt={t('authorStoreTab.storeBannerAlt', { author: author.page_name || t('authorStoreTab.author') })}
      className="h-full w-full object-cover"
    />

    <div className="pointer-events-none absolute inset-y-0 left-0 w-[58%] bg-gradient-to-r from-white/80 via-white/30 to-transparent" />

    <div className="absolute left-4 top-1/2 w-[46%] sm:left-6">
      <h2 className="line-clamp-1 text-[18px] font-black leading-tight text-[#6d28d9] sm:text-[23px]">
        {author.profile_details.store_banner_title || t('authorStoreTab.authorStore')}
      </h2>

      <p className="mt-1 line-clamp-2 whitespace-pre-line text-[10px] font-semibold leading-[15px] text-[#111827] sm:text-[12px]">
        {author.profile_details.store_banner_subtitle || t('authorStoreTab.bannerSubtitle')}
      </p>

      <button
        type="button"
        onClick={() =>
          document
            .getElementById('author-store-products')
            ?.scrollIntoView({ behavior: 'smooth', block: 'start' })
        }
        className="mt-2.5 h-8 rounded-[9px] bg-black px-4 text-[10px] font-bold text-white shadow-sm active:scale-95 sm:h-9 sm:text-[11px]"
      >
        {author.profile_details.store_banner_button_text || t('authorStoreTab.shopNow')}
      </button>
    </div>
  </div>
) : null}

    <div id="author-store-products" className="scroll-mt-16 flex items-center justify-between gap-3 px-1">
        <div className="flex min-w-0 flex-1 gap-2 overflow-x-auto pb-1">
          {STORE_TYPE_FILTERS.map((type) => {
            const active = activeType === type

            return (
              <button
                key={type}
                type="button"
                onClick={() => setActiveType(type)}
                className={`h-8 shrink-0 rounded-full px-4 text-[12px] font-black transition active:scale-95 ${
                  active
                    ? 'bg-[var(--shadow-text-primary)] text-[var(--shadow-bg-page)]'
                    : 'bg-[var(--shadow-bg-surface)] text-[var(--shadow-text-secondary)] ring-1 ring-[var(--shadow-border)]'
                }`}
              >
                {getStoreTypeLabel(type, t)}
              </button>
            )
          })}
        </div>

        {isOwner ? (
          <button
            type="button"
            onClick={() => navigate('/author/page/store')}
            className="h-8 shrink-0 rounded-full bg-[var(--shadow-bg-surface)] px-4 text-[12px] font-black text-[var(--shadow-text-primary)] ring-1 ring-[var(--shadow-border)] active:scale-95"
          >
            {t('authorStoreTab.manage')}
          </button>
        ) : null}
      </div>

      {loadError ? (
        <button
          type="button"
          onClick={() => window.location.reload()}
          className="block w-full rounded-[18px] bg-[#fff7ed] px-4 py-3 text-left text-[12px] font-bold leading-5 text-[#9a3412] ring-1 ring-[#fed7aa] dark:bg-orange-400/10 dark:text-orange-300 dark:ring-orange-300/20"
        >
          {loadError}
        </button>
      ) : null}

      {!loading && !loadError && !visibleSections.length ? (
        <section className="relative isolate overflow-hidden rounded-[24px] border border-[var(--shadow-border)] bg-[var(--shadow-bg-surface)] px-5 pb-8 pt-6 text-center shadow-[0_8px_28px_rgba(15,23,42,0.035)] sm:px-10 sm:pb-10 sm:pt-8">
          <div className="pointer-events-none absolute left-1/2 top-4 h-40 w-60 -translate-x-1/2 rounded-full bg-gradient-to-b from-[#f5edff] via-[#fff4ec] to-transparent opacity-80 blur-2xl dark:opacity-10" />
          <svg
            viewBox="0 0 320 214"
            className="relative mx-auto h-[180px] w-full max-w-[300px] sm:h-[210px]"
            fill="none"
            role="img"
            aria-label={t('authorStoreTab.noProducts')}
          >
            <ellipse cx="159" cy="190" rx="105" ry="11" fill="#C4B5D6" fillOpacity="0.17" />
            <path d="M64 112C61 65 104 26 153 23C208 18 256 54 256 108C256 148 225 183 162 183C105 183 66 162 64 112Z" fill="#F4F0FF" />
            <path d="M84 173C63 167 53 151 52 140C74 145 87 155 84 173Z" fill="#B8CFB6" />
            <path d="M84 172C91 152 101 144 115 143C109 162 97 172 84 172Z" fill="#98BDA6" />
            <path d="M84 177V151" stroke="#86A995" strokeWidth="2.5" strokeLinecap="round" />
            <rect x="113" y="58" width="33" height="77" rx="5" transform="rotate(-13 113 58)" fill="#F2AAB6" />
            <path d="M121 60L139 56L155 127L137 131Z" fill="#F7C6CB" />
            <path d="M124 73L138 70" stroke="#FFF5F4" strokeWidth="3" strokeLinecap="round" />
            <rect x="145" y="46" width="34" height="87" rx="5" transform="rotate(5 145 46)" fill="#8279C8" />
            <path d="M156 48L166 49L158 134L148 133Z" fill="#A9A2E5" />
            <path d="M158 60L168 61" stroke="#DED9FF" strokeWidth="3" strokeLinecap="round" />
            <rect x="180" y="65" width="32" height="69" rx="5" transform="rotate(15 180 65)" fill="#E7BE88" />
            <path d="M189 68L200 71L182 136L171 133Z" fill="#F4D6A9" />
            <path d="M192 80L200 82" stroke="#FFF7E8" strokeWidth="3" strokeLinecap="round" />
            <path d="M90 111L159 92L229 111L160 134L90 111Z" fill="#F3D8E6" />
            <path d="M90 111L160 134V178L90 155V111Z" fill="#F6D3E0" />
            <path d="M160 134L229 111V155L160 178V134Z" fill="#DDB9D4" />
            <path d="M90 111L160 134L141 153L69 128L90 111Z" fill="#FFE4EE" />
            <path d="M160 134L229 111L251 131L179 155L160 134Z" fill="#F7D3E5" />
            <path d="M160 134V177" stroke="#D1A9C8" strokeWidth="2" strokeOpacity="0.55" />
            <path d="M204 38L207 46L215 49L207 52L204 60L201 52L193 49L201 46L204 38Z" fill="#E8AE62" />
            <path d="M241 71L243 76L248 78L243 80L241 85L239 80L234 78L239 76L241 71Z" fill="#B9A6E8" />
            <circle cx="88" cy="68" r="3" fill="#EABBA3" />
            <circle cx="236" cy="160" r="3" fill="#EABBA3" />
            <path d="M236 49L264 37L255 67L248 55L236 49Z" fill="#ACA4E8" />
            <path d="M248 55L264 37L244 55" fill="#D4CEFF" />
            <path d="M233 78C220 89 232 97 241 95" stroke="#C5B8E9" strokeWidth="2.5" strokeDasharray="4 6" strokeLinecap="round" />
          </svg>
          <h3 className="relative mt-1 text-[17px] font-extrabold tracking-tight text-[var(--shadow-text-primary)] sm:text-[19px]">
            {t('authorStoreTab.noProducts')}
          </h3>
          <p className="relative mx-auto mt-2 max-w-[320px] text-[12px] font-medium leading-[21px] text-[var(--shadow-text-tertiary)] sm:text-[13px]">
            {t('authorStoreTab.emptyStore')}
          </p>
        </section>
      ) : null}

      {visibleSections.map((section) => (
        <AuthorStoreShelf
          key={section.key}
          section={section}
          items={section.items}
          onMore={() =>
  navigate(`/author/page/${author.page_username}/store/category/${section.key}`, {
    state: { from: location.pathname + location.search + location.hash },
  })
}
onOpenItem={(item) => {
  const owned = item.type === 'PDF' && readerSignedIn && pdfStates[item.id]?.state === 'purchased'
  if (owned) {
    openOwnedPdf(item)
    return
  }
  navigate(`/author/page/${author.page_username}/store/product/${item.id}`, {
    state: { from: location.pathname + location.search + location.hash },
  })
}}
          onAddToCart={addToCart}
          t={t}
          pdfStates={pdfStates}
          pdfBusyId={pdfBusyId}
          readerSignedIn={readerSignedIn}
          pdfClock={pdfClock}
        />
      ))}
    </div>
  )
}
