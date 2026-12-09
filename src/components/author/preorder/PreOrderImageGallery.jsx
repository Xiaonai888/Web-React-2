import { useState } from 'react'
import { BookOpen } from 'lucide-react'
import { getPreOrderImageUrls } from '../../../utils/authorPreOrderRules'

export default function PreOrderImageGallery({ campaign, fallback = '', language = 'en', allowLocalPreview = false }) {
  const images = getPreOrderImageUrls(campaign).filter(url => /^https:\/\/[^\s]+$/i.test(url) || (allowLocalPreview && url.startsWith('blob:'))).slice(0, 10)
  if (!images.length && fallback) images.push(fallback)
  const [selected, setSelected] = useState('')
  const current = images.includes(selected) ? selected : images[0]
  const label = language === 'km' ? 'រូបភាព' : 'Image'
  return (
    <div className="bg-[#f7f7f7] p-3">
      <div className="flex min-h-[140px] items-center justify-center">
        {current ? <img src={current} alt={label} className="max-h-[340px] max-w-full object-contain" /> : <BookOpen size={36} className="text-[#aaa]" />}
      </div>
      {images.length > 1 ? <div className="mt-3 flex gap-2 overflow-x-auto pb-1">
        {images.map((url, index) => <button key={url} type="button" aria-label={`${label} ${index + 1}`} aria-pressed={current === url} onClick={() => setSelected(url)} className={`h-20 w-16 shrink-0 overflow-hidden rounded-lg border-2 bg-white ${current === url ? 'border-[#d4ab23]' : 'border-transparent'}`}><img src={url} alt="" loading="lazy" className="h-full w-full object-contain" /></button>)}
      </div> : null}
    </div>
  )
}
