import { useNavigate, useLocation } from 'react-router-dom'
import ShadowAcademyChat from '../components/shadow-ai/ShadowAcademyChat.jsx'

export default function ShadowAcademyPage() {
  const navigate = useNavigate()
  const location = useLocation()
  return <main className="app-page flex h-[100dvh] flex-col overflow-hidden"><ShadowAcademyChat onClose={() => location.state?.fromDiscoverSearch ? navigate(-1) : navigate('/discover/search', { replace: true })} onOpenStory={id => navigate(`/story/${id}`, { replace: true })}/></main>
}
