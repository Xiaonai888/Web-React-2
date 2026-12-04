import { registerTranslationNamespace } from '../i18n/registerTranslations'

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
export const CHARACTER_DISCOVERY_LIMIT = 10
export const CHARACTER_EVENT_PATH = '/event?author=character'
export function validCharacterDiscoveryId(value) { return typeof value === 'string' && UUID.test(value) }
export function characterDetailPath(id) {
  if (!validCharacterDiscoveryId(id)) throw new Error('Invalid character ID.')
  return `/event/characters/${id.toLowerCase()}`
}
export function relatedStoryPath(id) { return validCharacterDiscoveryId(id) ? `/story/${id.toLowerCase()}` : null }
export function parseRelatedStoryLink(value) {
  const input = typeof value === 'string' ? value.trim() : ''
  if (validCharacterDiscoveryId(input)) return input.toLowerCase()
  let url
  try { url = new URL(input) } catch { return null }
  if (url.protocol !== 'https:' || !['www.shadowerabook.site','shadowerabook.site'].includes(url.hostname) || url.port || url.username || url.password) return null
  const match = /^\/story\/([^/]+)\/?$/.exec(url.pathname)
  return match && validCharacterDiscoveryId(match[1]) ? match[1].toLowerCase() : null
}
const en = { tab:'Character',top:'Top 10 Characters',subtitle:'Discover characters readers are exploring this week.',detail:'Character Detail',empty:'No public characters yet.',loading:'Loading...',retry:'Retry',failed:'Unable to load characters.',notFound:'This character is no longer available.',views:'7-day views',readNow:'Read Now',readHint:'Discover more about this character in the story.',gallery:'Character Gallery',biography:'Biography',related:'Related Story (Optional)',relatedHint:'Link one of your published stories. Readers will see a Read Now button, not the URL.',search:'Search your published stories...',select:'Select your story',noStories:'No published stories found.',paste:'Paste Shadow story link',apply:'Apply',clear:'Remove story link',selected:'Selected story',invalidLink:'Use a valid Shadow story link.',loadMore:'Load more',close:'Close',back:'Back',nickname:'Nickname',gender:'Gender',age:'Age',role:'Role',birthday:'Birthday',height:'Height',occupation:'Occupation',personality:'Personality',relationships:'Relationships' }
const km = { tab:'តួអង្គ',top:'តួអង្គពេញនិយមទាំង ១០',subtitle:'ស្វែងរកតួអង្គដែលអ្នកអានចាប់អារម្មណ៍ក្នុងសប្តាហ៍នេះ។',detail:'ព័ត៌មានតួអង្គ',empty:'មិនទាន់មានតួអង្គសាធារណៈទេ។',loading:'កំពុងផ្ទុក...',retry:'សាកម្តងទៀត',failed:'មិនអាចផ្ទុកតួអង្គបានទេ។',notFound:'តួអង្គនេះមិនអាចមើលបានទៀតទេ។',views:'ចំនួនមើលក្នុង ៧ ថ្ងៃ',readNow:'អានឥឡូវនេះ',readHint:'ស្វែងយល់ពីតួអង្គនេះបន្ថែមតាមរយៈសាច់រឿង។',gallery:'រូបភាពតួអង្គ',biography:'ប្រវត្តិរូប',related:'រឿងដែលពាក់ព័ន្ធ (មិនបង្ខំ)',relatedHint:'ភ្ជាប់រឿងដែលអ្នកបានចេញផ្សាយ។ អ្នកអានឃើញតែប៊ូតុងអាន មិនឃើញតំណភ្ជាប់ទេ។',search:'ស្វែងរករឿងដែលបានចេញផ្សាយ...',select:'ជ្រើសរើសរឿង',noStories:'រកមិនឃើញរឿងដែលបានចេញផ្សាយទេ។',paste:'បញ្ចូលតំណរឿង Shadow',apply:'ភ្ជាប់',clear:'ដករឿងចេញ',selected:'រឿងដែលបានជ្រើសរើស',invalidLink:'សូមប្រើតំណរឿង Shadow ត្រឹមត្រូវ។',loadMore:'ផ្ទុកបន្ថែម',close:'បិទ',back:'ត្រឡប់',nickname:'ឈ្មោះហៅក្រៅ',gender:'ភេទ',age:'អាយុ',role:'តួនាទី',birthday:'ថ្ងៃកំណើត',height:'កម្ពស់',occupation:'មុខរបរ',personality:'អត្តចរិត',relationships:'ទំនាក់ទំនង' }
registerTranslationNamespace('characterDiscovery', { en, km, zh:en, ja:en, ko:en })
