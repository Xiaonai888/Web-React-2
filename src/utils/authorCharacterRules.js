import { registerTranslationNamespace } from '../i18n/registerTranslations'
import { validCharacterDiscoveryId } from './characterDiscoveryRules'
import { consentFields } from './authorCharacterSeoConsent.mjs'

export const CHARACTER_POLICY = Object.freeze({ starterSlots: 10, unlockedSlots: 100, followers: 10, episodes: 20, priceDiamonds: 10, galleryLimit: 4, profileBytes: 200 * 1024, galleryBytes: 500 * 1024 })
export const CHARACTER_FIELDS = Object.freeze({
  name: 200,
  nickname: 150,
  gender: 100,
  age: 100,
  role: 200,
  birthday: 100,
  height: 100,
  occupation: 200,
  personality: 5000,
  biography: 10000,
  relationships: 3000,
  private_notes: 5000,
  story_title: 200
})
export const emptyCharacter = () => ({ ...Object.fromEntries(Object.keys(CHARACTER_FIELDS).map(key => [key, ''])), profile_url: '', gallery_urls: [], visibility: 'private' })
export function characterPayload(value) {
  const fields = Object.fromEntries(
  Object.entries(CHARACTER_FIELDS)
    .filter(([key]) =>
      key !== 'story_title' ||
      Object.hasOwn(value, 'story_title')
    )
    .map(([key, max]) => {
      const text = String(value[key] ?? '').trim()

      if (Array.from(text).length > max) {
        throw new Error(
          `Invalid ${key}: maximum ${max} characters.`
        )
      }

      return [key, text]
    })
)
  if (!fields.name || !value.profile_url) throw new Error('Name and profile photo are required.')
  if (!['private', 'public'].includes(value.visibility)) throw new Error('Invalid visibility.')
  if (!Array.isArray(value.gallery_urls) || value.gallery_urls.length > CHARACTER_POLICY.galleryLimit) throw new Error('Maximum 4 gallery photos.')
  const urls = [value.profile_url, ...value.gallery_urls]
  if (urls.some(url => typeof url !== 'string' || !/^https:\/\/[^\s]+$/i.test(url)) || new Set(urls).size !== urls.length) throw new Error('Invalid or duplicate image URL.')
    const storyId = value.related_story_id

  if (
    storyId !== undefined &&
    storyId !== null &&
    !validCharacterDiscoveryId(storyId)
  ) {
    throw new Error('Invalid related story.')
  }

  return {
    ...fields,
    profile_url: value.profile_url,
    gallery_urls: value.gallery_urls,
    visibility: value.visibility,
    ...consentFields(value),
    ...(storyId === undefined ? {} : {
      related_story_id: storyId === null
        ? null
        : storyId.toLowerCase()
    })
  }
}
const en = { wallet:'Reader Wallet', balance:'Diamond balance', insufficient:'Not enough diamonds in your Reader Wallet.', walletUnavailable:'Reader Wallet is unavailable. Please retry.', retryPurchase:'Retry purchase', purchaseUnconfirmed:'Purchase not confirmed. Retry the same request before starting another purchase.', close:'Close', title:'Character Registration', add:'Add Character', edit:'Edit Character', used:'Character Slots', remaining:'Available', reward:'Unlock 100 Free Character Slots', followers:'Followers', episodes:'Published episodes in one story', unlocked:'100 free slots unlocked', buy:'Buy Extra Slots', price:'per slot · one-time purchase', search:'Search characters...', empty:'No characters found.', loading:'Loading...', retry:'Retry', save:'Save Character', saving:'Saving...', cancel:'Cancel', delete:'Delete', deleteConfirm:'Delete this character? Its slot will become available again.', profile:'Profile Photo', gallery:'Character Gallery', galleryHint:'Optional · full body, half body, outfits or expressions. Any aspect ratio.', upload:'Upload photo', uploadFailed:'Unable to upload photo. Please try again.',remove:'Remove', replace:'Replace', required:'Name and profile photo are required.', private:'Private', public:'Public', visibility:'Visibility', name:'Character Name', nickname:'Nickname', gender:'Gender', age:'Age', role:'Role', birthday:'Birthday', height:'Height', occupation:'Occupation', personality:'Personality', biography:'Biography', relationships:'Relationships', private_notes:'Private Notes', privateHint:'Private notes are never shown to readers.', back:'Back', noSlots:'No available character slots.', quantity:'Quantity', total:'Total', confirm:'Confirm purchase', buying:'Processing...', loadMore:'Load more', failed:'Request failed. Please try again.', discard:'Discard unsaved changes?', view:'View Character', purchased:'Purchased slots', notReady:'Character Registration service is not available yet.' }
const km = { wallet:'កាបូបអ្នកអាន', balance:'ពេជ្រនៅសល់', insufficient:'ពេជ្រក្នុងកាបូបអ្នកអានមិនគ្រប់គ្រាន់។', walletUnavailable:'មិនអាចផ្ទុកកាបូបអ្នកអានបានទេ។ សូមសាកម្តងទៀត។', retryPurchase:'សាកការទិញម្តងទៀត', purchaseUnconfirmed:'មិនទាន់បញ្ជាក់ការទិញ។ សូមសាកសំណើដដែល មុនចាប់ផ្តើមការទិញថ្មី។', close:'បិទ', title:'ការចុះឈ្មោះតួអង្គ', add:'បន្ថែមតួអង្គ', edit:'កែតួអង្គ', used:'ចំនួនតួអង្គ', remaining:'នៅសល់', reward:'ដោះសោ ១០០ តួអង្គឥតគិតថ្លៃ', followers:'អ្នកតាមដាន', episodes:'ភាគដែលបានចេញផ្សាយក្នុងរឿងតែមួយ', unlocked:'បានដោះសោ ១០០ តួអង្គឥតគិតថ្លៃ', buy:'ទិញកន្លែងបន្ថែម', price:'ក្នុងមួយតួ · ទិញម្តង', search:'ស្វែងរកតួអង្គ...', empty:'រកមិនឃើញតួអង្គ។', loading:'កំពុងផ្ទុក...', retry:'ព្យាយាមម្តងទៀត', save:'រក្សាទុកតួអង្គ', saving:'កំពុងរក្សាទុក...', cancel:'បោះបង់', delete:'លុប', deleteConfirm:'លុបតួអង្គនេះ? អ្នកនឹងទទួលបានកន្លែងទំនេរវិញ។', profile:'រូបប្រវត្តិរូប', gallery:'រូបភាពតួអង្គបន្ថែម', galleryHint:'មិនបង្ខំ · រូបពេញខ្លួន ពាក់កណ្តាលខ្លួន សម្លៀកបំពាក់ ឬទឹកមុខ។ គ្រប់សមាមាត្រ។', upload:'ផ្ទុករូបភាព', uploadFailed:'មិនអាចបង្ហោះរូបភាពបានទេ។ សូមសាកល្បងម្តងទៀត។', remove:'ដកចេញ', replace:'ប្តូររូប', required:'សូមបញ្ចូលឈ្មោះ និងរូបប្រវត្តិរូប។', private:'ឯកជន', public:'សាធារណៈ', visibility:'សិទ្ធិមើល', name:'ឈ្មោះតួអង្គ', nickname:'ឈ្មោះហៅក្រៅ', gender:'ភេទ', age:'អាយុ', role:'តួនាទី', birthday:'ថ្ងៃកំណើត', height:'កម្ពស់', occupation:'មុខរបរ', personality:'អត្តចរិត', biography:'ប្រវត្តិរូប', relationships:'ទំនាក់ទំនង', private_notes:'កំណត់ត្រាឯកជន', privateHint:'កំណត់ត្រាឯកជនមិនបង្ហាញដល់អ្នកអានទេ។', back:'ត្រឡប់', noSlots:'មិនមានកន្លែងទំនេរ។', quantity:'ចំនួន', total:'សរុប', confirm:'បញ្ជាក់ការទិញ', buying:'កំពុងដំណើរការ...', loadMore:'ផ្ទុកបន្ថែម', failed:'សំណើបរាជ័យ។ សូមសាកម្តងទៀត។', discard:'បោះបង់ការកែប្រែដែលមិនទាន់រក្សាទុក?', view:'មើលតួអង្គ', purchased:'កន្លែងដែលបានទិញ', notReady:'មុខងារចុះឈ្មោះតួអង្គមិនទាន់ដំណើរការ។' }
registerTranslationNamespace('authorCharacterRegistration', {
  en: {
    ...en,
    story_title: 'Story Title'
  },
  km: {
    ...km,
    story_title: 'ចំណងជើងរឿង'
  },
  zh: {
    ...en,
    story_title: '故事标题'
  },
  ja: {
    ...en,
    story_title: '作品タイトル'
  },
  ko: {
    ...en,
    story_title: '작품 제목'
  }
})
