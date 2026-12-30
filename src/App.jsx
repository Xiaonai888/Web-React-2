import { hasPendingStoryLanguageOnboarding } from './components/StoryLanguageOnboardingGate'
import { useAuthorThemeScope } from './utils/useAuthorThemeScope'
import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react'
import { BrowserRouter as Router, Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { SmartRefreshProvider } from './providers/SmartRefreshProvider'
import {
  SellerRuntimeProvider,
  SellerRoute,
} from './providers/SellerRuntime.jsx'
import { AuthorPageNotificationProvider } from './providers/AuthorPageNotificationProvider'
import { getDisplayLanguageId, useDisplayTranslation } from './utils/displayLanguage'
import { getStoryLanguageId } from './utils/storyLanguage'
import { getCountryFeature, isCountryPolicyEnabled, loadCountrySettings } from './utils/countrySettings'
import './i18n/appTranslations'
import Footer from './components/Footer'
import WorkMaintenanceGuard from './components/common/WorkMaintenanceGuard'
import CountryGameAccessGuard from './components/common/CountryGameAccessGuard'
import AuthorPageFooterShell from './components/AuthorPageFooterShell'
import ShadowStudioShell from './components/author/ShadowStudioShell'
import ForYou from './pages/ForYou'
import MangaPage from './pages/MangaPage'
import ChatStoryHomePage from './pages/ChatStoryHomePage'
import Library from './pages/Library'
import ManageLibraryPage from './pages/ManageLibraryPage'
import ShopPage from './pages/ShopPage'
import ReaderStorePage from './pages/ReaderStorePage'
import WalletPage from './pages/WalletPage'
import WalletOrderHistoryPage from './pages/WalletOrderHistoryPage'
import EventPage from './pages/EventPage'
import ProfilePage from './pages/ProfilePage'
import EditProfilePage from './pages/EditProfilePage'
import EditProfileLinksPage from './pages/EditProfileLinksPage'
import ProfileFollowListPage from './pages/ProfileFollowListPage'
import StoryDetailPage from './pages/StoryDetailPage'
import RatingPage from './pages/RatingPage'
import ReactionPage from './pages/ReactionPage'
import LoginPage from './pages/Auth/LoginPage'
import RegisterPage from './pages/Auth/RegisterPage'
import Me from './pages/Me/Me'
import { ReferralRoute } from './providers/ReferralRuntime.jsx'
import ReferralWelcomeGiftHost from './components/referral/ReferralWelcomeGiftHost.jsx'
import CreateAuthorPage from './pages/Author/CreateAuthorPage'
import AuthorDashboardPage from './pages/Author/AuthorDashboardPage'
import AuthorProfilePage from './pages/Author/AuthorProfilePage'
import CreateStoryPage from './pages/Author/CreateStoryPage'
import StoryTitleGuidePage from './pages/Author/StoryTitleGuidePage'
import ChatStoryCharactersPage from './pages/Author/ChatStoryCharactersPage'
import ShadowGalleryPage from './pages/Author/ShadowGalleryPage'
import ChatStoryCharacterProfilePage from './pages/Author/ChatStoryCharacterProfilePage'
import ChatStoryEditorPage from './pages/Author/ChatStoryEditorPage'
import StoryManagerPage from './pages/Author/StoryManagerPage'
import EpisodeEditorPage from './pages/Author/EpisodeEditorPage'
import PublishEpisodePage from './pages/Author/PublishEpisodePage'
import EpisodePreviewPage from './pages/Author/EpisodePreviewPage'
import ForgotPasswordPage from './pages/Auth/ForgotPasswordPage'
import ResetPasswordPage from './pages/Auth/ResetPasswordPage'
import TopAuthorsPage from './pages/Author/TopAuthorsPage'
import DiscoverSearchPage from './pages/DiscoverSearchPage'
import Search from './pages/Search'
import ReaderPage from './pages/ReaderPage'
import AuthorIncomePage from './pages/Author/AuthorIncomePage'
import AuthorDiamondPage from './pages/Author/AuthorDiamondPage'
import AuthorGiftPage from './pages/Author/AuthorGiftPage'
import AuthorPaymentMethodPage from './pages/Author/AuthorPaymentMethodPage'
import AuthorBenefitsPage from './pages/Author/AuthorBenefitsPage'
import AuthorAutoPostPage from './components/author-posts/AuthorAutoPostPage'
import AuthorAutoPostFacebookCallback from './components/author-posts/AuthorAutoPostFacebookCallback'
import AuthorQuestPage from './pages/Author/AuthorQuestPage'
import AuthorPublicPage from './pages/Author/AuthorPublicPage'
import RankingPage from './pages/RankingPage'
import TaskCenterPage from './pages/TaskCenterPage'
import TaskHistoryPage from './pages/TaskHistoryPage'
import AuthorTrashPage from './pages/Author/AuthorTrashPage'
import NotificationPage from './pages/NotificationPage'
import AdvertisementPopup from './components/AdvertisementPopup'
import SmartPlacementAdvertisement from './components/advertisements/SmartPlacementAdvertisement'
import { observePromoRoute, canShowMeAd } from './services/advertisements/placementAdSequence'
import ShadowSplashScreen from './components/ShadowSplashScreen'
import PublishBlockedWarningPage from './pages/Author/PublishBlockedWarningPage'
import InboxPage from './pages/InboxPage'
import AuthorCommentProtectionPage from './pages/Author/AuthorCommentProtectionPage'
import TermsPoliciesPage from './pages/Auth/TermsPoliciesPage'
import PrivacyPolicyPage from './pages/Auth/PrivacyPolicyPage'
import VisitorTracker from './components/VisitorTracker'
import AuthorPageEditDetailsPage from './pages/Author/AuthorPageEditDetailsPage'
import PremiumPage from './pages/Me/PremiumPage'
import AuthorInsightsPage from "./pages/Author/AuthorInsightsPage";
import AuthorStoriesPage from './pages/Author/AuthorStoriesPage'
import StoryNotificationsPage from './pages/Author/StoryNotificationsPage'
import StoryDescriptionGuidePage from './pages/Author/StoryDescriptionGuidePage'
import StoryPerformancePage from './pages/Author/StoryPerformancePage'
import AuthorHiddenCommentsPage from './pages/Author/AuthorHiddenCommentsPage'
import AuthorBlockedReadersPage from './pages/Author/AuthorBlockedReadersPage'
import AuthorModerationHistoryPage from './pages/Author/AuthorModerationHistoryPage'
import UpdateTodayPage from './pages/UpdateTodayPage'
import AuthorIncomeOldPage from './pages/Author/AuthorIncomeOldPage'
import AuthorStoryPayoutStatusPage from './pages/Author/AuthorStoryPayoutStatusPage'
import AuthorRecentEarningsPage from './pages/Author/AuthorRecentEarningsPage'
import AuthorTopSupportersPage from './pages/Author/AuthorTopSupportersPage'
import AuthorMonthlyEarningsPage from './pages/Author/AuthorMonthlyEarningsPage'
import { syncReaderOneSignalIdentity } from './services/readerOneSignal.service'
import { AuthorMenuNavigationGuard } from './utils/authorMenuNavigation'
import MemberContentGate from './components/security/MemberContentGate.jsx'


const AuthorAdsCampaignDetailPage = lazy(() => import('./pages/Author/AuthorAdsCampaignDetailPage'))
const AuthorAdsProductEditorPage = lazy(() => import('./pages/Author/AuthorAdsProductEditorPage'))
const GamePage = lazy(() => import('./pages/Me/GamePage'))
const MyFramePage = lazy(() => import('./pages/MyFramePage'))
const AppPage = lazy(() => import('./pages/Me/AppPage'))
const AppAccessGuard = lazy(() => import('./pages/Me/AppAccessGuard'))
const ShadowStudioPage = lazy(() => import('./pages/Studio/ShadowStudioPage'))
const EnhanceLocalPage = lazy(() => import('./pages/Enhance/EnhanceLocalPage'))
const CVBuilderPage = lazy(() => import('./pages/CVBuilder/CVBuilderPage'))
const ShadowFXPage = lazy(() => import('./pages/FX/ShadowFXPage'))
const PicToArtPage = lazy(() => import('./pages/PicToArt/PicToArtPage'))
const QRBarcodePage = lazy(() => import('./pages/QR/QRBarcodePage'))
const ShadowDocsWorkspace = lazy(() => import('./pages/Docs/ShadowDocsWorkspace'))
const SpinPage = lazy(() => import('./pages/Me/SpinPage'))
const DailySpinPage = lazy(() => import('./pages/DailySpinPage'))
const TopNovelPage = lazy(() => import('./pages/TopNovelPage'))
const ShadowMallProductDetailPage = lazy(() => import('./pages/Shop/ShadowMallProductDetailPage'))
const ShadowMallCartPage = lazy(() => import('./pages/Shop/ShadowMallCartPage'))
const ShadowMallOrderHistoryPage = lazy(() => import('./pages/Shop/ShadowMallOrderHistoryPage'))
const ShadowMallWishlistPage = lazy(() => import('./pages/Shop/ShadowMallWishlistPage'))
const ShadowMallCheckoutPage = lazy(() => import('./pages/Shop/ShadowMallCheckoutPage'))
const ShadowMallPaymentPage = lazy(() => import('./pages/Shop/ShadowMallPaymentPage'))
const ShadowMallSectionPage = lazy(() => import('./pages/Shop/ShadowMallSectionPage'))
const ShadowMallNewBooksPage = lazy(() => import('./pages/Shop/ShadowMallNewBooksPage'))
const ShadowMallSearchPage = lazy(() => import('./pages/Shop/ShadowMallSearchPage'))
const ShadowMallDiscountBooksPage = lazy(() => import('./pages/Shop/ShadowMallDiscountBooksPage'))
const ShadowMallSecondHandPage = lazy(() => import('./pages/Shop/ShadowMallSecondHandPage'))
const ShadowMallBestSellerPage = lazy(() => import('./pages/Shop/ShadowMallBestSellerPage'))
const ShadowMallRecentlySoldOutPage = lazy(() => import('./pages/Shop/ShadowMallRecentlySoldOutPage'))
const ShadowMallPreOrderPage = lazy(() => import('./pages/Shop/ShadowMallPreOrderPage'))
const StoryBulkDownloadPage = lazy(() => import('./pages/StoryBulkDownloadPage'))
const LibraryCollectionPage = lazy(() => import('./pages/LibraryCollectionPage'))
const DiscoverPdfReaderPage = lazy(() => import('./pages/LibraryCollectionPage').then((module) => ({ default: module.DiscoverPdfReaderPage })))
const DailyPicksPage = lazy(() => import('./pages/DailyPicksPage'))
const WriterWednesdayEventPage = lazy(() => import('./pages/Event/WriterWednesdayEventPage'))
const ShadowReadEventPage = lazy(() => import('./pages/Event/ShadowReadEventPage'))
const ShadowReadEventRewardsPage = lazy(() => import('./pages/Event/ShadowReadEventRewardsPage'))
const AuthorDaily50EventPage = lazy(() => import('./pages/Event/AuthorDaily50EventPage'))
const AuthorDaily80EventPage = lazy(() => import('./pages/Event/AuthorDaily80EventPage'))
const Author49DayEventPage = lazy(() => import('./pages/Event/Author49DayEventPage'))
const YouMightLikePage = lazy(() => import('./pages/YouMightLikePage'))
const ShortCompletedPage = lazy(() => import('./pages/ShortCompletedPage'))
const MusicPage = lazy(() => import('./pages/MusicPage'))
const GenresPage = lazy(() => import('./pages/GenresPage'))
const ReaderStorySettingPage = lazy(() => import('./pages/ReaderStorySettingPage'))
const RomanceGenrePage = lazy(() => import('./pages/Genre/RomanceGenrePage'))
const GenreStoriesPage = lazy(() => import('./pages/Genre/GenreStoriesPage'))
const FantasyGenrePage = lazy(() => import('./pages/Genre/FantasyGenrePage'))
const ActionGenrePage = lazy(() => import('./pages/Genre/ActionGenrePage'))
const ComedyGenrePage = lazy(() => import('./pages/Genre/ComedyGenrePage'))
const AdventureGenrePage = lazy(() => import('./pages/Genre/AdventureGenrePage'))
const SchoolLifeGenrePage = lazy(() => import('./pages/Genre/SchoolLifeGenrePage'))
const HistoricalGenrePage = lazy(() => import('./pages/Genre/HistoricalGenrePage'))
const MysteryGenrePage = lazy(() => import('./pages/Genre/MysteryGenrePage'))
const HorrorGenrePage = lazy(() => import('./pages/Genre/HorrorGenrePage'))
const LGBTQGenrePage = lazy(() => import('./pages/Genre/LGBTQGenrePage'))
const SciFiGenrePage = lazy(() => import('./pages/Genre/SciFiGenrePage'))
const DramaGenrePage = lazy(() => import('./pages/Genre/DramaGenrePage'))
const ThrillerGenrePage = lazy(() => import('./pages/Genre/ThrillerGenrePage'))
const SystemGenrePage = lazy(() => import('./pages/Genre/SystemGenrePage'))
const IsekaiGenrePage = lazy(() => import('./pages/Genre/IsekaiGenrePage'))
const SupernaturalGenrePage = lazy(() => import('./pages/Genre/SupernaturalGenrePage'))
const MartialArtsGenrePage = lazy(() => import('./pages/Genre/MartialArtsGenrePage'))
const RevengeGenrePage = lazy(() => import('./pages/Genre/RevengeGenrePage'))
const CEOGenrePage = lazy(() => import('./pages/Genre/CEOGenrePage'))
const SlowBurnGenrePage = lazy(() => import('./pages/Genre/SlowBurnGenrePage'))
const EnemiesToLoversGenrePage = lazy(() => import('./pages/Genre/EnemiesToLoversGenrePage'))
const TimeTravelGenrePage = lazy(() => import('./pages/Genre/TimeTravelGenrePage'))
const StrongFemaleLeadGenrePage = lazy(() => import('./pages/Genre/StrongFemaleLeadGenrePage'))
const HiddenIdentityGenrePage = lazy(() => import('./pages/Genre/HiddenIdentityGenrePage'))
const RoyaltyGenrePage = lazy(() => import('./pages/Genre/RoyaltyGenrePage'))
const MagicGenrePage = lazy(() => import('./pages/Genre/MagicGenrePage'))
const SecondChanceGenrePage = lazy(() => import('./pages/Genre/SecondChanceGenrePage'))
const ColdMaleLeadGenrePage = lazy(() => import('./pages/Genre/ColdMaleLeadGenrePage'))
const BLGenrePage = lazy(() => import('./pages/Genre/BLGenrePage'))
const GLGenrePage = lazy(() => import('./pages/Genre/GLGenrePage'))
const AuthorStoreManagerPage = lazy(() => import('./pages/Author/AuthorStoreManagerPage'))
const AuthorPreOrderPage = lazy(() => import('./pages/Author/AuthorPreOrderPage'))
const AuthorCharacterRegistrationPage = lazy(() => import('./pages/Author/AuthorCharacterRegistrationPage'))
const CharacterRegistrationMenuPage = lazy(() => import('./pages/Author/CharacterRegistrationMenuPage'))
const CharacterDetailPage = lazy(() => import('./pages/Event/CharacterDetailPage'))
const CharacterRelationshipsPage = lazy(() => import('./pages/Author/CharacterRelationshipsPage'))
const CharacterStructureEditorPage = lazy(() => import('./pages/Author/CharacterStructureEditorPage'))
const CharacterRelationshipLabelsPage = lazy(() => import('./pages/Author/CharacterRelationshipLabelsPage'))
const ReaderCharacterStructurePage = lazy(() => import('./pages/Event/ReaderCharacterStructurePage'))
const AuthorPreOrderCreatePage = lazy(() => import('./pages/Author/AuthorPreOrderCreatePage'))
const AuthorPreOrderRecordPage = lazy(() => import('./pages/Author/AuthorPreOrderRecordPage'))
const AuthorPreOrderOrdersPage = lazy(() => import('./pages/Author/AuthorPreOrderOrdersPage'))
const AuthorStoreWithdrawalDetailsPage = lazy(() => import('./pages/Author/AuthorStoreWithdrawalDetailsPage'))
const AuthorStorePendingBalancePage = lazy(() => import('./pages/Author/AuthorStorePendingBalancePage'))
const AuthorEditPage = lazy(() => import('./pages/Author/AuthorEditPage'))
const AuthorPageDashboardPage = lazy(() => import('./pages/Author/AuthorPageDashboardPage'))
const AuthorCoverLibraryPage = lazy(() => import('./pages/Author/AuthorCoverLibraryPage'))
const AuthorProfilePhotoLibraryPage = lazy(() => import('./pages/Author/AuthorProfilePhotoLibraryPage'))
const AuthorAdsPage = lazy(() => import('./pages/Author/AuthorAdsPage'))
const AuthorAdsLandingPage = lazy(() => import('./pages/Author/AuthorAdsLandingPage'))
const AuthorAdsBoostContentPage = lazy(() => import('./pages/Author/AuthorAdsBoostContentPage'))
const AuthorAdsStoryEditorPage = lazy(() => import('./pages/Author/AuthorAdsStoryEditorPage'))
const AuthorPostsContentLibraryPage = lazy(() =>
  import('./pages/Author/AuthorPostsContentLibraryPage')
)
const AuthorPageNotificationsPage = lazy(() => import('./pages/Author/AuthorPageNotificationsPage'))
const AuthorPageSettingsPage = lazy(() => import('./pages/Author/AuthorPageSettingsPage'))
const AuthorProfileSettingsPage = lazy(() => import('./pages/Author/AuthorProfileSettingsPage'))
const AuthorProfileNotificationSettingsPage = lazy(() => import('./pages/Author/AuthorProfileNotificationSettingsPage'))
const AuthorCartPage = lazy(() => import('./pages/Author/AuthorCartPage'))
const ReaderMallCartPage = lazy(() => import('./pages/ReaderMallCartPage'))
const AuthorCheckoutPage = lazy(() => import('./pages/Author/AuthorCheckoutPage'))
const AuthorOrderHistoryPage = lazy(() => import('./pages/Author/AuthorOrderHistoryPage'))
const AuthorStoreProductDetailPage = lazy(() => import('./pages/Author/AuthorStoreProductDetailPage'))
const AuthorStoreCategoryPage = lazy(() => import('./pages/Author/AuthorStoreCategoryPage'))
const AuthorPageFinancePage = lazy(() => import('./pages/Author/AuthorPageFinancePage'))
const AuthorPageIncomePage = lazy(() => import('./pages/Author/AuthorPageIncomePage'))
const AuthorPageWithdrawalPage = lazy(() => import('./pages/Author/AuthorPageWithdrawalPage'))
const ShadowMallPurchasePage = lazy(() => import('./pages/Shop/ShadowMallPurchasePage'))
const BinancePayPage = lazy(() => import('./pages/BinancePayPage'))
const ReaderAdminMailPage = lazy(() => import('./pages/Shop/ReaderAdminMailPage'))
const DiscoverPage = lazy(() => import('./pages/DiscoverPage'))
const ShadowAcademyPage = lazy(() => import('./pages/ShadowAcademyPage'))
const AuthorAdsPostEditorPage = lazy(() => import('./pages/Author/AuthorAdsPostEditorPage'))
const ReaderPostCreatePage = lazy(() =>
  import('./pages/ReaderPosts/ReaderPostCreatePage')
)
const AuthorPostInsightsPage = lazy(() =>
  import('./pages/Author/AuthorPostInsightsPage')
)
const ReaderPostReviewPage = lazy(() =>
  import('./pages/ReaderPosts/ReaderPostReviewPage')
)

const ReaderPostDetailPage = lazy(() =>
  import('./pages/ReaderPosts/ReaderPostDetailPage')
)

const AuthorPostDetailPage = lazy(() =>
  import('./pages/AuthorPosts/AuthorPostDetailPage')
)

const ReaderDiscoverPeoplePage = lazy(() =>
  import('./pages/ReaderProfiles/ReaderDiscoverPeoplePage')
)
const ProfileQrEntry = lazy(() => import('./pages/Shared/ProfileQrEntry'))
const ReaderSettingsPage = lazy(() =>
  import('./pages/ReaderProfiles/ReaderSettingsPage')
)
const ReaderMessagesRepliesSettingsPage = lazy(() =>
  import('./pages/ReaderProfiles/ReaderMessagesRepliesSettingsPage')
)

const ReaderCommentSettingsPage = lazy(() =>
  import('./pages/ReaderProfiles/ReaderCommentSettingsPage')
)

const ReaderManageCommentsPage = lazy(() =>
  import('./pages/ReaderProfiles/ReaderManageCommentsPage')
)

const ReaderBlockedAccountsPage = lazy(() =>
  import('./pages/ReaderProfiles/ReaderBlockedAccountsPage')
)
const ReaderHiddenWordsPage = lazy(() =>
  import('./pages/ReaderProfiles/ReaderHiddenWordsPage')
)

const ReaderRestrictedReadersPage = lazy(() =>
  import('./pages/ReaderProfiles/ReaderRestrictedReadersPage')
)

const ReaderManageRestrictedPage = lazy(() =>
  import('./pages/ReaderProfiles/ReaderManageRestrictedPage')
)

const ReaderTagsMentionsPage = lazy(() =>
  import('./pages/ReaderProfiles/ReaderTagsMentionsPage')
)
const ReaderPendingTagsPage = lazy(() =>
  import('./pages/ReaderProfiles/ReaderPendingTagsPage')
)
const ReaderProfilePhotoLibraryPage = lazy(() =>
  import('./pages/ReaderProfiles/ReaderProfilePhotoLibraryPage')
)

const ReaderAccountPrivacyPage = lazy(() =>
  import('./pages/ReaderProfiles/ReaderAccountPrivacyPage')
)
const ReaderLanguagePage = lazy(() =>
  import('./pages/ReaderProfiles/ReaderLanguagePage')
)
const ReaderAccessibilityPage = lazy(() =>
  import('./pages/ReaderProfiles/ReaderAccessibilityPage')
)

const ReaderActivityHistoryPage = lazy(() =>
  import('./pages/ReaderProfiles/ReaderActivityHistoryPage')
)
const ReaderReadingSummaryPage = lazy(() =>
  import('./pages/ReaderProfiles/ReaderReadingSummaryPage')
)

const ReaderAccountSecurityPage = lazy(() =>
  import('./pages/ReaderProfiles/ReaderAccountSecurityPage')
)

const ReaderLoginDevicesPage = lazy(() =>
  import('./pages/ReaderProfiles/ReaderLoginDevicesPage')
)

const ReaderSecuritySettingsPage = lazy(() =>
  import('./pages/ReaderProfiles/ReaderSecuritySettingsPage')
)

const ReaderChangePasswordPage = lazy(() =>
  import('./pages/ReaderProfiles/ReaderChangePasswordPage')
)

const ReaderChangeEmailPage = lazy(() =>
  import('./pages/ReaderProfiles/ReaderChangeEmailPage')
)

const AuthorPageOptionsPage = lazy(() => import('./pages/Author/AuthorPageOptionsPage'))
const AuthorPageTransparencyPage = lazy(() => import('./pages/Author/AuthorPageTransparencyPage'))
const AuthorReaderPageOptionsPage = lazy(() => import('./pages/Author/AuthorReaderPageOptionsPage'))
const AuthorPageSearchPage = lazy(() => import('./pages/Author/AuthorPageSearchPage'))
const AuthorFollowersPage = lazy(() => import('./pages/Author/AuthorFollowersPage'))
const AuthorTopFansPage = lazy(() => import('./pages/Author/AuthorTopFansPage'))
const NewArrivalsPage = lazy(() => import('./pages/NewArrivalsPage'))
const ShadowExclusivePage = lazy(() => import('./pages/ShadowExclusivePage'))
const CompletedPage = lazy(() => import('./pages/CompletedPage'))
const MostReadThisWeekPage = lazy(() => import('./pages/MostReadThisWeekPage'))
const GiftGuidePage = lazy(() => import('./pages/GiftGuidePage'))
const StoryTopFansPage = lazy(() => import('./pages/StoryTopFansPage'))
const TopFansGuidePage = lazy(() => import('./pages/TopFansGuidePage'))
const EpisodeReactionsPage = lazy(() => import('./pages/EpisodeReactionsPage'))
const FastStudioPage = lazy(() => import('./pages/FastStudioPage'))
const FastReelsPage = lazy(() => import('./pages/FastReelsPage'))
const FastCreateVideoPage = lazy(() => import('./pages/FastCreateVideoPage'))
const AuthorReelAddPage = lazy(() => import('./pages/Author/AuthorReelAddPage'))
const AuthorShadowStudioPage = lazy(() =>
  import('./pages/Author/AuthorShadowStudioPage')
)
const AuthorStudioDashboardPage = lazy(() => import('./pages/Author/AuthorStudioDashboardPage'))
const AuthorStudioMePage = lazy(() => import('./pages/Author/AuthorStudioMePage'))
const AuthorStudioCommunityPage = lazy(() => import('./pages/Author/AuthorStudioCommunityPage'))
const AuthorStudioLibraryPage = lazy(() => import('./pages/Author/AuthorStudioLibraryPage'))
const AuthorStudioPlaylistsPage = lazy(() => import('./pages/Author/AuthorStudioPlaylistsPage'))
const AuthorStudioArchivePage = lazy(() => import('./pages/Author/AuthorStudioArchivePage'))
const AuthorStudioUnavailablePage = lazy(() => import('./pages/Author/AuthorStudioUnavailablePage'))
const AuthorStudioTrashPage = lazy(() => import('./pages/Author/AuthorStudioTrashPage'))
const AuthorStudioAnalyticsPage = lazy(() => import('./pages/Author/AuthorStudioAnalyticsPage'))
const AuthorStudioVideoAnalyticsPage = lazy(() => import('./pages/Author/AuthorStudioVideoAnalyticsPage'))
const AuthorStudioRankingPage = lazy(() => import('./pages/Author/AuthorStudioRankingPage'))
const AuthorStudioNotificationsPage = lazy(() => import('./pages/Author/AuthorStudioNotificationsPage'))
const ReportPage = lazy(() => import('./pages/ReportPage'))
const MeCommentsPage = lazy(() => import('./pages/Me/MeCommentsPage'))
const EarningsPage = lazy(() => import('./pages/Me/EarningsPage.jsx'))
const EpisodeEchoesPage = lazy(() => import('./pages/EpisodeEchoesPage'))
const SocialInteractionUsersPage = lazy(() =>
  import('./pages/SocialInteractionUsersPage')
)
const ReceivedEchoesPage = lazy(() =>
  import('./pages/ReceivedEchoesPage')
)
const CreateAuthorStoryPage = lazy(() => import('./pages/Author/CreateAuthorStoryPage'))
const CreateReaderStoryPage = lazy(() => import('./pages/ReaderStories/CreateReaderStoryPage'))
const SavedPostsPage = lazy(() => import('./pages/Me/SavedPostsPage'))
const AboutUsPage = lazy(() => import('./pages/Me/AboutUsPage'))
const HelpCenterPage = lazy(() => import('./pages/Me/HelpCenterPage'))
const FeedbackSupportPage = lazy(() => import('./pages/Me/FeedbackSupportPage'))
const ReaderSupportChatPage = lazy(() => import('./pages/Me/ReaderSupportChatPage'))
const ChatInboxShellPage = lazy(() => import('./pages/Chat/ChatInboxShellPage'))
const ArchivedChatPage = lazy(() => import('./pages/Chat/ArchivedChatPage'))
const ChatRoomPage = lazy(() => import('./pages/Chat/ChatRoomPage'))
const ChatInfoPage = lazy(() => import('./pages/Chat/ChatInfoPage'))
const AuthorPageInviteFriendsPage = lazy(() => import('./pages/Author/AuthorPageInviteFriendsPage'))
const AuthorPageHelpPage = lazy(() => import('./pages/Author/AuthorPageHelpPage'))
const AuthorChatInboxShellPage = lazy(() => import('./pages/AuthorChat/AuthorChatInboxShellPage'))
const AuthorArchivedChatPage = lazy(() => import('./pages/AuthorChat/AuthorArchivedChatPage'))
const AuthorChatRoomPage = lazy(() => import('./pages/AuthorChat/AuthorChatRoomPage'))
const AuthorChatInfoPage = lazy(() => import('./pages/AuthorChat/AuthorChatInfoPage'))
const AuthorPostCommentFocusPage = lazy(() => import('./pages/AuthorChat/AuthorPostCommentFocusPage'))
const AuthorPostActivityPage = lazy(() => import('./pages/Author/AuthorPostActivityPage'))
const PicToArtCreationsPage = lazy(() => import('./pages/PicToArt/PicToArtCreationsPage'))
const InstallPage = lazy(() => import('./pages/Install/InstallPage'))

function ComingSoon({ titleKey }) {
  const { t } = useDisplayTranslation()

  return (
    <div className="min-h-screen bg-[var(--shadow-bg-page)] px-4 pb-[110px] pt-10">
      <div className="mx-auto max-w-[560px] rounded-[24px] bg-[var(--shadow-bg-surface)] p-6 text-center shadow-sm ring-1 ring-[var(--shadow-border)]">
        <h1 className="text-[22px] font-extrabold text-[var(--shadow-text-primary)]">
          {t(`app.routes.${titleKey}`)}
        </h1>
        <p className="mt-2 text-[13px] leading-6 text-[var(--shadow-text-tertiary)]">
          {t('app.comingSoonDescription')}
        </p>
      </div>
    </div>
  )
}

function PageLoading() {
  const { t } = useDisplayTranslation()

  return (
    <div className="min-h-screen bg-[var(--shadow-bg-page)] px-4 pt-16">
      <div className="mx-auto max-w-[420px] rounded-[24px] bg-[var(--shadow-bg-surface)] p-6 text-center shadow-sm ring-1 ring-[var(--shadow-border)]">
        <div className="mx-auto mb-3 h-8 w-8 animate-spin rounded-full border-4 border-[var(--shadow-border)] border-t-[var(--shadow-text-primary)]" />
        <div className="text-[14px] font-extrabold text-[var(--shadow-text-primary)]">
          {t('app.loading')}
        </div>
      </div>
    </div>
  )
}

function LazyPage({ children }) {
  return <Suspense fallback={<PageLoading />}>{children}</Suspense>
}

function CountryLocalAppGuard({ children }) {
    const [status, setStatus] = useState('allowed')
  const [retry, setRetry] = useState(0)

  useEffect(() => {
    let active = true
    setStatus('allowed')
    loadCountrySettings({ force: retry > 0 }).then(settings => {
      if (!active) return
      if (!isCountryPolicyEnabled(settings)) {
        setStatus('allowed')
        return
      }
      const allowed = settings?.countryVerified === true
        ? getCountryFeature(settings, 'app', null)
        : null
      setStatus(allowed === true ? 'allowed' : allowed === false ? 'blocked' : 'unavailable')
    }).catch(() => {
      if (active) setStatus('allowed')
    })
    return () => { active = false }
  }, [retry])

  if (status === 'allowed') return children

  const messages = {
    km: ['កំពុងពិនិត្យសិទ្ធិចូល App…', 'App មិនអាចប្រើក្នុងប្រទេសរបស់អ្នកបានទេ។', 'មិនអាចពិនិត្យសិទ្ធិចូល App បានទេ។', 'ព្យាយាមម្ដងទៀត', 'ត្រឡប់ទៅ Me'],
    en: ['Checking app access…', 'App is unavailable in your country.', 'Cannot check app access.', 'Retry', 'Back to Me'],
    zh: ['正在检查应用访问权限…', '此应用在您所在的国家不可用。', '无法检查应用访问权限。', '重试', '返回个人页面'],
    ja: ['アプリのアクセス権を確認中…', 'この国ではアプリを利用できません。', 'アクセス権を確認できません。', '再試行', 'マイページに戻る'],
    ko: ['앱 접근 권한 확인 중…', '이 국가에서는 앱을 사용할 수 없습니다.', '앱 접근 권한을 확인할 수 없습니다.', '다시 시도', '내 페이지로 돌아가기'],
  }
  const labels = messages[getDisplayLanguageId()] || messages.en

  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-[#fafafa] px-5 text-center text-[#111827] dark:bg-[#0d0f16] dark:text-white">
      <p role="status" className="text-sm">
        {status === 'checking' ? labels[0] : status === 'blocked' ? labels[1] : labels[2]}
      </p>
      {status === 'unavailable' && (
        <button type="button" onClick={() => setRetry(value => value + 1)} className="rounded-xl bg-[#4f46e5] px-5 py-3 text-sm font-semibold text-white">
          {labels[3]}
        </button>
      )}
      <a href="/me" className="rounded-xl border border-gray-300 px-5 py-3 text-sm font-semibold">
        {labels[4]}
      </a>
    </div>
  )
}

function SeoMemberRoute({ children }) {
  if (
    import.meta.env.VITE_SHADOW_MEMBER_CONTENT_PROTECTION_ENABLED !== 'true'
  ) {
    return children
  }

  return (
    <MemberContentGate>
      {children}
    </MemberContentGate>
  )
}

function AppShell() {
  const location = useLocation()
  const [promoRoute, setPromoRoute] = useState(() => ({
    path: location.pathname,
    allowed: observePromoRoute(location.pathname),
  }))
  useEffect(() => {
    setPromoRoute({
      path: location.pathname,
      allowed: observePromoRoute(location.pathname),
    })
  }, [location.pathname])
  useAuthorThemeScope(location.pathname)
  const readerNavPaths = [
  '/profile',
  '/profile/photo-library',
  '/store',
  '/reader-mall',
  '/chat',
  '/library',
  '/me',
]

const isReaderNav =
  location.pathname === '/fast' ||
  readerNavPaths.some(
    path =>
      location.pathname === path ||
      location.pathname.startsWith(`${path}/`)
  )

useEffect(() => {
  document.documentElement.classList.toggle(
    'reader-black-nav',
    isReaderNav
  )

  return () => {
    document.documentElement.classList.remove('reader-black-nav')
  }
}, [isReaderNav])
  const skipOnboardingAdsRef = useRef(
  location.pathname === '/me' &&
  new URLSearchParams(location.search).get('language') === 'story'
)

  if (hasPendingStoryLanguageOnboarding()) {
    skipOnboardingAdsRef.current = true
  }
    useEffect(() => {
    const sync = () => { void syncReaderOneSignalIdentity().catch(() => {}) }
    sync()
    window.addEventListener('focus', sync)
    window.addEventListener('storage', sync)
    return () => ['focus', 'storage'].forEach(name => window.removeEventListener(name, sync))
  }, [location.pathname])
    const [homeSlideLanguage, setHomeSlideLanguage] = useState(() => getStoryLanguageId())

  useEffect(() => {
    const syncLanguage = () => setHomeSlideLanguage(getStoryLanguageId())

    window.addEventListener('shadow:story-language-initialized', syncLanguage)
    window.addEventListener('storage', syncLanguage)
    window.addEventListener('pageshow', syncLanguage)

    return () => {
      window.removeEventListener('shadow:story-language-initialized', syncLanguage)
      window.removeEventListener('storage', syncLanguage)
      window.removeEventListener('pageshow', syncLanguage)
    }
  }, [])

  const homeSlideSectionKey = homeSlideLanguage === 'km'
    ? 'home_top_slider'
    : `home_top_slider_${homeSlideLanguage}`

  const backgroundLocation =
    location.state?.backgroundLocation?.pathname === '/discover'
      ? location.state.backgroundLocation
      : null
  const [adStep, setAdStep] = useState('splash')
  const [showShadowSplash, setShowShadowSplash] = useState(
  location.pathname === '/' && sessionStorage.getItem('shadow_splash_shown') !== '1'
)
useEffect(() => {
  if (showShadowSplash) sessionStorage.setItem('shadow_splash_shown', '1')
}, [showShadowSplash])
const finishShadowSplash = useCallback(() => setShowShadowSplash(false), [])
  const hideFooterPaths = [
    '/terms',
    '/privacy-policy',
    '/author/agreement',
    '/login',
    '/register',
    '/forgot-password',
    '/reset-password',
    '/shop',
    '/wallet',
    '/wallet/orders',
    '/profile',
    '/library',
    '/fast',
    '/chat',
    '/support-chat',
    '/event',
    '/event/shadow-read',
    '/event/shadow-read/rewards',
    '/event/writer-wednesday',
    '/event/daily-author-boost',
    '/event/daily-author-80-boost',
    '/author/create',
    '/author/reel/add',
    '/author/dashboard',
    '/author/profile',
    '/author/insights',
    '/author/income',
    '/author/payout-status',
    '/author/recent-earnings',
    '/author/top-supporters',
    '/author/monthly-earnings',
    '/author/diamonds',
    '/author/gifts',
    '/author/payment-method',
    '/author/benefits',
    '/author/quest',
    '/author/create-story',
    '/authors/top',
    '/search',
    '/discover/search',
    '/shadow-ai',
    '/notifications',
    '/update-today',
    '/daily-picks',
    '/new-arrivals',
    '/you-might-like',
    '/short-completed',
    '/tasks',
    '/tasks/spin',
    '/tasks/history',
    '/author/trash',
    '/comments',
    '/saved-posts',
    '/game',
    '/my-frame',
    '/app',
    '/apps/shadow-studio',
    '/apps/shadow-docs',
    '/apps/shadow-fx',
    '/apps/enhance-local',
    '/apps/cv-builder',
    '/reader/post/create',
    '/reader/post/review',
    '/author/comment-protection',
    '/author/comment-protection/hidden-comments',
    '/author/comment-protection/blocked-readers',
    '/author/comment-protection/moderation-history',
    '/author/page-settings',
    '/author/profile-settings',
    '/author/profile-settings/notifications',
    '/author/page-options',
    '/author/page-qr',
    '/author/page/edit',
    '/author/page/posts',
    '/author/edit-page',
    '/author/cart',
    '/author/checkout',
    '/author/orders',
    '/most-read-this-week',
    '/gift-guide',
    '/premium',
    '/shadow-exclusive',
    '/about',
    '/help',
    '/feedback',
    '/author/stories',
    '/reader/story/create',
    '/author/notifications',
    '/genre/romance/latest',
    '/genre/romance/updates',
    '/genre/romance/completed',
    '/store',
    '/music',
    '/author/earnings',
    '/library/manage',
    '/apps/pic-to-art',
    '/apps/pic-to-art/creations',
    '/install',
  ]

  const isMeLibrary = location.pathname === '/library' &&
  new URLSearchParams(location.search).get('source') === 'me'

  const shouldHideFooter =
  /^\/seller(?:\/|$)/i.test(location.pathname) ||
  location.pathname === '/me/earnings' ||
  location.pathname.startsWith('/me/referral') ||
  hideFooterPaths.includes(location.pathname) ||
  location.pathname === '/author/auto-post' ||
  location.pathname.startsWith('/author/auto-post/') ||
  location.pathname.startsWith('/story/') ||
  location.pathname.startsWith('/event/characters/') ||
    location.pathname.startsWith('/event/character-relationships/') ||
/^\/genre\/[^/]+\/(latest|updates|completed)$/.test(location.pathname) ||
  location.pathname.startsWith('/report/') ||
  location.pathname.startsWith('/reader/post/') ||
  location.pathname.startsWith('/author/post/') ||
  location.pathname.startsWith('/author/story/') ||
  location.pathname.startsWith('/author/reel/studio') ||
  location.pathname === '/author/page' ||
  location.pathname.startsWith('/author/page/') ||
  location.pathname.startsWith('/shop/mall/') ||
  location.pathname.startsWith('/reader-mall/') ||
  location.pathname.startsWith('/profile/') ||
  location.pathname.startsWith('/chat/') ||
  location.pathname.startsWith('/notifications/') ||
  location.pathname.startsWith('/interactions/') ||
  location.pathname.startsWith('/game/') ||
  location.pathname.startsWith('/library/manage/')

const readerToken =
  sessionStorage.getItem('shadow_reader_token') ||
  localStorage.getItem('shadow_reader_token') ||
  ''

const shouldShowOpeningAds =
  Boolean(readerToken) &&
  !skipOnboardingAdsRef.current &&
  !/^\/story\/[^/]+\/episode\/[^/]+\/?$/.test(location.pathname) &&
  location.pathname !== '/login' &&
  location.pathname !== '/register' &&
  location.pathname !== '/forgot-password' &&
  location.pathname !== '/reset-password' &&
  location.pathname !== '/install'

  const shouldShowMeAd =
  location.pathname === '/me' &&
  shouldShowOpeningAds &&
  adStep === 'done' &&
  promoRoute.path === location.pathname &&
  promoRoute.allowed &&
  canShowMeAd(location.pathname)
  return (
    <>
      <VisitorTracker />
        <Routes location={backgroundLocation || location}>
        <Route path="/" element={<ForYou key={homeSlideSectionKey} slideSectionKey={homeSlideSectionKey} onReady={finishShadowSplash} />} />
        <Route path="/manga" element={<MangaPage />} />
        <Route path="/chat-story" element={<ChatStoryHomePage />} />
        <Route
  path="/fast"
  element={
    <LazyPage>
      <FastReelsPage />
    </LazyPage>
  }
/>
        <Route path="/check-in" element={<ComingSoon titleKey="checkIn" />} />
        <Route path="/settings" element={<ComingSoon titleKey="settings" />} />

        <Route
  path="/game"
  element={
    <LazyPage>
      <CountryGameAccessGuard><GamePage /></CountryGameAccessGuard>
    </LazyPage>
  }
/>

          

        <Route path="/store" element={<ReaderStorePage />} />
        <Route path="/reader-mall/cart" element={<LazyPage><ReaderMallCartPage /></LazyPage>} />
        <Route path="/shop" element={<ShopPage />} />
        <Route
          path="/shop/mall/product/:productId"
          element={
            <LazyPage>
              <ShadowMallProductDetailPage />
            </LazyPage>
          }
        />

        <Route
  path="/shadow-exclusive"
  element={
    <LazyPage>
      <ShadowExclusivePage />
    </LazyPage>
  }
/>
        
        <Route
          path="/shop/mall/cart"
          element={
            <LazyPage>
              <ShadowMallCartPage />
            </LazyPage>
          }
        />
        <Route
          path="/shop/mall/checkout"
          element={
            <LazyPage>
              <ShadowMallCheckoutPage />
            </LazyPage>
          }
        />

        <Route
  path="/shop/mall/wishlist"
  element={
    <LazyPage>
      <ShadowMallWishlistPage />
    </LazyPage>
  }
/>
        <Route
          path="/shop/mall/payment"
          element={
            <LazyPage>
              <ShadowMallPaymentPage />
            </LazyPage>
          }
        />

        <Route
  path="/shop/mall/orders"
  element={
    <LazyPage>
      <ShadowMallOrderHistoryPage />
    </LazyPage>
  }
/>

        <Route
  path="/shop/mall/section/:sectionKey"
  element={
    <LazyPage>
      <ShadowMallSectionPage />
    </LazyPage>
  }
/>
        <Route
  path="/shop/mall/new-books"
  element={
    <LazyPage>
      <ShadowMallNewBooksPage />
    </LazyPage>
  }
/>

        <Route
  path="/shop/mall/second-hand"
  element={
    <LazyPage>
      <ShadowMallSecondHandPage />
    </LazyPage>
  }
/>
        <Route
  path="/shop/mall/discount-books"
  element={
    <LazyPage>
      <ShadowMallDiscountBooksPage />
    </LazyPage>
  }
/>

        <Route
  path="/shop/mall/best-seller"
  element={
    <LazyPage>
      <ShadowMallBestSellerPage />
    </LazyPage>
  }
/>

        <Route
  path="/shop/mall/search"
  element={
    <LazyPage>
      <ShadowMallSearchPage />
    </LazyPage>
  }
/>
        <Route
  path="/shop/mall/recently-sold-out"
  element={
    <LazyPage>
      <ShadowMallRecentlySoldOutPage />
    </LazyPage>
  }
/>
        <Route
  path="/shop/mall/pre-order"
  element={
    <LazyPage>
      <ShadowMallPreOrderPage />
    </LazyPage>
  }
/>

        <Route
  path="/update-today"
  element={
    <LazyPage>
      <UpdateTodayPage />
    </LazyPage>
  }
/>

      <Route
  path="/daily-picks"
  element={
    <LazyPage>
      <DailyPicksPage />
    </LazyPage>
  }
/>

<Route
  path="/you-might-like"
  element={
    <LazyPage>
      <YouMightLikePage />
    </LazyPage>
  }
/>

        <Route
  path="/genre/romance"
  element={
    <LazyPage>
      <RomanceGenrePage />
    </LazyPage>
  }
/>

        <Route
  path="/genre/fantasy"
  element={
    <LazyPage>
      <FantasyGenrePage />
    </LazyPage>
  }
/>
        <Route
  path="/genre/action"
  element={
    <LazyPage>
      <ActionGenrePage />
    </LazyPage>
  }
/>
        <Route
  path="/genre/comedy"
  element={
    <LazyPage>
      <ComedyGenrePage />
    </LazyPage>
  }
/>
        <Route
  path="/genre/adventure"
  element={
    <LazyPage>
      <AdventureGenrePage />
    </LazyPage>
  }
/>

        <Route
  path="/genre/school-life"
  element={
    <LazyPage>
      <SchoolLifeGenrePage />
    </LazyPage>
  }
/>

        <Route
  path="/genre/historical"
  element={
    <LazyPage>
      <HistoricalGenrePage />
    </LazyPage>
  }
/>

        <Route
  path="/genre/mystery"
  element={
    <LazyPage>
      <MysteryGenrePage />
    </LazyPage>
  }
/>

        <Route
  path="/genre/horror"
  element={
    <LazyPage>
      <HorrorGenrePage />
    </LazyPage>
  }
/>

<Route
  path="/genre/lgbtq"
  element={
    <LazyPage>
      <LGBTQGenrePage />
    </LazyPage>
  }
/>

        <Route
  path="/genre/sci-fi"
  element={
    <LazyPage>
      <SciFiGenrePage />
    </LazyPage>
  }
/>

        <Route
  path="/genre/drama"
  element={
    <LazyPage>
      <DramaGenrePage />
    </LazyPage>
  }
/>

        <Route
  path="/genre/thriller"
  element={
    <LazyPage>
      <ThrillerGenrePage />
    </LazyPage>
  }
/>


        <Route
  path="/genre/system"
  element={
    <LazyPage>
      <SystemGenrePage />
    </LazyPage>
  }
/>

        <Route
  path="/genre/isekai"
  element={
    <LazyPage>
      <IsekaiGenrePage />
    </LazyPage>
  }
/>

        <Route
  path="/genre/supernatural"
  element={
    <LazyPage>
      <SupernaturalGenrePage />
    </LazyPage>
  }
/>


        <Route
  path="/genre/martial-arts"
  element={
    <LazyPage>
      <MartialArtsGenrePage />
    </LazyPage>
  }
/>

        <Route
  path="/genre/revenge"
  element={
    <LazyPage>
      <RevengeGenrePage />
    </LazyPage>
  }
/>

        <Route
  path="/genre/ceo"
  element={
    <LazyPage>
      <CEOGenrePage />
    </LazyPage>
  }
/>

        <Route
  path="/genre/slow-burn"
  element={
    <LazyPage>
      <SlowBurnGenrePage />
    </LazyPage>
  }
/>

        <Route
  path="/genre/enemies-to-lovers"
  element={
    <LazyPage>
      <EnemiesToLoversGenrePage />
    </LazyPage>
  }
/>

        <Route
  path="/genre/time-travel"
  element={
    <LazyPage>
      <TimeTravelGenrePage />
    </LazyPage>
  }
/>

        <Route
  path="/genre/strong-female-lead"
  element={
    <LazyPage>
      <StrongFemaleLeadGenrePage />
    </LazyPage>
  }
/>
        <Route
  path="/genre/hidden-identity"
  element={
    <LazyPage>
      <HiddenIdentityGenrePage />
    </LazyPage>
  }
/>

        <Route
  path="/genre/royalty"
  element={
    <LazyPage>
      <RoyaltyGenrePage />
    </LazyPage>
  }
/>

        <Route
  path="/genre/magic"
  element={
    <LazyPage>
      <MagicGenrePage />
    </LazyPage>
  }
/>

        <Route
  path="/genre/second-chance"
  element={
    <LazyPage>
      <SecondChanceGenrePage />
    </LazyPage>
  }
/>
        <Route
  path="/genre/cold-male-lead"
  element={
    <LazyPage>
      <ColdMaleLeadGenrePage />
    </LazyPage>
  }
/>

        <Route
  path="/genre/bl"
  element={
    <LazyPage>
      <BLGenrePage />
    </LazyPage>
  }
/>

        <Route
  path="/genre/gl"
  element={
    <LazyPage>
      <GLGenrePage />
    </LazyPage>
  }
/>

        <Route
  path="/genres"
  element={
    <LazyPage>
      <GenresPage />
    </LazyPage>
  }
/>

          <Route
  path="/genres/story-setting"
  element={
    <LazyPage>
      <ReaderStorySettingPage />
    </LazyPage>
  }
/>


        <Route
  path="/top-novel"
  element={
    <LazyPage>
      <TopNovelPage />
    </LazyPage>
  }
/>

<Route
  path="/comments"
  element={
    <LazyPage>
      <MeCommentsPage />
    </LazyPage>
  }
/>

          <Route path="/install" element={
  <LazyPage><InstallPage /></LazyPage>
} />

<Route
  path="/echoes/received"
  element={<LazyPage><ReceivedEchoesPage /></LazyPage>}
/>

  <Route
  path="/profile/settings/account-security/change-email"
  element={<LazyPage><ReaderChangeEmailPage /></LazyPage>}
/>

          <Route
  path="/profile/settings/account-security/devices"
  element={<LazyPage><ReaderLoginDevicesPage /></LazyPage>}
/>

          <Route
  path="/profile/settings/account-security/login-security"
  element={<LazyPage><ReaderSecuritySettingsPage /></LazyPage>}
/>

         <Route
  path="/profile/settings/activity-history"
  element={<LazyPage><ReaderActivityHistoryPage /></LazyPage>}
/>
<Route
  path="/profile/settings/reading-summary"
  element={<LazyPage><ReaderReadingSummaryPage /></LazyPage>}
/>
          <Route
  path="/profile/settings/language"
  element={<LazyPage><ReaderLanguagePage /></LazyPage>}
/>

          <Route
  path="/profile/settings/accessibility"
  element={<LazyPage><ReaderAccessibilityPage /></LazyPage>}
/>
          
          <Route path="/apps/pic-to-art/creations" element={
  <LazyPage><AppAccessGuard appKey="pic-to-art"><PicToArtCreationsPage /></AppAccessGuard></LazyPage>
} />

          <Route path="/short-completed" element={
  <LazyPage><ShortCompletedPage /></LazyPage>
} />

        <Route
  path="/saved-posts"
  element={
    <LazyPage>
      <SavedPostsPage />
    </LazyPage>
  }
/>

        <Route
  path="/author/cart"
  element={
    <LazyPage>
      <AuthorCartPage />
    </LazyPage>
  }
/>

        <Route
  path="/author/checkout"
  element={
    <LazyPage>
      <AuthorCheckoutPage />
    </LazyPage>
  }
/>

        <Route
  path="/author/page/store"
  element={
    <LazyPage>
      <AuthorStoreManagerPage />
    </LazyPage>
  }
/>

<Route
  path="/author/page/pre-order"
  element={<LazyPage><AuthorPreOrderPage /></LazyPage>}
/>

<Route
  path="/author/page/character-registration"
  element={<LazyPage><AuthorCharacterRegistrationPage /></LazyPage>}
/>

<Route
  path="/author/page/character-registration/menu"
  element={<LazyPage><CharacterRegistrationMenuPage /></LazyPage>}
/>

<Route
  path="/author/page/character-registration/menu/trash"
  element={<LazyPage><CharacterRegistrationMenuPage /></LazyPage>}
/>

          <Route
  path="/author/page/character-registration/relationships"
  element={<LazyPage><CharacterRelationshipsPage /></LazyPage>}
/>

<Route
  path="/author/page/character-registration/relationships/labels"
  element={<LazyPage><CharacterRelationshipLabelsPage /></LazyPage>}
/>

<Route
  path="/author/page/character-registration/relationships/:id"
  element={<LazyPage><CharacterStructureEditorPage /></LazyPage>}
/>

<Route
  path="/author/page/pre-order/create"
  element={<LazyPage><AuthorPreOrderCreatePage /></LazyPage>}
/>

<Route
  path="/author/page/pre-order/orders"
  element={<LazyPage><AuthorPreOrderOrdersPage /></LazyPage>}
/>

<Route
  path="/author/page/pre-order/:campaignId"
  element={<LazyPage><AuthorPreOrderRecordPage /></LazyPage>}
/>

<Route
  path="/author/page/pre-order/:campaignId/edit"
  element={<LazyPage><AuthorPreOrderCreatePage /></LazyPage>}
/>

<Route path="/author/page/ads" element={<LazyPage><AuthorAdsLandingPage /></LazyPage>} />
<Route path="/author/page/ads/boost-content" element={<LazyPage><AuthorAdsBoostContentPage /></LazyPage>} />
<Route path="/author/page/ads/boost-editor" element={<LazyPage><AuthorAdsPage /></LazyPage>} />
<Route path="/author/page/ads/boost-story" element={<LazyPage><AuthorAdsStoryEditorPage /></LazyPage>} />
<Route path="/author/page/ads/boost-post" element={<LazyPage><AuthorAdsPostEditorPage /></LazyPage>} />
<Route path="/author/page/ads/campaign/:campaignId" element={<LazyPage><AuthorAdsCampaignDetailPage /></LazyPage>} />         
          
<Route
  path="/game/spin"
  element={
    <LazyPage>
      <CountryGameAccessGuard><SpinPage /></CountryGameAccessGuard>
    </LazyPage>
  }
/>
          
<Route
  path="/author/page/:pageUsername/store/category/:categoryKey"
  element={
    <LazyPage>
      <AuthorStoreCategoryPage />
    </LazyPage>
  }
/>

        <Route
  path="/author/page/:pageUsername/store/product/:productId"
  element={
    <LazyPage>
      <AuthorStoreProductDetailPage />
    </LazyPage>
  }
/>

        <Route
  path="/author/edit-page"
  element={
    <LazyPage>
      <AuthorEditPage />
    </LazyPage>
  }
/>

        <Route
  path="/author/page/dashboard"
  element={
    <LazyPage>
      <AuthorPageDashboardPage />
    </LazyPage>
  }
/>

        <Route
  path="/author/page/posts"
  element={
    <LazyPage>
      <AuthorPostsContentLibraryPage />
    </LazyPage>
  }
/>

        <Route
  path="/author/page/notifications"
  element={
    <LazyPage>
      <AuthorPageNotificationsPage />
    </LazyPage>
  }
/>

        <Route
  path="/author/page/chat"
  element={<LazyPage><AuthorChatInboxShellPage /></LazyPage>}
/>

<Route
  path="/author/page/chat/archived"
  element={<LazyPage><AuthorArchivedChatPage /></LazyPage>}
/>

<Route
  path="/author/page/chat/:conversationId/info"
  element={<LazyPage><AuthorChatInfoPage /></LazyPage>}
/>

<Route
  path="/author/page/chat/:conversationId"
  element={<LazyPage><AuthorChatRoomPage /></LazyPage>}
/>
        <Route
  path="/author/page/chat/comments/:postId/:commentId"
  element={<LazyPage><AuthorPostCommentFocusPage /></LazyPage>}
/> 

        <Route
  path="/author/page/posts/:postId/activity"
  element={
    <LazyPage>
      <AuthorPostActivityPage />
    </LazyPage>
  }
/>
          <Route
  path="/author/page/posts/:postId/insights"
  element={<LazyPage><AuthorPostInsightsPage /></LazyPage>}
/>

        <Route
  path="/author/page-settings"
  element={
    <LazyPage>
      <AuthorPageSettingsPage />
    </LazyPage>
  }
/>

        <Route
  path="/author/page/edit"
  element={
    <LazyPage>
      <AuthorPageEditDetailsPage />
    </LazyPage>
  }
/>


<Route
  path="/author/orders"
  element={
    <LazyPage>
      <AuthorOrderHistoryPage />
    </LazyPage>
  }
/>

        <Route
  path="/author/page/store/withdrawal"
  element={<Navigate to="/author/page/finance/withdrawal" replace />}
/>

          <Route
  path="/author/page/store/withdrawal-details"
  element={<LazyPage><AuthorStoreWithdrawalDetailsPage /></LazyPage>}
/>

          <Route
  path="/author/page/store/pending-balance"
  element={<LazyPage><AuthorStorePendingBalancePage /></LazyPage>}
/>

          <Route path="/apps/pic-to-art" element={
  <LazyPage><AppAccessGuard appKey="pic-to-art"><PicToArtPage /></AppAccessGuard></LazyPage>
} />


        <Route
  path="/author/page/finance"
  element={
    <LazyPage>
      <AuthorPageFinancePage />
    </LazyPage>
  }
/>

<Route
  path="/author/page/finance/income"
  element={
    <LazyPage>
      <AuthorPageIncomePage />
    </LazyPage>
  }
/>


<Route
  path="/author/page/finance/withdrawal"
  element={
    <LazyPage>
      <AuthorPageWithdrawalPage />
    </LazyPage>
  }
/>

        <Route
  path="/shop/mall/purchase"
  element={
    <LazyPage>
      <ShadowMallPurchasePage />
    </LazyPage>
  }
/>

          <Route
  path="/shop/mall/purchase/binance"
  element={<LazyPage><BinancePayPage /></LazyPage>}
/>
          
<Route
  path="/shop/mall/support-mail"
  element={<LazyPage><ReaderAdminMailPage /></LazyPage>}
/>
          
        <Route
  path="/reader/post/create"
  element={
    <LazyPage>
      <ReaderPostCreatePage />
    </LazyPage>
  }
/>

        <Route
  path="/reader/post/review"
  element={<LazyPage><ReaderPostReviewPage /></LazyPage>}
/>

  <Route
  path="/profile/settings/account-security/change-password"
  element={<LazyPage><ReaderChangePasswordPage /></LazyPage>}
/>
        
<Route
  path="/reader/post/:postId"
  element={
    <LazyPage>
      <ReaderPostDetailPage />
    </LazyPage>
  }
/>

        <Route
  path="/author/post/:postId"
  element={
    <LazyPage>
      <AuthorPostDetailPage />
    </LazyPage>
  }
/>

        <Route path="/author/page-qr" element={<LazyPage><ProfileQrEntry key="author-qr" type="author" /></LazyPage>} />

        <Route
  path="/author/page-options"
  element={
    <LazyPage>
      <AuthorPageOptionsPage />
    </LazyPage>
  }
/>

          <Route
  path="/author/page/:pageUsername/transparency"
  element={<LazyPage><AuthorPageTransparencyPage /></LazyPage>}
/>
          
        <Route
  path="/author/page/:pageUsername/options"
  element={
    <LazyPage>
      <AuthorReaderPageOptionsPage />
    </LazyPage>
  }
/>

        <Route
  path="/author/page/:pageUsername/followers"
  element={
    <LazyPage>
      <AuthorFollowersPage />
    </LazyPage>
  }
/>

      <Route
  path="/author/page/:pageUsername/top-fans"
  element={
    <LazyPage>
      <AuthorTopFansPage />
    </LazyPage>
  }
/>

      <Route
  path="/discover"
  element={
    <LazyPage>
      <DiscoverPage />
    </LazyPage>
  }
/>

      <Route
  path="/new-arrivals"
  element={
    <LazyPage>
      <NewArrivalsPage />
    </LazyPage>
  }
/>

      <Route
  path="/completed"
  element={
    <LazyPage>
      <CompletedPage />
    </LazyPage>
  }
/>

      <Route
  path="/most-read-this-week"
  element={
    <LazyPage>
      <MostReadThisWeekPage />
    </LazyPage>
  }
/>

      <Route
  path="/gift-guide"
  element={
    <LazyPage>
      <GiftGuidePage />
    </LazyPage>
  }
/>
     <Route
  path="/story/:storyId/top-fans"
  element={
    <SeoMemberRoute>
      <LazyPage>
        <StoryTopFansPage />
      </LazyPage>
    </SeoMemberRoute>
  }
/>
      <Route
  path="/story/:storyId/top-fans-guide"
  element={
    <LazyPage>
      <TopFansGuidePage />
    </LazyPage>
  }
/>

      <Route
  path="/story/:storyId/episode/:episodeId/reactions"
  element={
    <SeoMemberRoute>
      <LazyPage>
        <EpisodeReactionsPage />
      </LazyPage>
    </SeoMemberRoute>
  }
/>

<Route
  path="/story/:storyId/episode/:episodeId/echoes"
  element={
    <SeoMemberRoute>
      <LazyPage>
        <EpisodeEchoesPage />
      </LazyPage>
    </SeoMemberRoute>
  }
/>

<Route
  path="/interactions/:sourceType/:sourceId/:interactionType"
  element={<LazyPage><SocialInteractionUsersPage /></LazyPage>}
/>

<Route
  path="/reader/story/create"
  element={
    <LazyPage>
      <CreateReaderStoryPage />
    </LazyPage>
  }
/>


<Route
  path="/author/page/story/create"
  element={<LazyPage><CreateAuthorStoryPage /></LazyPage>}
/>

     <Route
  path="/fast/studio"
  element={
    <LazyPage>
      <FastStudioPage />
    </LazyPage>
  }
/>

       <Route element={<ShadowStudioShell />}>
  <Route
    path="/author/reel/studio"
    element={<LazyPage><AuthorShadowStudioPage /></LazyPage>}
  />

          <Route
  path="/author/reel/studio/dashboard"
  element={<LazyPage><AuthorStudioDashboardPage /></LazyPage>}
/>

          
<Route
  path="/author/reel/studio/analytics"
  element={<LazyPage><AuthorStudioAnalyticsPage /></LazyPage>}
/>

<Route path="/author/reel/studio/me" element={<LazyPage><AuthorStudioMePage /></LazyPage>} />
<Route path="/author/reel/studio/community" element={<LazyPage><AuthorStudioCommunityPage /></LazyPage>} />
<Route path="/author/reel/studio/library" element={<LazyPage><AuthorStudioLibraryPage /></LazyPage>} />
<Route path="/author/reel/studio/playlists" element={<LazyPage><AuthorStudioPlaylistsPage /></LazyPage>} />
<Route path="/author/reel/studio/archive" element={<LazyPage><AuthorStudioArchivePage /></LazyPage>} />
<Route path="/author/reel/studio/unavailable" element={<LazyPage><AuthorStudioUnavailablePage /></LazyPage>} />
<Route path="/author/reel/studio/trash" element={<LazyPage><AuthorStudioTrashPage /></LazyPage>} />


          <Route
  path="/author/reel/studio/videos/:videoId/analytics"
  element={<LazyPage><AuthorStudioVideoAnalyticsPage /></LazyPage>}
/>

          <Route
  path="/author/reel/studio/ranking"
  element={<LazyPage><AuthorStudioRankingPage /></LazyPage>}
/>


<Route
  path="/author/reel/studio/notifications"
  element={<LazyPage><AuthorStudioNotificationsPage /></LazyPage>}
/>
</Route>

<Route
  path="/author/reel/add"
  element={
    <LazyPage>
      <AuthorReelAddPage />
    </LazyPage>
  }
/>


<Route
  path="/fast/studio/create"
  element={
    <LazyPage>
      <FastCreateVideoPage />
    </LazyPage>
  }
/>

      <Route
          path="/report/:reportType/:targetId"
          element={
            <LazyPage>
              <ReportPage />
            </LazyPage>
          }
        />

        <Route
  path="/about"
  element={
    <LazyPage>
      <AboutUsPage />
    </LazyPage>
  }
/>

        <Route
  path="/profile/discover-people"
  element={
    <LazyPage>
      <ReaderDiscoverPeoplePage />
    </LazyPage>
  }
/>

        <Route
  path="/profile/share"
  element={
    <LazyPage>
      <ProfileQrEntry key="reader-qr" type="reader" />
    </LazyPage>
  }
/>

        <Route
  path="/profile/settings"
  element={
    <LazyPage>
      <ReaderSettingsPage />
    </LazyPage>
  }
/>

    <Route
  path="/profile/settings/messages-replies"
  element={<LazyPage><ReaderMessagesRepliesSettingsPage /></LazyPage>}
/>
<Route
  path="/profile/settings/hidden-words"
  element={<LazyPage><ReaderHiddenWordsPage /></LazyPage>}
/>

          <Route
  path="/profile/settings/restricted-readers"
  element={<LazyPage><ReaderRestrictedReadersPage /></LazyPage>}
/>

          <Route
  path="/profile/settings/restricted-readers/manage"
  element={<LazyPage><ReaderManageRestrictedPage /></LazyPage>}
/>
          
<Route
  path="/profile/settings/tags-mentions"
  element={<LazyPage><ReaderTagsMentionsPage /></LazyPage>}
/>
<Route
  path="/profile/settings/tags-mentions/pending"
  element={<LazyPage><ReaderPendingTagsPage /></LazyPage>}
/>

          <Route
  path="/profile/settings/comment-settings"
  element={<LazyPage><ReaderCommentSettingsPage /></LazyPage>}
/>

          <Route
  path="/profile/settings/comment-settings/manage"
  element={<LazyPage><ReaderManageCommentsPage /></LazyPage>}
/>
          
          <Route
  path="/profile/settings/blocked-readers"
  element={<LazyPage><ReaderBlockedAccountsPage /></LazyPage>}
/>
          

          <Route
  path="/profile/settings/privacy"
  element={<LazyPage><ReaderAccountPrivacyPage /></LazyPage>}
/>
          

  <Route
  path="/profile/settings/account-security"
  element={<LazyPage><ReaderAccountSecurityPage /></LazyPage>}
/>

        <Route
  path="/author/story/:storyId/chat/characters/:characterId/profile"
  element={<ChatStoryCharacterProfilePage />}
/>

        <Route
  path="/author/story/:storyId/chat/shadow-gallery"
  element={<ShadowGalleryPage />}
/>
        
<Route
  path="/event/writer-wednesday"
  element={<LazyPage><WriterWednesdayEventPage /></LazyPage>}
/>

<Route
  path="/event/shadow-read"
  element={<LazyPage><ShadowReadEventPage /></LazyPage>}
/>

<Route
  path="/event/shadow-read/rewards"
  element={<LazyPage><ShadowReadEventRewardsPage /></LazyPage>}
/>

          <Route
  path="/event/daily-author-boost"
  element={<LazyPage><AuthorDaily50EventPage /></LazyPage>}
/>
          <Route
  path="/event/daily-author-80-boost"
  element={<LazyPage><AuthorDaily80EventPage /></LazyPage>}
/>

          
<Route
  path="/event/author-49-day"
  element={<LazyPage><Author49DayEventPage /></LazyPage>}
/>
          

        <Route
  path="/author/page/:pageUsername/search"
  element={<LazyPage><AuthorPageSearchPage /></LazyPage>}
/>

          <Route path="/apps/shadow-studio" element={
  <LazyPage><AppAccessGuard appKey="shadow-studio"><ShadowStudioPage /></AppAccessGuard></LazyPage>
} />

<Route path="/apps/shadow-docs" element={
  <LazyPage><AppAccessGuard appKey="shadow-docs"><ShadowDocsWorkspace /></AppAccessGuard></LazyPage>
} />

          <Route path="/apps/enhance-local" element={
  <LazyPage><AppAccessGuard appKey="enhance-local"><EnhanceLocalPage /></AppAccessGuard></LazyPage>
} />

         <Route
  path="/apps/cv-builder"
  element={
    <LazyPage>
      <CountryLocalAppGuard>
        <CVBuilderPage />
      </CountryLocalAppGuard>
    </LazyPage>
  }
/>


        <Route path="/author/story/description-guide" element={<StoryDescriptionGuidePage />} />
        <Route path="/author/story/title-guide" element={<StoryTitleGuidePage />} />
        <Route path="/wallet" element={<WalletPage />} />
        <Route path="/wallet/orders" element={<WalletOrderHistoryPage />} />
                <Route path="/event" element={<EventPage />} />
        <Route
          path="/event/characters/:id"
          element={
            <LazyPage>
              <CharacterDetailPage />
            </LazyPage>
          }
        />

          <Route
  path="/event/character-relationships/:id"
  element={<LazyPage><ReaderCharacterStructurePage /></LazyPage>}
/>
          
        <Route path="/profile" element={<ProfilePage />} />
          <Route
  path="/profile/photo-library"
  element={<LazyPage><ReaderProfilePhotoLibraryPage /></LazyPage>}
/>
        <Route path="/library" element={<Library />} />
        <Route path="/library/collection/:section" element={<LazyPage><LibraryCollectionPage /></LazyPage>} />
        <Route path="/discover/pdf/:productId" element={<LazyPage><DiscoverPdfReaderPage /></LazyPage>} />
        <Route path="/library/manage" element={<ManageLibraryPage />} />
        <Route path="/library/manage/:section" element={<ManageLibraryPage />} />
        <Route path="/profile/edit" element={<EditProfilePage />} />
        <Route path="/profile/edit/links" element={<EditProfileLinksPage />} />
        <Route path="/profile/:username/:listType" element={<ProfileFollowListPage />} />
        <Route
  path="/story/:id"
  element={
    <SeoMemberRoute>
      <StoryDetailPage />
    </SeoMemberRoute>
  }
/>

<Route
  path="/story/:storyId/download"
  element={
    <SeoMemberRoute>
      <LazyPage>
        <StoryBulkDownloadPage />
      </LazyPage>
    </SeoMemberRoute>
  }
/>

<Route
  path="/story/:storyId/rating"
  element={
    <SeoMemberRoute>
      <RatingPage />
    </SeoMemberRoute>
  }
/>

<Route
  path="/story/:storyId/reaction"
  element={
    <SeoMemberRoute>
      <ReactionPage />
    </SeoMemberRoute>
  }
/>

<Route
  path="/story/:storyId/episode/:episodeId"
  element={
    <SeoMemberRoute>
      <ReaderPage />
    </SeoMemberRoute>
  }
/>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
        <Route path="/terms" element={<TermsPoliciesPage />} />
        <Route path="/privacy-policy" element={<PrivacyPolicyPage />} />
        <Route path="/author/agreement" element={<TermsPoliciesPage />} />
        <Route path="/author/create" element={<CreateAuthorPage />} />
        <Route path="/author/dashboard" element={<AuthorDashboardPage />} />
        <Route path="/author/profile" element={<AuthorProfilePage />} />
        <Route path="/author/profile-settings" element={<LazyPage><AuthorProfileSettingsPage /></LazyPage>} />
        <Route path="/author/profile-settings/notifications" element={<LazyPage><AuthorProfileNotificationSettingsPage /></LazyPage>} />
        <Route path="/author/insights" element={<AuthorInsightsPage />} />
        <Route path="/author/create-story" element={<CreateStoryPage />} />
        <Route path="/author/story/:storyId/chat/characters" element={<ChatStoryCharactersPage />} />
        <Route path="/author/story/:storyId/chat/editor" element={<ChatStoryEditorPage />} />
        <Route path="/author/story/:storyId/manage" element={<StoryManagerPage />} />
        <Route path="/author/story/:storyId/performance" element={<StoryPerformancePage />} />
        <Route path="/author/story/:storyId/episode/create" element={<EpisodeEditorPage />} />
        <Route path="/author/story/:storyId/episode/publish" element={<PublishEpisodePage />} />
        <Route path="/author/story/:storyId/episode/publish-warning" element={<PublishBlockedWarningPage />} />
        <Route path="/author/story/:storyId/episode/preview" element={<EpisodePreviewPage />} />
        <Route path="/check-in" element={<ComingSoon title="Check-in" />} />
        <Route path="/premium" element={<PremiumPage />} />
        <Route path="/inbox" element={<InboxPage />} />
        <Route path="/chat" element={<LazyPage><ChatInboxShellPage /></LazyPage>} />
        <Route path="/chat/archived" element={<LazyPage><ArchivedChatPage /></LazyPage>} />
        <Route path="/chat/:conversationId/info" element={<LazyPage><ChatInfoPage /></LazyPage>} />
        <Route path="/chat/:conversationId" element={<LazyPage><ChatRoomPage /></LazyPage>} />
        <Route path="/notifications" element={<NotificationPage mode="page" />} />
        <Route path="/feedback" element={<LazyPage><FeedbackSupportPage /></LazyPage>} />
        <Route path="/support-chat" element={<LazyPage><ReaderSupportChatPage /></LazyPage>} />
        <Route path="/help" element={<LazyPage><HelpCenterPage /></LazyPage>} />
        <Route path="/settings" element={<ComingSoon title="Settings" />} />
        <Route path="/forgot-password" element={<ForgotPasswordPage />} />
        <Route path="/reset-password" element={<ResetPasswordPage />} />
        <Route path="/authors/top" element={<TopAuthorsPage />} />
        <Route path="/search" element={<Search />} />
        <Route path="/discover/search" element={<DiscoverSearchPage />} />
        <Route path="/shadow-ai" element={import.meta.env.VITE_SHADOW_ACADEMY_READER_ENABLED === 'true' ? <LazyPage><ShadowAcademyPage /></LazyPage> : <Navigate to="/discover/search" replace />} />
        <Route path="/author/income" element={<AuthorIncomeOldPage />} />
        <Route path="/author/payout-status" element={<AuthorStoryPayoutStatusPage />} />
        <Route path="/author/recent-earnings" element={<AuthorRecentEarningsPage />} />
        <Route path="/author/top-supporters" element={<AuthorTopSupportersPage />} />
        <Route path="/author/earnings" element={<AuthorIncomePage />} />
        <Route path="/author/diamonds" element={<AuthorDiamondPage />} />
        <Route path="/author/gifts" element={<AuthorGiftPage />} />
        <Route path="/author/payment-method" element={<AuthorPaymentMethodPage />} />
        <Route path="/author/benefits" element={<AuthorBenefitsPage />} />
        <Route path="/author/auto-post" element={<AuthorAutoPostPage />} />
        <Route path="/author/auto-post/:platform/callback" element={<AuthorAutoPostFacebookCallback />} />
        <Route path="/author/quest" element={<AuthorQuestPage />} />
        <Route path="/author/page/photo-library" element={<LazyPage><AuthorProfilePhotoLibraryPage /></LazyPage>} />
        <Route path="/author/page/covers" element={<LazyPage><AuthorCoverLibraryPage /></LazyPage>} />
        <Route path="/author/page/:pageUsername" element={<AuthorPublicPage />} />
        <Route path="/author/page" element={<AuthorPublicPage />} />
        <Route path="/ranking" element={<RankingPage />} />
        <Route path="/tasks" element={<TaskCenterPage />} />
<Route
  path="/tasks/spin"
  element={<LazyPage><DailySpinPage /></LazyPage>}
/>
<Route path="/tasks/history" element={<TaskHistoryPage />} />
        <Route path="/author/trash" element={<AuthorTrashPage />} />
        <Route path="/author/comment-protection" element={<AuthorCommentProtectionPage />} />
        <Route path="/author/comment-protection/hidden-comments" element={<AuthorHiddenCommentsPage />} />
        <Route path="/author/comment-protection/blocked-readers" element={<AuthorBlockedReadersPage />} />
        <Route path="/author/comment-protection/moderation-history" element={<AuthorModerationHistoryPage />} />
        
        <Route path="/author/stories" element={<AuthorStoriesPage />} />
        <Route path="/author/notifications" element={<StoryNotificationsPage />} />
        <Route path="/genre/:genreSlug/latest" element={<LazyPage><GenreStoriesPage tab="latest" /></LazyPage>} />
        <Route path="/genre/:genreSlug/updates" element={<LazyPage><GenreStoriesPage tab="updates" /></LazyPage>} />
        <Route path="/genre/:genreSlug/completed" element={<LazyPage><GenreStoriesPage tab="completed" /></LazyPage>} />
        <Route path="/author/page/:pageUsername/invite" element={<LazyPage><AuthorPageInviteFriendsPage /></LazyPage>} />
        <Route path="/author/page/:pageUsername/help" element={<LazyPage><AuthorPageHelpPage /></LazyPage>} />
        <Route path="/store" element={<ReaderStorePage />} />
        <Route path="/me" element={<Me />} />

<Route
  path="/me/earnings"
  element={
    <LazyPage>
      <EarningsPage />
    </LazyPage>
  }
/>

<Route
  path="/me/referral"
  element={<ReferralRoute page="overview" />}
/>

<Route
  path="/me/referral/transfer"
  element={<ReferralRoute page="transfer" />}
/>

<Route
  path="/me/referral/withdraw"
  element={<ReferralRoute page="withdraw" />}
/>

<Route
  path="/me/referral/payment"
  element={<ReferralRoute page="payment" />}
/>

  <>
    <Route path="/seller/create" element={<SellerRoute page="create" />} />
    <Route path="/seller/store/:slug" element={<SellerRoute page="store" />} />
    <Route path="/seller/store/:slug/book/:storyId" element={<SellerRoute page="detail" />} />
    <Route path="/seller/manage/books" element={<SellerRoute page="books" />} />
    <Route path="/seller/manage/categories" element={<SellerRoute page="categories" />} />
    <Route path="/seller/manage/finance" element={<SellerRoute page="finance" />} />
    <Route path="/seller/manage/settings" element={<SellerRoute page="settings" />} />
  </>
        <Route path="/my-frame" element={<LazyPage><MyFramePage /></LazyPage>} />
        <Route path="/music" element={<LazyPage><MusicPage /></LazyPage>} />
        <Route path="/author/top-supporters" element={<AuthorTopSupportersPage />} />
        <Route path="/author/monthly-earnings" element={<AuthorMonthlyEarningsPage />} />
        <Route path="/app" element={<LazyPage><AppPage /></LazyPage>} />
        <Route path="/author/page/ads/boost-pdf" element={<LazyPage><AuthorAdsProductEditorPage productType="pdf" /></LazyPage>} />
        <Route path="/author/page/ads/boost-physical" element={<LazyPage><AuthorAdsProductEditorPage productType="book" /></LazyPage>} />
        <Route path="/apps/shadow-fx" element={
  <LazyPage><AppAccessGuard appKey="shadow-fx"><ShadowFXPage /></AppAccessGuard></LazyPage>
} />
        <Route path="/apps/qr-barcode" element={
  <LazyPage><AppAccessGuard appKey="qr-barcode"><QRBarcodePage /></AppAccessGuard></LazyPage>
} />


        <Route path="*" element={<Navigate to="/" replace />} />
</Routes>

{backgroundLocation ? (
  <div className="fixed inset-0 z-[100001] overflow-y-auto overscroll-contain bg-[#f0f2f5]">
    <Routes>
      <Route
        path="/reader/post/:postId"
        element={
          <LazyPage>
            <ReaderPostDetailPage />
          </LazyPage>
        }
      />

      <Route
        path="/author/post/:postId"
        element={
          <LazyPage>
            <AuthorPostDetailPage />
          </LazyPage>
        }
      />
    </Routes>
  </div>
) : null}

{showShadowSplash ? (
        <ShadowSplashScreen onFinish={finishShadowSplash} duration={3000} />
      ) : null}

      {!showShadowSplash && shouldShowOpeningAds && adStep === 'splash' ? (
        <AdvertisementPopup
          placement="splash"
          blocking
          onFinish={() => setAdStep('opening')}
        />
      ) : null}

      {!showShadowSplash && shouldShowOpeningAds && adStep === 'opening' ? (
        <SmartPlacementAdvertisement
          placement="opening"
          blocking
          onFinish={() => setAdStep('done')}
        />
      ) : null}

      {shouldShowMeAd ? <SmartPlacementAdvertisement placement="me" /> : null}

      {isMeLibrary ? <Footer libraryMode /> : !shouldHideFooter ? <Footer /> : null}
    </>
  )
}

export default function App() {
  return (
    <Router>
      <AuthorMenuNavigationGuard />
  <AuthorPageNotificationProvider>
    <SmartRefreshProvider>
  <WorkMaintenanceGuard>
  <AuthorPageFooterShell>
    <SellerRuntimeProvider>
  <AppShell />
  <ReferralWelcomeGiftHost />
</SellerRuntimeProvider>
  </AuthorPageFooterShell>
</WorkMaintenanceGuard>
</SmartRefreshProvider>
  </AuthorPageNotificationProvider>
</Router>
  )
}
