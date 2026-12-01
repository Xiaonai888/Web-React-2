// Author Auto Post rollout only. Do not use these flags for Admin Auto Post.
export const AUTHOR_AUTO_POST_PREMIUM_AVAILABLE = false
export const AUTHOR_AUTO_POST_RELEASED_PLATFORMS = Object.freeze(['telegram'])
export const isAuthorAutoPostPlatformReleased = platform => AUTHOR_AUTO_POST_RELEASED_PLATFORMS.includes(platform)
