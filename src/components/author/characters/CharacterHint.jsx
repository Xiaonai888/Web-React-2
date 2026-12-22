import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Info, X } from 'lucide-react'

const hints = {
  profile: [
    'The main image used to identify your character.',
    'រូបភាពសំខាន់សម្រាប់សម្គាល់តួអង្គ។'
  ],
  gallery: [
    'Add up to 4 additional images showing different outfits, expressions or appearances.',
    'បន្ថែមរូបភាពរហូតដល់ ៤ សន្លឹក ដើម្បីបង្ហាញសម្លៀកបំពាក់ ទឹកមុខ ឬរូបរាងផ្សេងៗ។'
  ],
  nickname: [
    'An alternative name, alias or name used by friends.',
    'ឈ្មោះហៅក្រៅ ឈ្មោះក្លែងក្លាយ ឬឈ្មោះដែលមិត្តភក្តិប្រើ។'
  ],
  role: [
    'The character’s purpose in the story. Examples: Protagonist, Antagonist, Supporting Character, Villain, Love Interest or Comic Relief.',
    'តួនាទីរបស់តួអង្គក្នុងសាច់រឿង។ ឧទាហរណ៍៖ តួឯក តួប្រឆាំង តួរង តួអាក្រក់ តួស្នេហា ឬតួកំប្លែង។'
  ],
  birthday: [
    'The character’s date of birth. Fictional dates are allowed.',
    'ថ្ងៃខែឆ្នាំកំណើតរបស់តួអង្គ។ អាចប្រើកាលបរិច្ឆេទប្រឌិតបាន។'
  ],
  height: [
    'The character’s height. Example: 175 cm.',
    'កម្ពស់របស់តួអង្គ។ ឧទាហរណ៍៖ 175 cm។'
  ],
  occupation: [
    'The character’s job, profession or regular activity. Examples: Doctor, Student, Detective, Soldier or Business Owner.',
    'ការងារ មុខរបរ ឬសកម្មភាពប្រចាំរបស់តួអង្គ។ ឧទាហរណ៍៖ គ្រូពេទ្យ សិស្ស អ្នកស៊ើបអង្កេត ទាហាន ឬម្ចាស់អាជីវកម្ម។'
  ],
  personality: [
    'Describe how the character thinks, feels and behaves, including strengths, weaknesses, fears and habits.',
    'ពិពណ៌នាអំពីចរិត របៀបគិត អារម្មណ៍ អាកប្បកិរិយា ចំណុចខ្លាំង ចំណុចខ្សោយ ការភ័យខ្លាច និងទម្លាប់។'
  ],
  biography: [
    'Describe the character’s background, childhood, important experiences, motivations and development throughout the story.',
    'ពិពណ៌នាអំពីប្រវត្តិ កុមារភាព បទពិសោធន៍សំខាន់ៗ គោលបំណង និងការវិវត្តរបស់តួអង្គក្នុងសាច់រឿង។'
  ],
  relationships: [
    'Connections with other characters, such as family, friends, lovers, enemies, rivals or colleagues.',
    'ទំនាក់ទំនងជាមួយតួអង្គផ្សេងៗ ដូចជា គ្រួសារ មិត្តភក្តិ គូស្នេហ៍ សត្រូវ គូប្រជែង ឬមិត្តរួមការងារ។'
  ],
  private_notes: [
    'Personal writing notes, secrets and future plot ideas. These notes are not intended for readers.',
    'កំណត់ត្រាផ្ទាល់ខ្លួន អាថ៌កំបាំង និងគំនិតសម្រាប់សាច់រឿងនាពេលអនាគត។ មិនសម្រាប់បង្ហាញអ្នកអានទេ។'
  ],
  story_title: [
    'The title of the story associated with this character.',
    'ចំណងជើងរឿងដែលពាក់ព័ន្ធជាមួយតួអង្គនេះ។'
  ],
  related_story: [
    'Connect this character to an existing story. This is optional.',
    'ភ្ជាប់តួអង្គនេះទៅរឿងដែលមានស្រាប់។ មិនចាំបាច់បំពេញក៏បាន។'
  ],
  visibility: [
    'Private keeps the character restricted. Public makes the permitted character information discoverable.',
    'Private រក្សាតួអង្គជាឯកជន។ Public អនុញ្ញាតឱ្យអ្នកដទៃរកឃើញព័ត៌មានដែលអនុញ្ញាតឱ្យបង្ហាញ។'
  ]
}

export const hasCharacterHint = field =>
  Object.hasOwn(hints, field)

export default function CharacterHint({
  field,
  label,
  km = false,
  activeHint,
  setActiveHint
}) {
  const anchor = useRef(null)
  const panel = useRef(null)
  const [position, setPosition] = useState(null)

  const open = activeHint === field
  const content = hints[field]

  useEffect(() => {
    if (!open) return

    const update = () => {
      if (!anchor.current || !panel.current) return

      const rect = anchor.current.getBoundingClientRect()
      const width = Math.min(320, window.innerWidth - 24)
      const height = panel.current.offsetHeight

      const left = Math.max(
        12,
        Math.min(rect.left, window.innerWidth - width - 12)
      )

      const below = rect.bottom + 8
      const top =
        below + height <= window.innerHeight - 12
          ? below
          : Math.max(12, rect.top - height - 8)

      setPosition({ left, top, width })
    }

    const outside = event => {
      if (
        !anchor.current?.contains(event.target) &&
        !panel.current?.contains(event.target)
      ) {
        setActiveHint(null)
      }
    }

    const escape = event => {
      if (event.key === 'Escape') setActiveHint(null)
    }

    update()

    window.addEventListener('resize', update)
    window.addEventListener('scroll', update, true)
    document.addEventListener('pointerdown', outside)
    document.addEventListener('keydown', escape)

    return () => {
      window.removeEventListener('resize', update)
      window.removeEventListener('scroll', update, true)
      document.removeEventListener('pointerdown', outside)
      document.removeEventListener('keydown', escape)
    }
  }, [open, setActiveHint])

  if (!content) return null

  return (
    <>
      <button
        ref={anchor}
        type="button"
        aria-label={`${label} information`}
        aria-expanded={open}
        className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-gray-500 hover:bg-gray-100"
        onClick={() => {
          setPosition(null)
          setActiveHint(open ? null : field)
        }}
      >
        <Info size={15} strokeWidth={1.8} />
      </button>

      {open && createPortal(
        <div
          ref={panel}
          role="dialog"
          aria-label={label}
          style={{
            position: 'fixed',
            zIndex: 10000,
            width: position?.width ?? Math.min(320, window.innerWidth - 24),
            left: position?.left ?? 12,
            top: position?.top ?? 12,
            visibility: position ? 'visible' : 'hidden',
            maxHeight: 'calc(100dvh - 24px)'
          }}
          className="overflow-y-auto rounded-xl border border-gray-200 bg-white p-4 text-gray-900 shadow-xl"
        >
          <div className="mb-2 flex items-start justify-between gap-3">
            <h3 className="min-w-0 break-words text-sm font-semibold">
              {label}
            </h3>

            <button
              type="button"
              aria-label="Close"
              className="shrink-0 rounded-full p-1 text-gray-500 hover:bg-gray-100"
              onClick={() => setActiveHint(null)}
            >
              <X size={16} />
            </button>
          </div>

          <p className="break-words text-sm font-normal leading-relaxed text-gray-600">
            {content[km ? 1 : 0]}
          </p>
        </div>,
        document.body
      )}
    </>
  )
}
