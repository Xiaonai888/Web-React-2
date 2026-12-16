// The route can change before the new story and active episode have loaded.
// Continuous scrolling can change the active episode without changing useParams.
export function matchesReaderTrackingTarget(storyId, activeEpisodeId, story, episode) {
  if (!storyId || !activeEpisodeId || !episode) return false

  const loadedEpisodeId = episode.id || episode.episode_id
  if (!loadedEpisodeId || String(loadedEpisodeId) !== String(activeEpisodeId)) return false

  const loadedStoryId = story?.id || story?.story_id
  const ownerId = episode.story_id
  // Older cached responses may have just one of these two identifiers.
  if (!loadedStoryId && !ownerId) return false
  if (loadedStoryId && String(loadedStoryId) !== String(storyId)) return false
  return !ownerId || String(ownerId) === String(storyId)
}
