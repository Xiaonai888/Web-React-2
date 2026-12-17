import { Navigate, useLocation } from 'react-router-dom'
import StoryComposer from '../../components/stories/StoryComposer'

function isValidRepostSource(source) {
  if (!source || !['author', 'reader'].includes(source.source_type) ||
      typeof source.id !== 'string' || !/^[a-zA-Z0-9-]{1,100}$/.test(source.id) ||
      !['image', 'video'].includes(source.media_type) ||
      typeof source.media_url !== 'string') return false
  try {
    const url = new URL(source.media_url)
    return url.protocol === 'https:' && !url.username && !url.password
  } catch {
    return false
  }
}

export default function CreateReaderStoryPage() {
  const { state } = useLocation()
  const source = state?.repostStory
  if (source && !isValidRepostSource(source)) {
    return <Navigate to="/discover" replace />
  }
  return (
    <StoryComposer
      key={source ? `repost-${source.source_type}-${source.id}` : 'reader-story'}
      mode="reader"
      repostSource={source || null}
    />
  )
}
