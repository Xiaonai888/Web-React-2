import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react'
import { Info, X } from 'lucide-react'

// The help content is intentionally separate from fields and payloads.
const hints = {
  profile: {
    en: ['Use a clear image of the character’s face or main appearance. This is the primary image readers see.', 'JPEG, PNG or WebP. Choose the profile slot, not a gallery slot.'],
    km: ['ប្រើរូបភាពដែលបង្ហាញមុខ ឬរូបរាងសំខាន់របស់តួអង្គឱ្យច្បាស់។ នេះជារូបសំខាន់ដែលអ្នកអានឃើញ។', 'ប្រើ JPEG, PNG ឬ WebP។ ជ្រើសរើសរូប Profile មិនមែនរូប Gallery ទេ។'],
  },
  gallery: {
    en: ['Add up to four optional images showing different aspects of the same character.', 'Full body, different outfits, expressions, or alternate appearances.'],
    km: ['បន្ថែមរូបភាពរហូតដល់ ៤ រូប ដើម្បីបង្ហាញរូបរាងផ្សេងៗរបស់តួអង្គដូចគ្នា។ មិនបង្ខំ។', 'រូបពេញខ្លួន សម្លៀកបំពាក់ ទឹកមុខ ឬរូបរាងផ្សេងៗ។'],
  },
  nickname: {
    en: ['A shorter name, alias, or name that other characters call this character. It can be different from the official name.', 'Little Wolf, Ace, or a secret alias.'],
    km: ['ឈ្មោះហៅក្រៅ ឈ្មោះកាត់ ឬឈ្មោះដែលតួអង្គដទៃប្រើដើម្បីហៅតួអង្គនេះ។ អាចខុសពីឈ្មោះផ្លូវការ។', 'Little Wolf, Ace ឬឈ្មោះសម្ងាត់។'],
  },
  role: {
    en: ['The character’s function in the story, not their job or occupation. Choose a role that describes how they affect the plot.', [
      ['Protagonist', 'Main character driving the story.'],
      ['Antagonist', 'Character opposing the protagonist; not necessarily evil.'],
      ['Deuteragonist', 'Second most central character.'],
      ['Supporting Character', 'Important character who supports the main story.'],
      ['Villain / Love Interest', 'An evil character / someone involved in a central romance.'],
      ['Minor Character / Comic Relief', 'A smaller role / a character adding humor.'],
    ]],
    km: ['តួនាទីរបស់តួអង្គនៅក្នុងសាច់រឿង មិនមែនមុខរបររបស់គេទេ។ ជ្រើសតួនាទីតាមឥទ្ធិពលរបស់តួអង្គលើដំណើររឿង។', [
      ['Protagonist', 'តួឯកដែលជំរុញដំណើររឿង។'],
      ['Antagonist', 'តួប្រឆាំងនឹងតួឯក មិនចាំបាច់ជាតួអាក្រក់ទេ។'],
      ['Deuteragonist', 'តួអង្គសំខាន់លំដាប់ទីពីរ។'],
      ['Supporting Character', 'តួរងដែលគាំទ្រដំណើររឿង។'],
      ['Villain / Love Interest', 'តួអាក្រក់ / តួអង្គដែលពាក់ព័ន្ធនឹងស្នេហា។'],
      ['Minor Character / Comic Relief', 'តួបន្ទាប់បន្សំ / តួបង្កើតភាពកំប្លែង។'],
    ]],
  },
  birthday: {
    en: ['The character’s date of birth. If the exact date is unknown or the story uses a fictional calendar, you can leave it blank or name that date.', '15 May 2001; 3rd day of the Moon Festival.'],
    km: ['ថ្ងៃកំណើតរបស់តួអង្គ។ បើមិនដឹងថ្ងៃច្បាស់ ឬប្រើប្រតិទិនប្រឌិត អាចទុកទទេ ឬសរសេរតាមប្រតិទិនក្នុងរឿង។', '15 May 2001; ថ្ងៃទី៣នៃពិធីបុណ្យព្រះចន្ទ។'],
  },
  height: {
    en: ['The character’s height. Include a unit so readers understand the measurement.', '175 cm or 5 ft 9 in.'],
    km: ['កម្ពស់របស់តួអង្គ។ សូមសរសេរឯកតាផង ដើម្បីងាយយល់។', '175 cm ឬ 5 ft 9 in។'],
  },
  occupation: {
    en: ['The character’s work, profession, social position, or usual activity. Unlike Role, this describes what they do in their world.', 'Detective, doctor, student, king, adventurer, or unemployed.'],
    km: ['ការងារ អាជីព ឋានៈ ឬសកម្មភាពប្រចាំថ្ងៃរបស់តួអង្គ។ ខុសពី Role វាពិពណ៌នាថាតួអង្គធ្វើអ្វីនៅក្នុងពិភពរឿង។', 'អ្នកស៊ើបអង្កេត គ្រូពេទ្យ សិស្ស ស្តេច អ្នកផ្សងព្រេង ឬគ្មានការងារ។'],
  },
  personality: {
    en: ['Describe how the character thinks, feels, behaves, and responds to people or challenges. Include strengths, flaws, fears, habits, and how they react under pressure.', 'Quiet and intelligent, distrusts strangers, fiercely loyal to friends, but hides fear behind sarcasm.'],
    km: ['ពិពណ៌នារបៀបគិត អារម្មណ៍ អាកប្បកិរិយា និងការឆ្លើយតបរបស់តួអង្គចំពោះអ្នកដទៃ ឬបញ្ហា។ អាចបញ្ចូលចំណុចខ្លាំង ចំណុចខ្សោយ ភាពភ័យខ្លាច ទម្លាប់ និងប្រតិកម្មពេលមានសម្ពាធ។', 'ស្ងប់ស្ងាត់ ឆ្លាតវៃ មិនងាយទុកចិត្តមនុស្សថ្មី ស្មោះត្រង់ចំពោះមិត្តភក្តិ ប៉ុន្តែលាក់ការភ័យខ្លាចដោយពាក្យចំអក។'],
  },
  biography: {
    en: ['Tell the character’s life story and past: upbringing, family, education, important experiences, motivations, and events that shaped who they are today. Keep unrevealed plot secrets in Private Notes.', 'Orphaned at ten, raised by a teacher, and became a detective to find the truth about their family.'],
    km: ['ពិពណ៌នាប្រវត្តិជីវិតរបស់តួអង្គ៖ ការរស់នៅពីកុមារភាព គ្រួសារ ការសិក្សា បទពិសោធន៍ គោលបំណង និងព្រឹត្តិការណ៍ដែលធ្វើឱ្យគេក្លាយជាមនុស្សដូចសព្វថ្ងៃ។ ទុកអាថ៌កំបាំងដែលមិនទាន់បង្ហាញក្នុង Private Notes។', 'ក្លាយជាក្មេងកំព្រានៅអាយុ១០ឆ្នាំ ត្រូវបានគ្រូចិញ្ចឹម និងក្លាយជាអ្នកស៊ើបអង្កេតដើម្បីស្វែងរកការពិតអំពីគ្រួសារ។'],
  },
  relationships: {
    en: ['Describe how this character knows or relates to other characters, and how those connections affect the story. Include family, friends, romance, rivals, mentors, and enemies as appropriate.', 'Anna — younger sister; Alex — old rival; Mina — trusted mentor.'],
    km: ['ពិពណ៌នាទំនាក់ទំនងរបស់តួអង្គនេះជាមួយតួអង្គដទៃ និងឥទ្ធិពលទំនាក់ទំនងទាំងនោះលើសាច់រឿង។ អាចជាគ្រួសារ មិត្តភក្តិ ស្នេហា គូប្រជែង គ្រូណែនាំ និងសត្រូវ។', 'Anna — ប្អូនស្រី; Alex — គូប្រជែងចាស់; Mina — គ្រូណែនាំដែលទុកចិត្ត។'],
  },
  private_notes: {
    en: ['Notes for the author only. Use this field for spoilers, unrevealed identities, plot planning, or other details you do not want readers to see.', 'Hidden identity, future betrayal, or secret motivation.'],
    km: ['កំណត់ត្រាសម្រាប់អ្នកនិពន្ធប៉ុណ្ណោះ។ ប្រើសម្រាប់អាថ៌កំបាំងសាច់រឿង អត្តសញ្ញាណមិនទាន់បង្ហាញ ផែនការរឿង ឬព័ត៌មានដែលមិនចង់ឱ្យអ្នកអានឃើញ។', 'អត្តសញ្ញាណសម្ងាត់ ការក្បត់នាពេលក្រោយ ឬគោលបំណងលាក់កំបាំង។'],
  },
  story_title: {
    en: ['Associate this character with a story. Select one of your published stories or use its Shadow link. Linking a story allows readers to open it; the title by itself is descriptive text.', 'Select the story in which this character appears.'],
    km: ['ភ្ជាប់តួអង្គនេះទៅនឹងរឿង។ ជ្រើសរឿងដែលអ្នកបានបោះពុម្ព ឬប្រើតំណ Shadow របស់រឿងនោះ។ ការភ្ជាប់អនុញ្ញាតឱ្យអ្នកអានបើករឿងបាន; ចំណងជើងតែមួយគឺជាអត្ថបទពិពណ៌នា។', 'ជ្រើសរឿងដែលតួអង្គនេះបង្ហាញខ្លួន។'],
  },
  visibility: {
    en: ['Private limits the character to your own management area. Public lets eligible readers discover the public character details. Private Notes remain private. Google photo discovery is a separate explicit choice.', 'Keep plot spoilers private until you are ready to share.'],
    km: ['Private កំណត់តួអង្គសម្រាប់ការគ្រប់គ្រងផ្ទាល់ខ្លួន។ Public អនុញ្ញាតឱ្យអ្នកអានដែលមានសិទ្ធិមើលព័ត៌មានសាធារណៈរបស់តួអង្គ។ Private Notes នៅតែឯកជន។ ការផ្សព្វផ្សាយរូបនៅ Google ត្រូវការការយល់ព្រមដោយឡែក។', 'រក្សាអាថ៌កំបាំងរឿងឱ្យឯកជនរហូតដល់អ្នកត្រៀមចែករំលែក។'],
  },
}

export function hasCharacterHint(field) {
  return Object.prototype.hasOwnProperty.call(hints, field)
}

// Portal + fixed position: no clipping by the form, no layout expansion.
// One active hint is controlled by the parent form.
export default function CharacterHint({ field, label, km, activeHint, setActiveHint }) {
  const id = useId()
  const anchor = useRef(null)
  const panel = useRef(null)
  const [position, setPosition] = useState(null)
  const open = activeHint === field && hasCharacterHint(field)
  const close = (restoreFocus = false) => {
    setActiveHint(current => current === field ? null : current)
    if (restoreFocus) anchor.current?.focus()
  }

  useLayoutEffect(() => {
    if (!open) { setPosition(null); return }
    const update = () => {
      const rect = anchor.current?.getBoundingClientRect()
      if (!rect) return
      const width = Math.min(340, window.innerWidth - 24)
      const left = Math.max(12, Math.min(rect.left, window.innerWidth - width - 12))
      const below = window.innerHeight - rect.bottom - 20
      const above = rect.top - 20
      const flip = below < 220 && above > below
      setPosition({ width, left: left - rect.left, maxHeight: Math.max(100, Math.min(360, flip ? above : below)), ...(flip ? {bottom: 'calc(100% + 8px)'} : {top: 'calc(100% + 8px)'}) })
    }
    update()
    window.addEventListener('resize', update)
    return () => window.removeEventListener('resize', update)
  }, [open])

  useEffect(() => {
    if (!open) return undefined
    panel.current?.querySelector('button')?.focus({preventScroll:true})
    const outside = event => {
      if (!anchor.current?.contains(event.target) && !panel.current?.contains(event.target)) {
        setActiveHint(current => current === field ? null : current)
      }
    }
    const keyboard = event => {
      if (event.key === 'Escape') {
        event.preventDefault()
        event.stopPropagation()
        setActiveHint(current => current === field ? null : current)
        anchor.current?.focus()
      }
    }
    document.addEventListener('pointerdown', outside, true)
    document.addEventListener('keydown', keyboard, true)
    return () => {
      document.removeEventListener('pointerdown', outside, true)
      document.removeEventListener('keydown', keyboard, true)
    }
  }, [open, field, setActiveHint])

  if (!hasCharacterHint(field)) return null
  const [body, examples] = hints[field][km ? 'km' : 'en']
  return <span className="relative inline-flex shrink-0">
    <button ref={anchor} type="button" aria-label={km ? 'ការពន្យល់៖ ' + label : 'Help: ' + label}
      aria-haspopup="dialog" aria-expanded={open} aria-controls={open ? id : undefined}
      className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[var(--shadow-text-secondary)] transition hover:bg-black/5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#7945E7]"
      onClick={() => setActiveHint(current => current === field ? null : field)}>
      <Info size={16} strokeWidth={1.8} aria-hidden="true"/>
    </button>
    {open && (
      <div ref={panel} id={id} role="dialog" aria-label={label}
        className="absolute z-[150] box-border overflow-y-auto overscroll-contain rounded-2xl border border-gray-200 bg-white p-4 text-left text-[#171923] shadow-[0_12px_40px_rgba(17,24,39,0.16)]"
        style={{ ...(position || { left: 0, top: '100%', width: 320, visibility: 'hidden' }), overflowWrap: 'anywhere' }}>
        <div className="mb-3 flex items-start justify-between gap-3">
          <h3 className="min-w-0 text-sm font-semibold leading-relaxed">{label}</h3>
          <button type="button" aria-label={km ? 'បិទ' : 'Close'} onClick={() => close(true)}
            className="-mr-1 -mt-1 inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-gray-500 hover:bg-gray-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#7945E7]">
            <X size={16} aria-hidden="true"/>
          </button>
        </div>
        <p className="m-0 text-sm leading-[1.75] text-gray-700">{body}</p>
        <div className="mt-3 border-t border-gray-100 pt-3">
          <p className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-[#e5484d]">
  <img
    src="/assets/Icons/Hint.svg"
    alt=""
    className="h-[16px] w-[16px] shrink-0 object-contain"
  />
  {km ? 'ឧទាហរណ៍' : 'Examples'}
</p>
          {Array.isArray(examples) ? <dl className="m-0 space-y-2.5">
            {examples.map(([term, explanation]) => <div key={term} className="space-y-0.5">
              <dt className="text-xs font-semibold leading-relaxed">{term}</dt>
              <dd className="m-0 text-xs leading-[1.75] text-gray-600">{explanation}</dd>
            </div>)}
          </dl> : <p className="m-0 text-sm leading-[1.75] text-gray-700">{examples}</p>}
        </div>
      </div>)}
  </span>
}
