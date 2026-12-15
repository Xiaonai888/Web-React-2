import { useEffect, useMemo, useRef, useState } from 'react'
import { useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { buildChatStoryPreviewDraft } from '../../utils/chatStoryPreviewDraft'
import { getDisplayLanguageId, getDisplayText, useDisplayTranslation } from '../../utils/displayLanguage'
import { registerTranslationNamespace } from '../../i18n/registerTranslations'
import { optimizeImageForUpload } from '../../utils/imageUploadOptimizer'
import { uploadMediaWithFallback } from '../../utils/uploadMediaWithFallback'
import { createChatStoryInlineUploadQueue, chatStoryPendingImageCount, chatStoryQueueUserId } from '../../utils/chatStoryInlineUploadQueue'
import { createUploadQueueManager } from '../../utils/uploadQueueManager'
import { encryptChatGalleryDraft, decryptChatGalleryDraft } from '../../utils/secureChatGalleryDraft'
import { ChatStoryNotificationSettings, normalizeChatNotification } from '../../components/chat-story/ChatStoryNotification'
import { createPortal } from 'react-dom'
import { isGuidePending } from '../../components/author/creation-guide/creationGuideProgress.mjs'
import { reportStoryCreationError } from '../../utils/reportStoryCreationError'

registerTranslationNamespace('chatStoryEditor', {
  "en": {
    "sendVoice": "Send voice",
    "uploadingVoice": "Uploading voice…",
    "voiceUploadFailed": "Voice upload failed. Your file is kept; try again.",
    "voiceBackendNeeded": "Voice upload needs the backend update.",
    "voiceCharacterRequired": "Choose a character before sending voice.",
    "voiceMessage": "Voice message",

    "failedUploadCharacterImage": "Failed to upload character image",
    "failedUploadChatImage": "Failed to upload Chat Story image",
    "missingImageUrl": "Image uploaded but image URL was missing",
    "character": "Character",
    "unnamed": "Unnamed",
    "unnamedCharacter": "Unnamed character",
    "editCharacterProfileImage": "Edit character profile image",
    "editProfile": "Edit Profile",
    "cancel": "Cancel",
    "confirm": "Confirm",
    "aside": "ASIDE",
    "editAside": "Edit aside",
    "chatStory": "Chat Story",
    "editImage": "Edit image",
    "toBeContinued": "to be continued",
    "authorsNote": "Author’s Note",
    "deleteAuthorsNote": "Delete author’s note",
    "editMessage": "Edit message",
    "above": "Above",
    "below": "Below",
    "modify": "Modify",
    "onRight": "On Right",
    "up": "Up",
    "down": "Down",
    "delete": "Delete",
    "chooseCharacterImage": "Choose character image",
    "newCharacter": "New character",
    "enterCharacterName": "Enter character name",
    "randomMale": "Random Male Character",
    "randomFemale": "Random Female Character",
    "saving": "Saving...",
    "dragDownToClose": "Drag down to close",
    "more": "More",
    "uploadAudio": "Upload Audio",
    "done": "Done",
    "editAuthorsNote": "Edit Author’s Note",
    "addAuthorsNote": "Add Author’s Note",
    "writeShortNote": "Write a short note for your readers.",
    "closeAuthorsNote": "Close author’s note",
    "authorNotePlaceholder": "Thank your readers, share a short update, or leave a message...",
    "saveAuthorsNote": "Save Author’s Note",
    "maximumAudio": "Maximum 1 minute · 5 MB",
    "closeAudioUpload": "Close audio upload",
    "removeSelectedAudio": "Remove selected audio",
    "dropAudioHere": "Drop audio here",
    "dropAudioHereOrChoose": "Drop audio here or choose from device",
    "audioFormats": "MP3, M4A, AAC, WAV or WebM",
    "chooseAnotherAudio": "Choose another audio",
    "episode1": "Episode 1",
    "newEpisode": "New Episode",
    "failedLoadCharacters": "Failed to load characters",
    "cannotConnectBackend": "Cannot connect to backend.",
    "failedLoadEpisode": "Failed to load Chat Story episode",
    "notChatStoryEpisode": "This episode is not a Chat Story episode",
    "episode": "Episode",
    "finishCurrentEdit": "Finish or cancel the current edit first.",
    "messageUpdated": "Message updated.",
    "chooseImageFile": "Please choose an image file.",
    "profileImageTooLarge": "Profile image must be 2 MB or smaller.",
    "failedLoadCharacterImages": "Failed to load character images",
    "noFemaleImages": "No female character images were found.",
    "noMaleImages": "No male character images were found.",
    "failedChooseRandom": "Failed to choose random character",
    "enterCharacterRequired": "Please enter a character name.",
    "female": "Female",
    "male": "Male",
    "failedAddCharacter": "Failed to add character",
    "sessionChanged": "Your login changed. Please sign in again.",
    "characterSavedMissing": "Character was saved but could not be loaded",
    "characterAdded": "Character added.",
    "authorNoteUpdated": "Author’s Note updated.",
    "authorNoteSaved": "Author’s Note saved.",
    "chooseAudioTypes": "Choose MP3, M4A, AAC, WAV or WebM audio.",
    "audioTooLarge": "Audio must be 5 MB or smaller.",
    "audioDuration": "Audio must be between 1 second and 1 minute.",
    "audioUnreadable": "This audio file cannot be read.",
    "audioInfoUnreadable": "Audio information could not be read. Try another file.",
    "imageTooLarge": "Image must be 8 MB or smaller.",
    "imageAdded": "Image added.",
    "failedUploadImage": "Failed to upload image",
    "chooseSchedule": "Please choose schedule date and time.",
    "failedPublishEpisode": "Failed to publish episode",
    "enterEpisodeTitleRequired": "Please enter an episode title.",
    "addOneMessage": "Add at least one Chat or ASIDE message.",
    "failedSaveEpisode": "Failed to save Chat Story episode",
    "episodeSavedMissingId": "Episode saved but episode id was missing",
    "episodeTitle": "Episode Title",
    "episodeTitleHelp": "Tap here to add or edit the episode title.",
    "chooseSpeaker": "Choose Speaker",
    "chooseSpeakerHelp": "Choose a character for Chat. Choose ASIDE for narration.",
    "addCharacter": "Add Character",
    "addCharacterHelp": "Create another character when your story needs one.",
    "writeMessage": "Write a Message",
    "writeMessageHelp": "Type and send a message. Tap a sent message to edit, insert above or below, move, or delete.",
    "notificationGuideTitle": "Notification",
    "notificationGuideHelp": "Tap the bell to add a notification from a character.",
    "stickerGuideTitle": "Sticker & Emoji",
    "stickerGuideHelp": "Tap the smile icon to add stickers or emoji.",
    "moreTools": "More Tools",
    "moreToolsHelp": "Open Audio and Author’s Note tools here.",
    "saveAndPublish": "Save and Publish",
    "savePublishHelp": "Tap Next to save the episode and open Publish settings.",
    "enterEpisodeTitle": "Enter episode title",
    "ok": "OK",
    "goBack": "Go back",
    "messageCount": "{{count}} message",
    "messagesCount": "{{count}} messages",
    "wordCount": "{{count}} word",
    "wordsCount": "{{count}} words",
    "savedIn": "Saved in {{time}}",
    "storyInfo": "Story Info",
    "characters": "Characters",
    "chat": "Chat",
    "publish": "Publish",
    "loadingCharacters": "Loading characters...",
    "startConversation": "Start your conversation",
    "startConversationHelp": "Choose one character below to write their message. Tap the same character again to deselect it and write narration without an avatar.",
    "next": "Next",
    "modifyMessage": "Modify message",
    "insertAbove": "Insert above selected message",
    "insertBelow": "Insert below selected message",
    "modifyMessagePrefix": "Modify message:",
    "asidePrefix": "ASIDE:",
    "messageSymbols": "Message symbols",
    "comingSoon": "Coming soon",
    "emojiComingSoon": "Emoji coming soon",
    "sendMessage": "Send message",
    "addImage": "Add image"
  },
  "km": {
    "sendVoice": "ផ្ញើសំឡេង",
    "uploadingVoice": "កំពុងផ្ទុកសំឡេង…",
    "voiceUploadFailed": "ផ្ទុកសំឡេងបរាជ័យ។ ឯកសារនៅដដែល សូមព្យាយាមម្ដងទៀត។",
    "voiceBackendNeeded": "មុខងារ Upload សំឡេងត្រូវការ Update Backend ជាមុន។",
    "voiceCharacterRequired": "សូមជ្រើសតួអង្គមុនផ្ញើសំឡេង។",
    "voiceMessage": "សារសំឡេង",

    "failedUploadCharacterImage": "មិនអាច Upload រូបតួអង្គបានទេ",
    "failedUploadChatImage": "មិនអាច Upload រូប Chat Story បានទេ",
    "missingImageUrl": "បាន Upload រូប ប៉ុន្តែមិនទទួលបាន Image URL",
    "character": "តួអង្គ",
    "unnamed": "គ្មានឈ្មោះ",
    "unnamedCharacter": "តួអង្គគ្មានឈ្មោះ",
    "editCharacterProfileImage": "កែរូប Profile តួអង្គ",
    "editProfile": "កែ Profile",
    "cancel": "បោះបង់",
    "confirm": "បញ្ជាក់",
    "aside": "ASIDE",
    "editAside": "កែ ASIDE",
    "chatStory": "Chat Story",
    "editImage": "កែរូបភាព",
    "toBeContinued": "មានបន្ត",
    "authorsNote": "កំណត់ចំណាំអ្នកនិពន្ធ",
    "deleteAuthorsNote": "លុបកំណត់ចំណាំអ្នកនិពន្ធ",
    "editMessage": "កែសារ",
    "above": "ខាងលើ",
    "below": "ខាងក្រោម",
    "modify": "កែប្រែ",
    "onRight": "ទៅខាងស្តាំ",
    "up": "ឡើង",
    "down": "ចុះ",
    "delete": "លុប",
    "chooseCharacterImage": "ជ្រើសរូបតួអង្គ",
    "newCharacter": "តួអង្គថ្មី",
    "enterCharacterName": "បញ្ចូលឈ្មោះតួអង្គ",
    "randomMale": "តួប្រុសចៃដន្យ",
    "randomFemale": "តួស្រីចៃដន្យ",
    "saving": "កំពុងរក្សាទុក...",
    "dragDownToClose": "អូសចុះក្រោមដើម្បីបិទ",
    "more": "បន្ថែម",
    "uploadAudio": "Upload សំឡេង",
    "done": "រួចរាល់",
    "editAuthorsNote": "កែកំណត់ចំណាំអ្នកនិពន្ធ",
    "addAuthorsNote": "បន្ថែមកំណត់ចំណាំអ្នកនិពន្ធ",
    "writeShortNote": "សរសេរកំណត់ចំណាំខ្លីសម្រាប់អ្នកអាន។",
    "closeAuthorsNote": "បិទកំណត់ចំណាំអ្នកនិពន្ធ",
    "authorNotePlaceholder": "អរគុណអ្នកអាន ចែករំលែកព័ត៌មានខ្លី ឬទុកសារ...",
    "saveAuthorsNote": "រក្សាទុកកំណត់ចំណាំអ្នកនិពន្ធ",
    "maximumAudio": "អតិបរមា 1 នាទី · 5 MB",
    "closeAudioUpload": "បិទការបញ្ចូលសំឡេង",
    "removeSelectedAudio": "ដកសំឡេងដែលបានជ្រើស",
    "dropAudioHere": "ទម្លាក់សំឡេងនៅទីនេះ",
    "dropAudioHereOrChoose": "ទម្លាក់សំឡេងនៅទីនេះ ឬជ្រើសពីឧបករណ៍",
    "audioFormats": "MP3, M4A, AAC, WAV ឬ WebM",
    "chooseAnotherAudio": "ជ្រើសសំឡេងផ្សេង",
    "episode1": "ភាគ 1",
    "newEpisode": "ភាគថ្មី",
    "failedLoadCharacters": "មិនអាចផ្ទុកតួអង្គបានទេ",
    "cannotConnectBackend": "មិនអាចភ្ជាប់ទៅ Backend បានទេ។",
    "failedLoadEpisode": "មិនអាចផ្ទុកភាគ Chat Story បានទេ",
    "notChatStoryEpisode": "ភាគនេះមិនមែនជា Chat Story ទេ",
    "episode": "ភាគ",
    "finishCurrentEdit": "សូមបញ្ចប់ ឬបោះបង់ការកែបច្ចុប្បន្នជាមុន។",
    "messageUpdated": "បានកែសារ។",
    "chooseImageFile": "សូមជ្រើសឯកសាររូបភាព។",
    "profileImageTooLarge": "រូប Profile ត្រូវមានទំហំ 2 MB ឬតូចជាងនេះ។",
    "failedLoadCharacterImages": "មិនអាចផ្ទុករូបតួអង្គបានទេ",
    "noFemaleImages": "រកមិនឃើញរូបតួស្រីទេ។",
    "noMaleImages": "រកមិនឃើញរូបតួប្រុសទេ។",
    "failedChooseRandom": "មិនអាចជ្រើសតួអង្គចៃដន្យបានទេ",
    "enterCharacterRequired": "សូមបញ្ចូលឈ្មោះតួអង្គ។",
    "female": "ស្រី",
    "male": "ប្រុស",
    "failedAddCharacter": "មិនអាចបន្ថែមតួអង្គបានទេ",
    "sessionChanged": "គណនីបានផ្លាស់ប្តូរ។ សូមចូលគណនីឡើងវិញ។",
    "characterSavedMissing": "បានរក្សាទុកតួអង្គ ប៉ុន្តែមិនអាចផ្ទុកវាបានទេ",
    "characterAdded": "បានបន្ថែមតួអង្គ។",
    "authorNoteUpdated": "បានកែកំណត់ចំណាំអ្នកនិពន្ធ។",
    "authorNoteSaved": "បានរក្សាទុកកំណត់ចំណាំអ្នកនិពន្ធ។",
    "chooseAudioTypes": "សូមជ្រើសសំឡេង MP3, M4A, AAC, WAV ឬ WebM។",
    "audioTooLarge": "សំឡេងត្រូវមានទំហំ 5 MB ឬតូចជាងនេះ។",
    "audioDuration": "សំឡេងត្រូវមានរយៈពេលពី 1 វិនាទី ដល់ 1 នាទី។",
    "audioUnreadable": "មិនអាចអានឯកសារសំឡេងនេះបានទេ។",
    "audioInfoUnreadable": "មិនអាចអានព័ត៌មានសំឡេងបានទេ។ សូមសាកឯកសារផ្សេង។",
    "imageTooLarge": "រូបភាពត្រូវមានទំហំ 8 MB ឬតូចជាងនេះ។",
    "imageAdded": "បានបន្ថែមរូបភាព។",
    "failedUploadImage": "មិនអាច Upload រូបភាពបានទេ",
    "chooseSchedule": "សូមជ្រើសកាលបរិច្ឆេទ និងម៉ោងកំណត់ពេល។",
    "failedPublishEpisode": "មិនអាច Publish ភាគបានទេ",
    "enterEpisodeTitleRequired": "សូមបញ្ចូលចំណងជើងភាគ។",
    "addOneMessage": "សូមបន្ថែមយ៉ាងហោចណាស់ 1 សារ Chat ឬ ASIDE។",
    "failedSaveEpisode": "មិនអាចរក្សាទុកភាគ Chat Story បានទេ",
    "episodeSavedMissingId": "បានរក្សាទុកភាគ ប៉ុន្តែមិនទទួលបាន Episode ID",
    "episodeTitle": "ចំណងជើងភាគ",
    "episodeTitleHelp": "ចុចទីនេះដើម្បីបន្ថែម ឬកែចំណងជើងភាគ។",
    "chooseSpeaker": "ជ្រើសអ្នកនិយាយ",
    "chooseSpeakerHelp": "ជ្រើសតួអង្គសម្រាប់ Chat។ ជ្រើស ASIDE សម្រាប់ការរៀបរាប់។",
    "addCharacter": "បន្ថែមតួអង្គ",
    "addCharacterHelp": "បង្កើតតួអង្គថ្មីនៅពេលរឿងរបស់អ្នកត្រូវការ។",
    "writeMessage": "សរសេរសារ",
    "writeMessageHelp": "វាយ និងផ្ញើសារ។ ចុចលើសារដើម្បីកែ បញ្ចូលសារខាងលើ ឬខាងក្រោម ផ្លាស់ទី ឬលុប។",
    "notificationGuideTitle": "Notification",
    "notificationGuideHelp": "ចុចរូបកណ្ដឹង ដើម្បីបន្ថែម Notification ពីតួអង្គ។",
    "stickerGuideTitle": "Sticker & Emoji",
    "stickerGuideHelp": "ចុចរូបមុខញញឹម ដើម្បីបន្ថែម Sticker ឬ Emoji។",
    "moreTools": "ឧបករណ៍បន្ថែម",
    "moreToolsHelp": "បើកឧបករណ៍សំឡេង និងកំណត់ចំណាំអ្នកនិពន្ធនៅទីនេះ។",
    "saveAndPublish": "រក្សាទុក និង Publish",
    "savePublishHelp": "ចុច បន្ទាប់ ដើម្បីរក្សាទុកភាគ និងបើកការកំណត់ Publish។",
    "enterEpisodeTitle": "បញ្ចូលចំណងជើងភាគ",
    "ok": "យល់ព្រម",
    "goBack": "ត្រឡប់ក្រោយ",
    "messageCount": "{{count}} សារ",
    "messagesCount": "{{count}} សារ",
    "wordCount": "{{count}} ពាក្យ",
    "wordsCount": "{{count}} ពាក្យ",
    "savedIn": "រក្សាទុកក្នុង {{time}}",
    "storyInfo": "ព័ត៌មានរឿង",
    "characters": "តួអង្គ",
    "chat": "Chat",
    "publish": "Publish",
    "loadingCharacters": "កំពុងផ្ទុកតួអង្គ...",
    "startConversation": "ចាប់ផ្តើមការសន្ទនា",
    "startConversationHelp": "ជ្រើសតួអង្គមួយខាងក្រោមដើម្បីសរសេរសារ។ ចុចតួអង្គដដែលម្តងទៀត ដើម្បីឈប់ជ្រើស ហើយសរសេរការរៀបរាប់ដោយគ្មាន Avatar។",
    "next": "បន្ទាប់",
    "modifyMessage": "កែសារ",
    "insertAbove": "បញ្ចូលខាងលើសារដែលបានជ្រើស",
    "insertBelow": "បញ្ចូលខាងក្រោមសារដែលបានជ្រើស",
    "modifyMessagePrefix": "កែសារ៖",
    "asidePrefix": "ASIDE៖",
    "messageSymbols": "និមិត្តសញ្ញាសារ",
    "comingSoon": "មកដល់ឆាប់ៗនេះ",
    "emojiComingSoon": "Emoji នឹងមកដល់ឆាប់ៗនេះ",
    "sendMessage": "ផ្ញើសារ",
    "addImage": "បន្ថែមរូបភាព"
  },
  "zh": {
    "sendVoice": "发送语音",
    "uploadingVoice": "正在上传语音…",
    "voiceUploadFailed": "语音上传失败，文件已保留，请重试。",
    "voiceBackendNeeded": "语音上传需要更新后端。",
    "voiceCharacterRequired": "发送语音前请选择角色。",
    "voiceMessage": "语音消息",

    "failedUploadCharacterImage": "无法上传角色图片",
    "failedUploadChatImage": "无法上传 Chat Story 图片",
    "missingImageUrl": "图片已上传，但未返回图片 URL",
    "character": "角色",
    "unnamed": "未命名",
    "unnamedCharacter": "未命名角色",
    "editCharacterProfileImage": "编辑角色头像",
    "editProfile": "编辑资料",
    "cancel": "取消",
    "confirm": "确认",
    "aside": "旁白",
    "editAside": "编辑旁白",
    "chatStory": "Chat Story",
    "editImage": "编辑图片",
    "toBeContinued": "未完待续",
    "authorsNote": "作者的话",
    "deleteAuthorsNote": "删除作者的话",
    "editMessage": "编辑消息",
    "above": "上方",
    "below": "下方",
    "modify": "修改",
    "onRight": "移到右侧",
    "up": "上移",
    "down": "下移",
    "delete": "删除",
    "chooseCharacterImage": "选择角色图片",
    "newCharacter": "新角色",
    "enterCharacterName": "输入角色名称",
    "randomMale": "随机男性角色",
    "randomFemale": "随机女性角色",
    "saving": "保存中...",
    "dragDownToClose": "向下拖动以关闭",
    "more": "更多",
    "uploadAudio": "上传音频",
    "done": "完成",
    "editAuthorsNote": "编辑作者的话",
    "addAuthorsNote": "添加作者的话",
    "writeShortNote": "给读者写一段简短的话。",
    "closeAuthorsNote": "关闭作者的话",
    "authorNotePlaceholder": "感谢读者、分享简短更新或留言...",
    "saveAuthorsNote": "保存作者的话",
    "maximumAudio": "最长 1 分钟 · 5 MB",
    "closeAudioUpload": "关闭音频上传",
    "removeSelectedAudio": "移除所选音频",
    "dropAudioHere": "将音频拖到这里",
    "dropAudioHereOrChoose": "将音频拖到这里或从设备选择",
    "audioFormats": "MP3、M4A、AAC、WAV 或 WebM",
    "chooseAnotherAudio": "选择其他音频",
    "episode1": "第 1 章",
    "newEpisode": "新章节",
    "failedLoadCharacters": "无法加载角色",
    "cannotConnectBackend": "无法连接后端。",
    "failedLoadEpisode": "无法加载 Chat Story 章节",
    "notChatStoryEpisode": "此章节不是 Chat Story 章节",
    "episode": "章节",
    "finishCurrentEdit": "请先完成或取消当前编辑。",
    "messageUpdated": "消息已更新。",
    "chooseImageFile": "请选择图片文件。",
    "profileImageTooLarge": "头像必须小于或等于 2 MB。",
    "failedLoadCharacterImages": "无法加载角色图片",
    "noFemaleImages": "未找到女性角色图片。",
    "noMaleImages": "未找到男性角色图片。",
    "failedChooseRandom": "无法随机选择角色",
    "enterCharacterRequired": "请输入角色名称。",
    "female": "女性",
    "male": "男性",
    "failedAddCharacter": "无法添加角色",
    "sessionChanged": "登录账号已变更，请重新登录。",
    "characterSavedMissing": "角色已保存，但无法重新加载",
    "characterAdded": "角色已添加。",
    "authorNoteUpdated": "作者的话已更新。",
    "authorNoteSaved": "作者的话已保存。",
    "chooseAudioTypes": "请选择 MP3、M4A、AAC、WAV 或 WebM 音频。",
    "audioTooLarge": "音频必须小于或等于 5 MB。",
    "audioDuration": "音频时长必须在 1 秒到 1 分钟之间。",
    "audioUnreadable": "无法读取此音频文件。",
    "audioInfoUnreadable": "无法读取音频信息。请尝试其他文件。",
    "imageTooLarge": "图片必须小于或等于 8 MB。",
    "imageAdded": "图片已添加。",
    "failedUploadImage": "无法上传图片",
    "chooseSchedule": "请选择定时日期和时间。",
    "failedPublishEpisode": "无法发布章节",
    "enterEpisodeTitleRequired": "请输入章节标题。",
    "addOneMessage": "请至少添加一条聊天消息或旁白。",
    "failedSaveEpisode": "无法保存 Chat Story 章节",
    "episodeSavedMissingId": "章节已保存，但缺少章节 ID",
    "episodeTitle": "章节标题",
    "episodeTitleHelp": "点击这里添加或编辑章节标题。",
    "chooseSpeaker": "选择发言角色",
    "chooseSpeakerHelp": "选择角色用于聊天，选择旁白用于叙述。",
    "addCharacter": "添加角色",
    "addCharacterHelp": "故事需要时创建新角色。",
    "writeMessage": "写消息",
    "writeMessageHelp": "输入并发送消息。点击已发送的消息可编辑、在上方或下方插入、移动或删除。",
    "notificationGuideTitle": "通知",
    "notificationGuideHelp": "点击铃铛，为角色添加通知。",
    "stickerGuideTitle": "贴纸与表情",
    "stickerGuideHelp": "点击笑脸图标添加贴纸或表情。",
    "moreTools": "更多工具",
    "moreToolsHelp": "在这里打开音频和作者的话工具。",
    "saveAndPublish": "保存并发布",
    "savePublishHelp": "点击“下一步”保存章节并打开发布设置。",
    "enterEpisodeTitle": "输入章节标题",
    "ok": "确定",
    "goBack": "返回",
    "messageCount": "{{count}} 条消息",
    "messagesCount": "{{count}} 条消息",
    "wordCount": "{{count}} 字",
    "wordsCount": "{{count}} 字",
    "savedIn": "保存于 {{time}}",
    "storyInfo": "故事信息",
    "characters": "角色",
    "chat": "聊天",
    "publish": "发布",
    "loadingCharacters": "正在加载角色...",
    "startConversation": "开始对话",
    "startConversationHelp": "选择下方一个角色来写消息。再次点击同一角色可取消选择，并以无头像的方式写旁白。",
    "next": "下一步",
    "modifyMessage": "修改消息",
    "insertAbove": "在所选消息上方插入",
    "insertBelow": "在所选消息下方插入",
    "modifyMessagePrefix": "修改消息：",
    "asidePrefix": "旁白：",
    "messageSymbols": "消息符号",
    "comingSoon": "即将推出",
    "emojiComingSoon": "Emoji 即将推出",
    "sendMessage": "发送消息",
    "addImage": "添加图片"
  },
  "ja": {
    "sendVoice": "音声を送信",
    "uploadingVoice": "音声をアップロード中…",
    "voiceUploadFailed": "音声を保持しています。アップロードを再試行してください。",
    "voiceBackendNeeded": "音声アップロードにはバックエンドの更新が必要です。",
    "voiceCharacterRequired": "音声を送信する前にキャラクターを選択してください。",
    "voiceMessage": "音声メッセージ",

    "failedUploadCharacterImage": "キャラクター画像をアップロードできませんでした",
    "failedUploadChatImage": "Chat Story 画像をアップロードできませんでした",
    "missingImageUrl": "画像はアップロードされましたが、画像 URL がありません",
    "character": "キャラクター",
    "unnamed": "名前なし",
    "unnamedCharacter": "名前なしキャラクター",
    "editCharacterProfileImage": "キャラクター画像を編集",
    "editProfile": "プロフィールを編集",
    "cancel": "キャンセル",
    "confirm": "確認",
    "aside": "ナレーション",
    "editAside": "ナレーションを編集",
    "chatStory": "Chat Story",
    "editImage": "画像を編集",
    "toBeContinued": "つづく",
    "authorsNote": "作者ノート",
    "deleteAuthorsNote": "作者ノートを削除",
    "editMessage": "メッセージを編集",
    "above": "上",
    "below": "下",
    "modify": "編集",
    "onRight": "右へ",
    "up": "上へ",
    "down": "下へ",
    "delete": "削除",
    "chooseCharacterImage": "キャラクター画像を選択",
    "newCharacter": "新しいキャラクター",
    "enterCharacterName": "キャラクター名を入力",
    "randomMale": "男性キャラクターをランダム選択",
    "randomFemale": "女性キャラクターをランダム選択",
    "saving": "保存中...",
    "dragDownToClose": "下にドラッグして閉じる",
    "more": "その他",
    "uploadAudio": "音声をアップロード",
    "done": "完了",
    "editAuthorsNote": "作者ノートを編集",
    "addAuthorsNote": "作者ノートを追加",
    "writeShortNote": "読者への短いメッセージを書きましょう。",
    "closeAuthorsNote": "作者ノートを閉じる",
    "authorNotePlaceholder": "読者への感謝、短い更新、メッセージなどを入力...",
    "saveAuthorsNote": "作者ノートを保存",
    "maximumAudio": "最大 1 分 · 5 MB",
    "closeAudioUpload": "音声アップロードを閉じる",
    "removeSelectedAudio": "選択した音声を削除",
    "dropAudioHere": "ここに音声をドロップ",
    "dropAudioHereOrChoose": "ここに音声をドロップするか端末から選択",
    "audioFormats": "MP3、M4A、AAC、WAV、WebM",
    "chooseAnotherAudio": "別の音声を選択",
    "episode1": "エピソード 1",
    "newEpisode": "新しいエピソード",
    "failedLoadCharacters": "キャラクターを読み込めませんでした",
    "cannotConnectBackend": "バックエンドに接続できません。",
    "failedLoadEpisode": "Chat Story エピソードを読み込めませんでした",
    "notChatStoryEpisode": "このエピソードは Chat Story ではありません",
    "episode": "エピソード",
    "finishCurrentEdit": "現在の編集を完了またはキャンセルしてください。",
    "messageUpdated": "メッセージを更新しました。",
    "chooseImageFile": "画像ファイルを選択してください。",
    "profileImageTooLarge": "プロフィール画像は 2 MB 以下にしてください。",
    "failedLoadCharacterImages": "キャラクター画像を読み込めませんでした",
    "noFemaleImages": "女性キャラクター画像が見つかりませんでした。",
    "noMaleImages": "男性キャラクター画像が見つかりませんでした。",
    "failedChooseRandom": "ランダムなキャラクターを選べませんでした",
    "enterCharacterRequired": "キャラクター名を入力してください。",
    "female": "女性",
    "male": "男性",
    "failedAddCharacter": "キャラクターを追加できませんでした",
    "sessionChanged": "ログインアカウントが変更されました。再度ログインしてください。",
    "characterSavedMissing": "キャラクターは保存されましたが読み込めませんでした",
    "characterAdded": "キャラクターを追加しました。",
    "authorNoteUpdated": "作者ノートを更新しました。",
    "authorNoteSaved": "作者ノートを保存しました。",
    "chooseAudioTypes": "MP3、M4A、AAC、WAV、WebM の音声を選択してください。",
    "audioTooLarge": "音声は 5 MB 以下にしてください。",
    "audioDuration": "音声は1秒から1分の長さにしてください。",
    "audioUnreadable": "この音声ファイルを読み込めません。",
    "audioInfoUnreadable": "音声情報を読み込めません。別のファイルを試してください。",
    "imageTooLarge": "画像は 8 MB 以下にしてください。",
    "imageAdded": "画像を追加しました。",
    "failedUploadImage": "画像をアップロードできませんでした",
    "chooseSchedule": "予約日時を選択してください。",
    "failedPublishEpisode": "エピソードを公開できませんでした",
    "enterEpisodeTitleRequired": "エピソードタイトルを入力してください。",
    "addOneMessage": "Chat またはナレーションを1件以上追加してください。",
    "failedSaveEpisode": "Chat Story エピソードを保存できませんでした",
    "episodeSavedMissingId": "エピソードは保存されましたが ID がありません",
    "episodeTitle": "エピソードタイトル",
    "episodeTitleHelp": "ここをタップしてエピソードタイトルを追加または編集します。",
    "chooseSpeaker": "話者を選択",
    "chooseSpeakerHelp": "Chat 用のキャラクターを選択します。ナレーションには ASIDE を選択します。",
    "addCharacter": "キャラクターを追加",
    "addCharacterHelp": "物語に必要なとき、新しいキャラクターを作成します。",
    "writeMessage": "メッセージを書く",
    "writeMessageHelp": "メッセージを入力して送信します。送信済みメッセージをタップすると編集、上下への挿入、移動、削除ができます。",
    "notificationGuideTitle": "通知",
    "notificationGuideHelp": "ベルをタップしてキャラクターの通知を追加します。",
    "stickerGuideTitle": "スタンプと絵文字",
    "stickerGuideHelp": "笑顔のアイコンをタップしてスタンプや絵文字を追加します。",
    "moreTools": "その他のツール",
    "moreToolsHelp": "音声と作者ノートのツールをここから開きます。",
    "saveAndPublish": "保存して公開",
    "savePublishHelp": "「次へ」をタップしてエピソードを保存し、公開設定を開きます。",
    "enterEpisodeTitle": "エピソードタイトルを入力",
    "ok": "OK",
    "goBack": "戻る",
    "messageCount": "{{count}} 件のメッセージ",
    "messagesCount": "{{count}} 件のメッセージ",
    "wordCount": "{{count}} 語",
    "wordsCount": "{{count}} 語",
    "savedIn": "{{time}} で保存",
    "storyInfo": "ストーリー情報",
    "characters": "キャラクター",
    "chat": "チャット",
    "publish": "公開",
    "loadingCharacters": "キャラクターを読み込み中...",
    "startConversation": "会話を始める",
    "startConversationHelp": "下のキャラクターを1人選んでメッセージを書きます。同じキャラクターをもう一度タップすると選択を解除し、アバターなしのナレーションを書けます。",
    "next": "次へ",
    "modifyMessage": "メッセージを編集",
    "insertAbove": "選択したメッセージの上に挿入",
    "insertBelow": "選択したメッセージの下に挿入",
    "modifyMessagePrefix": "メッセージを編集：",
    "asidePrefix": "ナレーション：",
    "messageSymbols": "メッセージ記号",
    "comingSoon": "近日公開",
    "emojiComingSoon": "絵文字は近日公開",
    "sendMessage": "メッセージを送信",
    "addImage": "画像を追加"
  },
  "ko": {
    "sendVoice": "음성 보내기",
    "uploadingVoice": "음성 업로드 중…",
    "voiceUploadFailed": "파일이 유지됩니다. 음성 업로드를 다시 시도하세요.",
    "voiceBackendNeeded": "음성 업로드에는 백엔드 업데이트가 필요합니다.",
    "voiceCharacterRequired": "음성을 보내기 전에 캐릭터를 선택하세요.",
    "voiceMessage": "음성 메시지",

    "failedUploadCharacterImage": "캐릭터 이미지를 업로드하지 못했습니다",
    "failedUploadChatImage": "Chat Story 이미지를 업로드하지 못했습니다",
    "missingImageUrl": "이미지는 업로드되었지만 이미지 URL이 없습니다",
    "character": "캐릭터",
    "unnamed": "이름 없음",
    "unnamedCharacter": "이름 없는 캐릭터",
    "editCharacterProfileImage": "캐릭터 프로필 이미지 편집",
    "editProfile": "프로필 편집",
    "cancel": "취소",
    "confirm": "확인",
    "aside": "나레이션",
    "editAside": "나레이션 편집",
    "chatStory": "Chat Story",
    "editImage": "이미지 편집",
    "toBeContinued": "계속",
    "authorsNote": "작가 노트",
    "deleteAuthorsNote": "작가 노트 삭제",
    "editMessage": "메시지 편집",
    "above": "위",
    "below": "아래",
    "modify": "수정",
    "onRight": "오른쪽으로",
    "up": "위로",
    "down": "아래로",
    "delete": "삭제",
    "chooseCharacterImage": "캐릭터 이미지 선택",
    "newCharacter": "새 캐릭터",
    "enterCharacterName": "캐릭터 이름 입력",
    "randomMale": "남성 캐릭터 무작위 선택",
    "randomFemale": "여성 캐릭터 무작위 선택",
    "saving": "저장 중...",
    "dragDownToClose": "아래로 드래그하여 닫기",
    "more": "더보기",
    "uploadAudio": "오디오 업로드",
    "done": "완료",
    "editAuthorsNote": "작가 노트 편집",
    "addAuthorsNote": "작가 노트 추가",
    "writeShortNote": "독자를 위한 짧은 메모를 작성하세요.",
    "closeAuthorsNote": "작가 노트 닫기",
    "authorNotePlaceholder": "독자에게 감사하거나 짧은 업데이트 또는 메시지를 남겨 보세요...",
    "saveAuthorsNote": "작가 노트 저장",
    "maximumAudio": "최대 1분 · 5 MB",
    "closeAudioUpload": "오디오 업로드 닫기",
    "removeSelectedAudio": "선택한 오디오 제거",
    "dropAudioHere": "여기에 오디오 놓기",
    "dropAudioHereOrChoose": "여기에 오디오를 놓거나 기기에서 선택",
    "audioFormats": "MP3, M4A, AAC, WAV 또는 WebM",
    "chooseAnotherAudio": "다른 오디오 선택",
    "episode1": "에피소드 1",
    "newEpisode": "새 에피소드",
    "failedLoadCharacters": "캐릭터를 불러오지 못했습니다",
    "cannotConnectBackend": "백엔드에 연결할 수 없습니다.",
    "failedLoadEpisode": "Chat Story 에피소드를 불러오지 못했습니다",
    "notChatStoryEpisode": "이 에피소드는 Chat Story 에피소드가 아닙니다",
    "episode": "에피소드",
    "finishCurrentEdit": "현재 편집을 먼저 완료하거나 취소해 주세요.",
    "messageUpdated": "메시지가 업데이트되었습니다.",
    "chooseImageFile": "이미지 파일을 선택해 주세요.",
    "profileImageTooLarge": "프로필 이미지는 2 MB 이하여야 합니다.",
    "failedLoadCharacterImages": "캐릭터 이미지를 불러오지 못했습니다",
    "noFemaleImages": "여성 캐릭터 이미지를 찾지 못했습니다.",
    "noMaleImages": "남성 캐릭터 이미지를 찾지 못했습니다.",
    "failedChooseRandom": "무작위 캐릭터를 선택하지 못했습니다",
    "enterCharacterRequired": "캐릭터 이름을 입력해 주세요.",
    "female": "여성",
    "male": "남성",
    "failedAddCharacter": "캐릭터를 추가하지 못했습니다",
    "sessionChanged": "로그인 계정이 변경되었습니다. 다시 로그인해 주세요.",
    "characterSavedMissing": "캐릭터는 저장되었지만 불러오지 못했습니다",
    "characterAdded": "캐릭터가 추가되었습니다.",
    "authorNoteUpdated": "작가 노트가 업데이트되었습니다.",
    "authorNoteSaved": "작가 노트가 저장되었습니다.",
    "chooseAudioTypes": "MP3, M4A, AAC, WAV 또는 WebM 오디오를 선택해 주세요.",
    "audioTooLarge": "오디오는 5 MB 이하여야 합니다.",
    "audioDuration": "오디오는 1초에서 1분 사이여야 합니다.",
    "audioUnreadable": "이 오디오 파일을 읽을 수 없습니다.",
    "audioInfoUnreadable": "오디오 정보를 읽을 수 없습니다. 다른 파일을 시도해 주세요.",
    "imageTooLarge": "이미지는 8 MB 이하여야 합니다.",
    "imageAdded": "이미지가 추가되었습니다.",
    "failedUploadImage": "이미지를 업로드하지 못했습니다",
    "chooseSchedule": "예약 날짜와 시간을 선택해 주세요.",
    "failedPublishEpisode": "에피소드를 게시하지 못했습니다",
    "enterEpisodeTitleRequired": "에피소드 제목을 입력해 주세요.",
    "addOneMessage": "Chat 또는 나레이션 메시지를 최소 1개 추가하세요.",
    "failedSaveEpisode": "Chat Story 에피소드를 저장하지 못했습니다",
    "episodeSavedMissingId": "에피소드는 저장되었지만 ID가 없습니다",
    "episodeTitle": "에피소드 제목",
    "episodeTitleHelp": "여기를 눌러 에피소드 제목을 추가하거나 편집합니다.",
    "chooseSpeaker": "화자 선택",
    "chooseSpeakerHelp": "Chat에는 캐릭터를 선택하고, 나레이션에는 ASIDE를 선택하세요.",
    "addCharacter": "캐릭터 추가",
    "addCharacterHelp": "스토리에 필요할 때 새 캐릭터를 만드세요.",
    "writeMessage": "메시지 작성",
    "writeMessageHelp": "메시지를 입력하고 전송하세요. 보낸 메시지를 누르면 수정, 위아래 삽입, 이동 또는 삭제할 수 있습니다.",
    "notificationGuideTitle": "알림",
    "notificationGuideHelp": "벨 아이콘을 눌러 캐릭터의 알림을 추가하세요.",
    "stickerGuideTitle": "스티커 및 이모지",
    "stickerGuideHelp": "웃는 얼굴 아이콘을 눌러 스티커나 이모지를 추가하세요.",
    "moreTools": "추가 도구",
    "moreToolsHelp": "오디오와 작가 노트 도구를 여기에서 엽니다.",
    "saveAndPublish": "저장 및 게시",
    "savePublishHelp": "다음을 눌러 에피소드를 저장하고 게시 설정을 여세요.",
    "enterEpisodeTitle": "에피소드 제목 입력",
    "ok": "확인",
    "goBack": "뒤로 가기",
    "messageCount": "메시지 {{count}}개",
    "messagesCount": "메시지 {{count}}개",
    "wordCount": "{{count}}단어",
    "wordsCount": "{{count}}단어",
    "savedIn": "{{time}}에 저장",
    "storyInfo": "스토리 정보",
    "characters": "캐릭터",
    "chat": "채팅",
    "publish": "게시",
    "loadingCharacters": "캐릭터 불러오는 중...",
    "startConversation": "대화를 시작하세요",
    "startConversationHelp": "아래에서 캐릭터 한 명을 선택해 메시지를 작성하세요. 같은 캐릭터를 다시 누르면 선택이 해제되고 아바타 없는 나레이션을 작성할 수 있습니다.",
    "next": "다음",
    "modifyMessage": "메시지 수정",
    "insertAbove": "선택한 메시지 위에 삽입",
    "insertBelow": "선택한 메시지 아래에 삽입",
    "modifyMessagePrefix": "메시지 수정:",
    "asidePrefix": "나레이션:",
    "messageSymbols": "메시지 기호",
    "comingSoon": "곧 출시",
    "emojiComingSoon": "이모지는 곧 제공됩니다",
    "sendMessage": "메시지 보내기",
    "addImage": "이미지 추가"
  }
})

import { ImageSourceSheet } from './ChatStoryCharactersPage'
import { PublishSettingsSheet } from './EpisodeEditorPage'
import { SuccessModal } from './PublishEpisodePage'
import ChatStoryEditorGuide from '../../components/chat-story/ChatStoryEditorGuide'
import ChatStoryStickerPicker from '../../components/chat-story/ChatStoryStickerPicker'
import { useStoryPublishAgreementGate } from '../../components/author/StoryPublishAgreementModal'

const API_BASE_URL =
  import.meta.env.VITE_API_URL ||
  (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1'
    ? 'http://localhost:5000'
    : 'https://shadow-backend-kucw.onrender.com')

const CHAT_STORY_GENRES = [
  'Romance',
  'Fantasy',
  'Action',
  'Adventure',
  'Comedy',
  'Drama',
  'School Life',
  'Historical',
  'Mystery',
  'Horror',
  'Thriller',
  'Sci-Fi',
  'System',
  'Isekai',
  'Supernatural',
  'Martial Arts',
  'Revenge',
  'CEO',
  'Slow Burn',
  'Enemies to Lovers',
  'Time Travel',
  'Strong Female Lead',
  'Hidden Identity',
  'Royalty',
  'Magic',
  'Second Chance',
  'Cold Male Lead',
  'BL',
  'GL',
  'LGBTQ+',
]


function formatDisplayNumber(value) {
  return new Intl.NumberFormat(getDisplayLanguageId()).format(Number(value || 0))
}

function getAuthToken() {
  return (
    localStorage.getItem('shadow_reader_token') ||
    sessionStorage.getItem('shadow_reader_token') ||
    ''
  )
}

function dataUrlToFile(dataUrl, fileName) {
  const [header, base64] = String(dataUrl).split(',')
  const mime = header.match(/data:(.*?);base64/)?.[1] || 'image/jpeg'
  const binary = atob(base64)
  const bytes = new Uint8Array(binary.length)

  for (let index = 0; index < binary.length; index += 1) {
    bytes[index] = binary.charCodeAt(index)
  }

  return new File([bytes], fileName, { type: mime })
}

async function uploadCharacterImage(token, imageDataUrl, storyId, index, options = {}) {
  if (!options.file && !String(imageDataUrl || '').startsWith('data:image/')) {
    return imageDataUrl || null
  }

  const file = options.file || (await optimizeImageForUpload(dataUrlToFile(
    imageDataUrl,
    `chat-character-${storyId}-${index + 1}-${Date.now()}.jpg`
  ), {
    preset: 'avatar',
    maxSourceBytes: 2 * 1024 * 1024,
    signal: options.signal,
  })).file
  if (!file?.size || file.size > 2 * 1024 * 1024) {
    throw new Error(getDisplayText('chatStoryEditor.profileImageTooLarge'))
  }

    const data = await uploadMediaWithFallback({
    file,
    category: 'chat_story_character',
    token,
    apiBaseUrl: API_BASE_URL,
    signal: options.signal,
    onProgress: options.onProgress,
  })
  
  const imageUrl = String(data?.image_url || data?.imageUrl || '').trim()
  if (!/^https?:\/\//i.test(imageUrl)) {
    throw new Error(getDisplayText('chatStoryEditor.missingImageUrl'))
  }
  return imageUrl
}

async function uploadEpisodeImage(token, file) {
  let selected = file
  try {
    selected = (await optimizeImageForUpload(file, { preset: 'post' })).file
  } catch (error) {
    if (['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) throw error
  }

  const data = await uploadMediaWithFallback({
    file: selected,
    category: 'chat_story_episode',
    token,
    apiBaseUrl: API_BASE_URL,
  })
  
  const imageUrl = data.image_url || data.imageUrl || ''
  if (!/^https?:\/\//i.test(imageUrl)) {
    throw new Error(getDisplayText('chatStoryEditor.missingImageUrl'))
  }
  return imageUrl
}


function safeChatStoryAudioUrl(value) {
  const source = String(value || '').trim()
  try {
    const url = new URL(source)
    if (url.protocol === 'https:' && !url.username && !url.password) return url.href
    if (url.protocol === 'blob:' && url.origin === window.location.origin) return url.href
  } catch {}
  return ''
}

function setSafeChatStoryAudio(node, value) {
  if (!node) return
  const source = safeChatStoryAudioUrl(value)
  if (!source) {
    node.removeAttribute('src')
    return
  }
  if (node.getAttribute('src') !== source) node.src = source
}

function safeChatCharacterImageUrl(value) {
  const source = String(value || '').trim()
  if (!source) return ''
  if (/^data:image\/(?:png|jpe?g|gif|webp|avif|bmp|heic|heif);base64,[a-z0-9+/=\s]+$/i.test(source)) return source
  try {
    const url = new URL(source, window.location.origin)
    if (url.protocol === 'http:' || url.protocol === 'https:') return url.href
    if (url.protocol === 'blob:' && url.origin === window.location.origin) return url.href
  } catch {
    return ''
  }
  return ''
}

function mapCharacter(character) {
  const group = character.role_group || 'background'

  return {
    id: character.id,
    nickname: character.nickname || '',
    image: character.avatar_url || '',
    group,
    avatarSource: character.avatar_source || 'device',
isLead: character.is_lead === true,
chatSide:
  character.chat_side ||
  (group === 'main' ? 'right' : 'left'),
gender: character.gender || '',
    birthday: character.birthday || '',
    heightCm: character.height_cm || '',
    occupation: character.occupation || '',
    personality: character.personality || '',
    relationship: character.relationship || '',
    bio: character.bio || '',
  }
}

function countWords(value) {
  const text = String(value || '').trim()
  if (!text) return 0

  if (typeof Intl?.Segmenter === 'function') {
    return [...new Intl.Segmenter(undefined, { granularity: 'word' }).segment(text)]
      .filter((item) => item.isWordLike).length
  }

  return text.split(/\s+/u).filter(Boolean).length
}

const MESSAGE_SYMBOLS = ['(...)', '—', '…', '?!', '♡', '✦', '☁', '「」', '♪']
const MAX_AUDIO_SIZE_BYTES = 5 * 1024 * 1024
const MAX_AUDIO_DURATION_SECONDS = 60
const MIN_AUDIO_DURATION_SECONDS = 1
const AUDIO_ACCEPT =
  'audio/mpeg,audio/mp4,audio/aac,audio/wav,audio/x-wav,audio/webm,.mp3,.m4a,.aac,.wav,.webm'
function makeId() {
  if (globalThis.crypto?.randomUUID) return globalThis.crypto.randomUUID()
  return `${Date.now()}-${Math.random().toString(36).slice(2)}`
}

function Step({ number, title, active, done }) {
  return (
    <div className="flex min-w-0 items-center gap-1.5">
      <div
        className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[11px] font-extrabold ${
          active
            ? 'bg-[var(--shadow-text-primary)] text-[var(--shadow-bg-surface)]'
            : done
              ? 'bg-[#eafaf2] text-[#16803c]'
              : 'bg-[var(--shadow-bg-soft)] text-[var(--shadow-text-tertiary)]'
        }`}
      >
        {done ? <i className="fa-solid fa-check text-[10px]" /> : number}
      </div>
      <div
        className={`line-clamp-1 text-[10px] font-extrabold ${
          active ? 'text-[var(--shadow-text-primary)]' : done ? 'text-[#16803c]' : 'text-[var(--shadow-text-tertiary)]'
        }`}
      >
        {title}
      </div>
    </div>
  )
}

function CharacterAvatar({ character, selected, onClick }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`w-[52px] shrink-0 rounded-[10px] py-1 text-center transition active:scale-[0.97] ${
  selected ? 'bg-[var(--shadow-bg-hover)]' : 'bg-transparent'
}`}
      aria-pressed={selected}
    >
      <span
        className={`relative mx-auto flex h-[40px] w-[40px] items-center justify-center overflow-hidden rounded-full bg-[var(--shadow-bg-soft)] transition ${
          selected
            ? 'ring-[3px] ring-[#7c3aed] ring-offset-1 ring-offset-[var(--shadow-bg-surface)]'
            : 'ring-1 ring-inset ring-[var(--shadow-border)]'
        }`}
      >
        {character.image ? (
          <img
            src={safeChatCharacterImageUrl(character.image)}
            alt={character.nickname || getDisplayText('chatStoryEditor.character')}
            className="h-full w-full object-cover"
          />
        ) : (
          <i className="fa-solid fa-user text-[18px] text-[#9b87c9]" />
        )}

        
      </span>

      <span
        className={`mt-1 block truncate text-[8.5px] font-semibold ${
  selected ? 'text-[#7c3aed]' : 'text-[var(--shadow-text-secondary)]'
}`}
      >
        {character.nickname || getDisplayText('chatStoryEditor.unnamed')}
      </span>
    </button>
  )
}

function CharacterQuickPopup({
  character,
  onClose,
  onConfirm,
  onEditProfile,
}) {
  if (!character) return null

  return (
    <div
      className="fixed inset-0 z-[260] flex items-center justify-center bg-black/55 px-5"
      onClick={onClose}
    >
      <section
        className="w-full max-w-[360px] rounded-[28px] bg-[var(--shadow-bg-surface)] px-6 pb-6 pt-7 shadow-2xl"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex justify-center">
          <button
            type="button"
            onClick={onEditProfile}
            className="relative active:scale-[0.98]"
            aria-label={getDisplayText('chatStoryEditor.editCharacterProfileImage')}
          >
            <span className="flex h-28 w-28 items-center justify-center overflow-hidden rounded-full bg-[var(--shadow-bg-soft)] ring-1 ring-[var(--shadow-border)]">
              {character.image ? (
                <img
                  src={safeChatCharacterImageUrl(character.image)}
                  alt={character.nickname || getDisplayText('chatStoryEditor.character')}
                  className="h-full w-full object-cover"
                />
              ) : (
                <i className="fa-solid fa-user text-[38px] text-[#9b87c9]" />
              )}
            </span>

            <span className="absolute bottom-0 right-0 flex h-10 w-10 items-center justify-center rounded-full border-[3px] border-[var(--shadow-bg-surface)] bg-[var(--shadow-text-primary)] text-[var(--shadow-bg-surface)] shadow-md">
              <i className="fa-solid fa-camera text-[13px]" />
            </span>
          </button>
        </div>

        <button
          type="button"
          onClick={onEditProfile}
          className="mt-7 flex h-14 w-full items-center justify-between rounded-full bg-[var(--shadow-bg-soft)] px-5 text-[var(--shadow-text-primary)] active:bg-[var(--shadow-bg-soft)]"
        >
          <span className="min-w-0 flex-1 truncate text-center text-[16px] font-medium">
            {character.nickname || getDisplayText('chatStoryEditor.unnamedCharacter')}
          </span>

          <i className="fa-regular fa-pen-to-square ml-3 shrink-0 text-[17px] text-[var(--shadow-text-tertiary)]" />
        </button>

        <button
          type="button"
          onClick={onEditProfile}
          className="mx-auto mt-5 flex items-center justify-center gap-2 px-4 py-2 text-[14px] font-medium text-[#7c3aed] active:opacity-60"
        >
          {getDisplayText('chatStoryEditor.editProfile')}
          <i className="fa-solid fa-angles-right text-[10px]" />
        </button>

        <div className="mt-5 grid grid-cols-2 gap-3">
          <button
            type="button"
            onClick={onClose}
            className="h-12 rounded-full bg-[var(--shadow-bg-soft)] text-[14px] font-medium text-[var(--shadow-text-secondary)] active:scale-[0.98]"
          >
            {getDisplayText('chatStoryEditor.cancel')}
          </button>

          <button
            type="button"
            onClick={onConfirm}
            className="h-12 rounded-full bg-gradient-to-r from-[#9362ef] to-[#6d42db] text-[14px] font-medium text-white shadow-sm active:scale-[0.98]"
          >
            {getDisplayText('chatStoryEditor.confirm')}
          </button>
        </div>
      </section>
    </div>
  )
}

function AsideAvatar({ active, onClick }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`w-[52px] shrink-0 rounded-[10px] py-1 text-center transition active:scale-[0.97] ${
  active ? 'bg-[var(--shadow-bg-hover)]' : 'bg-transparent'
}`}
      aria-pressed={active}
    >
      <span
        className={`relative mx-auto flex h-[40px] w-[40px] items-center justify-center rounded-full transition ${
  active
    ? 'bg-[var(--shadow-bg-soft)] text-[#7c3aed] ring-[3px] ring-inset ring-[#7c3aed]'
    : 'bg-[var(--shadow-bg-soft)] text-[var(--shadow-text-secondary)] ring-1 ring-inset ring-[var(--shadow-border)]'
}`}
      >
        <i className="fa-solid fa-align-left text-[14px]" />
      </span>

      <span
        className={`mt-1 block truncate text-[8.5px] font-semibold ${
  active ? 'text-[#7c3aed]' : 'text-[var(--shadow-text-secondary)]'
}`}
      >
        {getDisplayText('chatStoryEditor.aside')}
      </span>
    </button>
  )
}

function AsideMessage({
  message,
  active,
  onEdit,
  onElementRef,
}) {
  return (
    <div
      ref={(node) => onElementRef(message.id, node)}
      data-message-id={message.id}
      className="group mx-auto flex max-w-[88%] items-center justify-center gap-2 py-2"
    >
      <div
        className={`min-w-0 max-w-[calc(100%-34px)] whitespace-pre-wrap break-words [overflow-wrap:anywhere] rounded-[18px] bg-[var(--shadow-bg-soft)] px-4 py-3 text-center text-[13px] leading-6 text-[var(--shadow-text-secondary)] ${
  active
  ? 'ring-1 ring-[#f59e0b]'
  : ''
}`}
      >
        {message.text}
      </div>

      <button
        type="button"
        onClick={() => onEdit(message.id)}
        className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full active:scale-95 ${
          active
            ? 'bg-[var(--shadow-bg-soft)] text-[#7c3aed]'
            : 'text-[var(--shadow-text-disabled)] active:bg-[var(--shadow-bg-soft)]'
        }`}
        aria-label={getDisplayText('chatStoryEditor.editAside')}
      >
        <ToolbarIcon name="modify" className="h-[12px] w-[12px]" />
      </button>
    </div>
  )
}

function NotificationAvatarChoice({ active, onClick }) {
  return (
    <button type="button" onClick={onClick} aria-label="Add notification" data-guide="notification"
      className={`w-[56px] shrink-0 rounded-[10px] py-1 text-center transition active:scale-[0.97] ${active ? 'bg-[var(--shadow-bg-hover)]' : ''}`}>
      <span className={`mx-auto flex h-[40px] w-[40px] items-center justify-center rounded-full ${active ? 'text-[#7c3aed] ring-[3px] ring-inset ring-[#7c3aed]' : 'text-[var(--shadow-text-secondary)] ring-1 ring-inset ring-[var(--shadow-border)]'} bg-[var(--shadow-bg-soft)]`}>
        <i className="fa-regular fa-bell text-[16px]" />
      </span>
      <span className="mt-1 block truncate text-[8px] font-semibold text-[var(--shadow-text-secondary)]">Notification</span>
    </button>
  )
}

function NotificationTimelineMessage({ message, character, active, onEdit, onElementRef }) {
  return (
    <div ref={(node) => onElementRef(message.id, node)} data-message-id={message.id}
      className="mx-auto my-2 w-full max-w-[480px] px-2">
      <button type="button" onClick={() => onEdit(message.id)}
        className={`w-full rounded-[16px] border px-3 py-3 text-left shadow-sm ${active ? 'border-[#7c3aed] bg-[#f3eeff] text-[#1b1736]' : 'border-[var(--shadow-border)] bg-[var(--shadow-bg-soft)] text-[var(--shadow-text-primary)]'}`}>
        <div className="mb-2 flex items-center justify-between gap-2 text-[11px] font-semibold text-[#7c3aed]">
          <span><i className="fa-regular fa-bell mr-2" />Notification</span>
          <span className="text-[10px] font-normal text-[var(--shadow-text-secondary)]">{message.notification?.dismissMode === 'duration' ? `${message.notification?.durationSeconds || 4}s` : message.notification?.dismissMode === 'next' ? 'Until next' : 'Swipe'}</span>
        </div>
        <div className="flex items-center gap-2.5">
          {character?.image ? <img src={safeChatCharacterImageUrl(character.image)} alt="" className="h-10 w-10 shrink-0 rounded-full object-cover" /> : <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#e9e2ff] text-[#7546dc]"><i className="fa-solid fa-user" /></span>}
          <span className="min-w-0 flex-1"><strong className="block truncate text-[12px]">{character?.nickname || 'Character'}</strong><span className="mt-0.5 block whitespace-pre-wrap break-words text-[12px] font-normal [overflow-wrap:anywhere]">{message.text}</span></span>
          <i className="fa-solid fa-ellipsis-vertical text-[13px] text-[var(--shadow-text-secondary)]" />
        </div>
      </button>
    </div>
  )
}

async function uploadChatStoryVoice(file, token, storyId, duration, signal, onProgress) {
  const mimeByExtension = { mp3: 'audio/mpeg', m4a: 'audio/mp4', aac: 'audio/aac', wav: 'audio/wav', webm: 'audio/webm' }
  const extension = String(file.name || '').split('.').pop().toLowerCase()
  const mime = mimeByExtension[extension] || String(file.type || '').split(';')[0]
  if (!Object.values(mimeByExtension).includes(mime) || !file.size || file.size > MAX_AUDIO_SIZE_BYTES || duration < 1 || duration > 60)
    throw new Error(getDisplayText('chatStoryEditor.audioDuration'))
  const request = async (path, body) => {
    const response = await fetch(`${API_BASE_URL}/api/media-direct/user/${path}`, {
      method: 'POST', signal,
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    })
    const data = await response.json().catch(() => ({}))
    if (!response.ok || data.ok === false) {
      const unsupported = ['DIRECT_UPLOAD_CATEGORY_DENIED', 'DIRECT_UPLOAD_MIME_INVALID', 'DIRECT_UPLOAD_NOT_ENABLED'].includes(data.code) || response.status === 404
      throw new Error(getDisplayText(unsupported ? 'chatStoryEditor.voiceBackendNeeded' : 'chatStoryEditor.voiceUploadFailed'))
    }
    return data
  }
  const init = await request('init', { category: 'chat_story_audio', story_id: storyId, mime_type: mime, file_size: file.size, duration_seconds: duration })
  const destination = new URL(init.upload_url)
  if (destination.protocol !== 'https:' || destination.username || destination.password || !init.upload_token)
    throw new Error(getDisplayText('chatStoryEditor.voiceUploadFailed'))
  await new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest()
    let settled = false
    const finish = (error) => {
      if (settled) return
      settled = true
      signal.removeEventListener('abort', abort)
      error ? reject(error) : resolve()
    }
    const abort = () => xhr.abort()
    xhr.open('PUT', destination.href)
    xhr.setRequestHeader('Content-Type', mime)
    xhr.timeout = 180000
    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable) onProgress(Math.round(event.loaded / event.total * 90))
    }
    xhr.onload = () => finish(xhr.status >= 200 && xhr.status < 300 ? null : new Error(getDisplayText('chatStoryEditor.voiceUploadFailed')))
    xhr.onerror = xhr.ontimeout = () => finish(new Error(getDisplayText('chatStoryEditor.voiceUploadFailed')))
    xhr.onabort = () => finish(new DOMException('Aborted', 'AbortError'))
    signal.addEventListener('abort', abort, { once: true })
    if (signal.aborted) finish(new DOMException('Aborted', 'AbortError'))
    else xhr.send(file)
  })
  onProgress(95)
  const result = await request('finalize', { upload_token: init.upload_token })
  const url = safeChatStoryAudioUrl(result.audio_url || result.audioUrl)
  if (!url || !url.startsWith('https:')) throw new Error(getDisplayText('chatStoryEditor.voiceUploadFailed'))
  onProgress(100)
  return { audioUrl: url, audioDuration: duration }
}

function EditorVoiceMessage({ message, character, right, active, onEdit, onElementRef }) {
  return (
    <div ref={(node) => onElementRef(message.id, node)} data-message-id={message.id}
      className={`flex items-end gap-2 py-2 ${right ? 'justify-end' : 'justify-start'}`}>
      <div className={`max-w-[76%] rounded-[18px] bg-[var(--shadow-bg-soft)] px-3 py-3 ${active ? 'ring-2 ring-[#f59e0b]' : 'ring-1 ring-[var(--shadow-border)]'}`}>
        <div className="mb-2 text-[11px] font-semibold text-[var(--shadow-text-secondary)]">{character?.nickname || getDisplayText('chatStoryEditor.character')}</div>
        <audio controls preload="none" ref={(node) => setSafeChatStoryAudio(node, message.audioUrl || message.audio_url)}
          aria-label={getDisplayText('chatStoryEditor.voiceMessage')} className="h-10 max-w-full" />
      </div>
      <button type="button" onClick={() => onEdit(message.id)} aria-label={getDisplayText('chatStoryEditor.editMessage')}
        className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[var(--shadow-text-secondary)]">
        <ToolbarIcon name="modify" className="h-[12px] w-[12px]" />
      </button>
    </div>
  )
}

function EditorImageMessage({
  message,
  character,
  right,
  active,
  onEdit,
  onElementRef,
  onRetry,
}) {
  const imageUrl =
    message.imageUrl ||
    message.image_url ||
    ''

  const imageContent = (
    <div
      className={`${message.type === 'sticker' || message.stickerImage ? 'max-w-[160px] bg-transparent' : 'max-w-[76%] bg-[var(--shadow-bg-soft)]'} overflow-hidden rounded-[18px] ${
        active
          ? 'ring-2 ring-[#f59e0b]'
          : 'ring-1 ring-[var(--shadow-border)]'
      }`}
    >
      {imageUrl ? (
        <img
          src={safeChatCharacterImageUrl(imageUrl)}
          alt={getDisplayText('chatStoryEditor.chatStory')}
          className={`block w-full object-contain ${message.type === 'sticker' || message.stickerImage ? 'max-h-[180px]' : 'max-h-[360px]'}`}
        />
      ) : (
        <div className="flex h-28 items-center justify-center text-[var(--shadow-text-secondary)]">
          <i className="fa-regular fa-image text-[24px]" />
        </div>
      )}
      {message.uploadTaskId ? (
        <div className="flex items-center justify-between gap-2 px-3 py-2 text-[11px] text-[var(--shadow-text-secondary)]">
          <span>{message.uploadState === 'failed'
            ? getDisplayText('chatStoryEditor.failedUploadImage')
            : `⏳ ${Math.max(0, Math.min(100, Math.round(Number(message.uploadProgress || 0))))}%`}</span>
          {message.uploadState === 'failed' ? (
            <button
              type="button"
              onClick={() => onRetry?.(message.uploadTaskId)}
              className="font-semibold text-[#7c3aed]"
            >
              {({ en: 'Retry', km: 'ព្យាយាមម្ដងទៀត', zh: '重试', ja: '再試行', ko: '다시 시도' })[getDisplayLanguageId()] || 'Retry'}
            </button>
          ) : null}
        </div>
      ) : null}
    </div>
  )

  if (!message.characterId) {
    return (
      <div
        ref={(node) =>
          onElementRef(message.id, node)
        }
        data-message-id={message.id}
        className="mx-auto flex max-w-[88%] items-center justify-center gap-2 py-2"
      >
        {imageContent}

        <button
          type="button"
          onClick={() => onEdit(message.id)}
          className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full active:scale-95 ${
            active
              ? 'bg-[var(--shadow-bg-soft)] text-[#7c3aed]'
              : 'text-[var(--shadow-text-disabled)] active:bg-[var(--shadow-bg-soft)]'
          }`}
          aria-label={getDisplayText('chatStoryEditor.editImage')}
        >
          <ToolbarIcon
            name="modify"
            className="h-[12px] w-[12px]"
          />
        </button>
      </div>
    )
  }

  const avatar = (
    <span className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-full bg-[var(--shadow-bg-soft)] ring-1 ring-[var(--shadow-border)]">
      {character?.image ? (
        <img
          src={safeChatCharacterImageUrl(character.image)}
          alt={
            character.nickname ||
            getDisplayText('chatStoryEditor.character')
          }
          className="h-full w-full object-cover"
        />
      ) : (
        <i className="fa-solid fa-user text-[16px] text-[#9b87c9]" />
      )}
    </span>
  )

  return (
    <div
      ref={(node) =>
        onElementRef(message.id, node)
      }
      data-message-id={message.id}
      className={`flex items-end gap-2 py-2 ${
        right
          ? 'justify-end'
          : 'justify-start'
      }`}
    >
      {!right ? avatar : null}

      {imageContent}

      {right ? avatar : null}

      <button
        type="button"
        onClick={() => onEdit(message.id)}
        className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full active:scale-95 ${
          active
            ? 'bg-[var(--shadow-bg-soft)] text-[#7c3aed]'
            : 'text-[var(--shadow-text-disabled)] active:bg-[var(--shadow-bg-soft)]'
        }`}
        aria-label={getDisplayText('chatStoryEditor.editImage')}
      >
        <ToolbarIcon
          name="modify"
          className="h-[12px] w-[12px]"
        />
      </button>
    </div>
  )
}

function AuthorNoteMessage({ message, onDelete }) {
  return (
    <section className="mx-auto mt-8 max-w-[560px] pb-3">
      <div className="mb-4 text-center">
        <div className="text-[11px] tracking-[0.18em] text-[#8a7d96]">
          {getDisplayText('chatStoryEditor.toBeContinued')}
        </div>

        <div className="mt-2 flex items-center justify-center gap-2 px-6">
          <span className="h-px flex-1 bg-[var(--shadow-border)]" />
          <span className="text-[12px] text-[#ef4444]">♥</span>
          <span className="h-px flex-1 bg-[var(--shadow-border)]" />
        </div>
      </div>

      <div className="relative overflow-hidden rounded-[16px] border border-[#e5d8ff] bg-gradient-to-br from-[var(--shadow-bg-soft)] to-[var(--shadow-bg-elevated)] px-4 py-4 shadow-[0_6px_18px_rgba(124,58,237,0.06)]">
        <span className="absolute right-4 top-3 text-[17px] text-[#c4a7ff]">
          ✦
        </span>

        <span className="absolute right-8 top-7 text-[10px] text-[#d9c8ff]">
          ✦
        </span>

        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[var(--shadow-bg-soft)] text-[#7c3aed]">
              <i className="fa-solid fa-pen text-[11px]" />
            </span>

            <h3 className="text-[13px] font-bold text-[#6d42db]">
              {getDisplayText('chatStoryEditor.authorsNote')}
            </h3>
          </div>

          <button
            type="button"
            onClick={() => onDelete(message.id)}
            className="flex h-7 w-7 items-center justify-center rounded-full text-[#a89ab8] active:bg-[var(--shadow-bg-surface)] active:text-[#dc2626]"
            aria-label={getDisplayText('chatStoryEditor.deleteAuthorsNote')}
          >
            <i className="fa-regular fa-trash-can text-[10px]" />
          </button>
        </div>

        <p className="mt-3 whitespace-pre-wrap text-[12.5px] leading-6 text-[var(--shadow-text-secondary)]">
          {message.text}
        </p>
      </div>
    </section>
  )
}

function isSingleEmoji(value) {
  const text = String(value || '').trim()
  if (!text || !/[\p{Extended_Pictographic}\p{Regional_Indicator}]/u.test(text)) return false
  const parts = typeof Intl?.Segmenter === 'function'
    ? [...new Intl.Segmenter(undefined, { granularity: 'grapheme' }).segment(text)]
    : Array.from(text)
  return parts.length === 1
}

function ChatMessage({
  message,
  character,
  right,
  active,
  onEdit,
  onElementRef,
}) {

  const singleEmoji = isSingleEmoji(message.text)
const bubbleClass = singleEmoji
  ? 'bg-transparent px-1 py-1 text-[64px] leading-none'
  : right
    ? 'rounded-[20px] rounded-br-[7px] bg-[var(--shadow-bg-elevated)] px-4 py-3 text-[13px] leading-6 text-[var(--shadow-text-primary)]'
    : 'rounded-[20px] rounded-bl-[7px] bg-[var(--shadow-bg-surface)] px-4 py-3 text-[13px] leading-6 text-[var(--shadow-text-primary)] shadow-sm'
  const editButton = (
    <button
      type="button"
      onClick={() => onEdit(message.id)}
      className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full active:scale-95 ${
        active
          ? 'bg-[var(--shadow-bg-soft)] text-[#7c3aed]'
          : 'text-[var(--shadow-text-disabled)] active:bg-[var(--shadow-bg-soft)]'
      }`}
      aria-label={getDisplayText('chatStoryEditor.editMessage')}
    >
      <ToolbarIcon name="modify" className="h-[12px] w-[12px]" />
    </button>
  )

  return (
    <div
      ref={(node) => onElementRef(message.id, node)}
      data-message-id={message.id}
      className={`flex items-end gap-2 py-2 ${
        right ? 'justify-end' : 'justify-start'
      }`}
    >
      {!right ? (
        <span className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-full bg-[var(--shadow-bg-soft)] ring-1 ring-[var(--shadow-border)]">
          {character?.image ? (
            <img
              src={safeChatCharacterImageUrl(character.image)}
              alt={character.nickname || getDisplayText('chatStoryEditor.character')}
              className="h-full w-full object-cover"
            />
          ) : (
            <i className="fa-solid fa-user text-[13px] text-[#9b87c9]" />
          )}
        </span>
      ) : null}

      <div
        className={`min-w-0 max-w-[82%] text-left ${
  right ? 'items-end' : 'items-start'
}`}
      >
        <div className="mb-1 px-1 text-[9.5px] font-extrabold text-[var(--shadow-text-tertiary)]">
          {character?.nickname || getDisplayText('chatStoryEditor.character')}
        </div>

        <div className="flex items-center gap-1.5">
          {right ? editButton : null}

          <div
  className={`min-w-0 max-w-full whitespace-pre-wrap break-words [overflow-wrap:anywhere] ${
    singleEmoji
      ? 'bg-transparent px-1 py-1 text-[64px] leading-none'
      : right
        ? 'rounded-[20px] rounded-br-[7px] bg-[var(--shadow-bg-elevated)] px-4 py-3 text-[13px] leading-6 text-[var(--shadow-text-primary)]'
        : 'rounded-[20px] rounded-bl-[7px] bg-[var(--shadow-bg-surface)] px-4 py-3 text-[13px] leading-6 text-[var(--shadow-text-primary)] shadow-sm'
  } ${
    active
      ? 'ring-1 ring-[#f59e0b]'
      : !right && !singleEmoji
        ? 'ring-1 ring-[var(--shadow-border)]'
        : ''
  }`}
>
  {message.text}
</div>

          {!right ? editButton : null}
        </div>
      </div>

      {right ? (
        <span className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-full bg-[var(--shadow-bg-soft)] ring-1 ring-[var(--shadow-border)]">
          {character?.image ? (
            <img
              src={safeChatCharacterImageUrl(character.image)}
              alt={character.nickname || getDisplayText('chatStoryEditor.character')}
              className="h-full w-full object-cover"
            />
          ) : (
            <i className="fa-solid fa-user text-[13px] text-[#9b87c9]" />
          )}
        </span>
      ) : null}
    </div>
  )
}

function ToolbarIcon({ name, className = 'h-[19px] w-[19px]' }) {
  const iconClass = className

  if (name === 'settings') {
  return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" className={iconClass}><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.6 1.6 0 0 0 .3 1.8l-1.9 1.9a1.6 1.6 0 0 0-1.8-.3l-1.1.4-.4 2.2h-2.7l-.4-2.2-1.1-.4a1.6 1.6 0 0 0-1.8.3l-1.9-1.9a1.6 1.6 0 0 0 .3-1.8l-.4-1.1L4 13.5v-2.7l2.2-.4.4-1.1a1.6 1.6 0 0 0-.3-1.8l1.9-1.9a1.6 1.6 0 0 0 1.8.3l1.1-.4.4-2.2h2.7l.4 2.2 1.1.4a1.6 1.6 0 0 0 1.8-.3l1.9 1.9a1.6 1.6 0 0 0-.3 1.8l.4 1.1 2.2.4v2.7l-2.2.4z"/></svg>
}

if (name === 'above') {
    return (
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinecap="round"
        strokeLinejoin="round"
        className={iconClass}
      >
        <path d="M4 6h11" />
        <path d="M4 12h8" />
        <path d="M4 18h6" />
        <path d="M19 18V7" />
        <path d="m15.5 10.5 3.5-3.5 3.5 3.5" />
      </svg>
    )
  }

  if (name === 'below') {
    return (
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinecap="round"
        strokeLinejoin="round"
        className={iconClass}
      >
        <path d="M4 6h6" />
        <path d="M4 12h8" />
        <path d="M4 18h11" />
        <path d="M19 6v11" />
        <path d="m15.5 13.5 3.5 3.5 3.5-3.5" />
      </svg>
    )
  }

  if (name === 'modify') {
    return (
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinecap="round"
        strokeLinejoin="round"
        className={iconClass}
      >
        <path d="M12 20h9" />
        <path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L8 18l-4 1 1-4Z" />
      </svg>
    )
  }

  if (name === 'right') {
    return (
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinecap="round"
        strokeLinejoin="round"
        className={iconClass}
      >
        <circle cx="9" cy="7" r="3" />
        <path d="M3.5 20v-1.5a5.5 5.5 0 0 1 11 0V20" />
        <path d="M18 8v6" />
        <path d="M15 11h6" />
      </svg>
    )
  }

  if (name === 'up') {
    return (
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinecap="round"
        strokeLinejoin="round"
        className={iconClass}
      >
        <path d="m5 12 7-7 7 7" />
        <path d="m5 19 7-7 7 7" />
      </svg>
    )
  }

  if (name === 'down') {
    return (
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinecap="round"
        strokeLinejoin="round"
        className={iconClass}
      >
        <path d="m5 5 7 7 7-7" />
        <path d="m5 12 7 7 7-7" />
      </svg>
    )
  }

  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={iconClass}
    >
      <path d="M3 6h18" />
      <path d="M8 6V4h8v2" />
      <path d="m19 6-1 14H6L5 6" />
      <path d="M10 11v5" />
      <path d="M14 11v5" />
    </svg>
  )
}

function MessageToolbarAction({
  icon,
  label,
  onClick,
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex w-[clamp(42px,11vw,48px)] shrink-0 flex-col items-center justify-center gap-1 rounded-[6px] px-0 py-1.5 text-white active:bg-[var(--shadow-bg-surface)]/10"
    >
      <ToolbarIcon name={icon} />

      <span className="whitespace-nowrap text-[8px] font-normal">
        {label}
      </span>
    </button>
  )
}

function MessageEditToolbar({
  message,
  position,
  isLead,
  canMoveUp,
  canMoveDown,
  onAbove,
  onBelow,
  onModify,
  onMakeLead,
  onMoveUp,
  onMoveDown,
  onDelete,
  onSettings,
}) {
  if (
    !message ||
    !position ||
    message.type === 'author_note'
  ) {
    return null
  }

  const canMakeLead = message.type === 'chat' && !isLead
  const canModify = !['image', 'audio', 'voice'].includes(message.type)
  const toolbarActionCount = 3 + Number(canModify) + Number(canMakeLead) + Number(canMoveUp) + Number(canMoveDown) + Number(message.type === 'notification')
  const compact = toolbarActionCount > 7

  return (
    <div
  data-message-toolbar="true"
  className="fixed left-1/2 z-[205] max-w-[calc(100vw-16px)] -translate-x-1/2"
  style={{
    top: `${position.top}px`,
  }}
>
      <div className={`${compact ? 'grid grid-cols-2' : 'inline-flex'} min-h-[64px] w-max max-w-full items-stretch gap-[3px] rounded-[8px] bg-[#303033] px-2 py-1.5`}>
        <MessageToolbarAction
          icon="above"
          label={getDisplayText('chatStoryEditor.above')}
          onClick={onAbove}
        />

        <MessageToolbarAction
          icon="below"
          label={getDisplayText('chatStoryEditor.below')}
          onClick={onBelow}
        />

        {canModify ? (
  <MessageToolbarAction
    icon="modify"
    label={getDisplayText('chatStoryEditor.modify')}
    onClick={onModify}
  />
) : null}
        {canMakeLead ? (
          <MessageToolbarAction
            icon="right"
            label={getDisplayText('chatStoryEditor.onRight')}
            onClick={onMakeLead}
          />
        ) : null}

        {canMoveUp ? (
          <MessageToolbarAction
            icon="up"
            label={getDisplayText('chatStoryEditor.up')}
            onClick={onMoveUp}
          />
        ) : null}

        {canMoveDown ? (
          <MessageToolbarAction
            icon="down"
            label={getDisplayText('chatStoryEditor.down')}
            onClick={onMoveDown}
          />
        ) : null}

        {message.type === 'notification' ? (
          <MessageToolbarAction icon="settings" label="Settings" onClick={onSettings} />
        ) : null}
        <MessageToolbarAction
          icon="delete"
          label={getDisplayText('chatStoryEditor.delete')}
          onClick={onDelete}
        />
      </div>
    </div>
  )
}

function NotificationAddLayer({ raised, children }) {
  if (!raised || typeof document === 'undefined') {
    return <>{children}</>
  }

  return createPortal(
    <div className="fixed inset-0 z-[10010]">
      {children}
    </div>,
    document.body
  )
}

function AddCharacterPopup({
  open,
  name,
  image,
  saving,
  randomLoading,
  onNameChange,
  onChooseImage,
  onRandomMale,
  onRandomFemale,
  onClose,
  onConfirm,
}) {
  useEffect(() => {
    if (!open) return undefined

    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'

    return () => {
      document.body.style.overflow = previousOverflow
    }
  }, [open])

  if (!open) return null

  return (
    <div
      className="fixed inset-0 z-[240] flex items-center justify-center bg-black/55 px-5"
      onClick={onClose}
    >
      <section
        className="w-full max-w-[340px] rounded-[28px] bg-[var(--shadow-bg-surface)] px-6 pb-6 pt-7 shadow-2xl"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex justify-center">
          <button
            type="button"
            onClick={onChooseImage}
            disabled={saving}
            className="relative active:scale-[0.98] disabled:opacity-60"
            aria-label={getDisplayText('chatStoryEditor.chooseCharacterImage')}
          >
            <span className="flex h-28 w-28 items-center justify-center overflow-hidden rounded-full bg-[var(--shadow-bg-soft)] ring-1 ring-[var(--shadow-border)]">
              {image ? (
                <img
                  src={safeChatCharacterImageUrl(image)}
                  alt={name || getDisplayText('chatStoryEditor.newCharacter')}
                  className="h-full w-full object-cover"
                />
              ) : (
                <i className="fa-solid fa-user text-[38px] text-[#9b87c9]" />
              )}
            </span>

            <span className="absolute bottom-0 right-0 flex h-10 w-10 items-center justify-center rounded-full border-[3px] border-[var(--shadow-bg-surface)] bg-[var(--shadow-text-primary)] text-[var(--shadow-bg-surface)] shadow-md">
              <i className="fa-solid fa-camera text-[13px]" />
            </span>
          </button>
        </div>

        <div className="relative mt-7">
          <input
            autoFocus
            value={name}
            onChange={(event) => onNameChange(event.target.value)}
            maxLength={40}
            placeholder={getDisplayText('chatStoryEditor.enterCharacterName')}
            disabled={saving}
            className="h-14 w-full rounded-full bg-[var(--shadow-bg-soft)] px-12 text-center text-[15px] font-medium text-[var(--shadow-text-primary)] outline-none placeholder:text-[var(--shadow-placeholder)] focus:ring-2 focus:ring-[#9362ef]/25 disabled:opacity-60"
          />

          <i className="fa-regular fa-pen-to-square pointer-events-none absolute right-5 top-1/2 -translate-y-1/2 text-[16px] text-[var(--shadow-text-tertiary)]" />
        </div>

        <div className="mt-5 space-y-1">
          <button
            type="button"
            onClick={onRandomMale}
            disabled={saving || randomLoading}
            className="flex h-11 w-full items-center justify-center text-[13px] font-medium text-[#7c3aed] active:opacity-60 disabled:opacity-45"
          >
            {randomLoading ? (
              <i className="fa-solid fa-spinner fa-spin text-[14px]" />
            ) : (
              getDisplayText('chatStoryEditor.randomMale')
            )}
          </button>

          <button
            type="button"
            onClick={onRandomFemale}
            disabled={saving || randomLoading}
            className="flex h-11 w-full items-center justify-center text-[13px] font-medium text-[#7c3aed] active:opacity-60 disabled:opacity-45"
          >
            {randomLoading ? (
              <i className="fa-solid fa-spinner fa-spin text-[14px]" />
            ) : (
              getDisplayText('chatStoryEditor.randomFemale')
            )}
          </button>
        </div>

        <div className="mt-5 grid grid-cols-2 gap-3">
          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            className="h-12 rounded-full bg-[var(--shadow-bg-soft)] text-[14px] font-medium text-[var(--shadow-text-secondary)] active:scale-[0.98] disabled:opacity-60"
          >
            {getDisplayText('chatStoryEditor.cancel')}
          </button>

          <button
            type="button"
            onClick={onConfirm}
            disabled={saving || !name.trim()}
            className="h-12 rounded-full bg-gradient-to-r from-[#9362ef] to-[#6d42db] text-[14px] font-medium text-white shadow-sm active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-45"
          >
            {saving ? getDisplayText('chatStoryEditor.saving') : getDisplayText('chatStoryEditor.confirm')}
          </button>
        </div>
      </section>
    </div>
  )
}

function MorePopup({
  open,
  onClose,
  onUploadAudio,
  onAuthorNote,
  hasAuthorNote,
}) {
  const [dragY, setDragY] = useState(0)
  const startYRef = useRef(0)
  const dragYRef = useRef(0)
  const draggingRef = useRef(false)

  useEffect(() => {
    if (!open) return undefined

    const scrollY = window.scrollY
    const body = document.body
    const html = document.documentElement

    const previousBodyOverflow =
      body.style.overflow
    const previousBodyPosition =
      body.style.position
    const previousBodyTop =
      body.style.top
    const previousBodyWidth =
      body.style.width
    const previousHtmlOverflow =
      html.style.overflow

    body.style.overflow = 'hidden'
    body.style.position = 'fixed'
    body.style.top = `-${scrollY}px`
    body.style.width = '100%'
    html.style.overflow = 'hidden'

    setDragY(0)
    dragYRef.current = 0
    draggingRef.current = false

    return () => {
      body.style.overflow =
        previousBodyOverflow
      body.style.position =
        previousBodyPosition
      body.style.top =
        previousBodyTop
      body.style.width =
        previousBodyWidth
      html.style.overflow =
        previousHtmlOverflow

      window.scrollTo(0, scrollY)
    }
  }, [open])

  const startDrag = (event) => {
    draggingRef.current = true
    startYRef.current = event.clientY
    dragYRef.current = 0
    setDragY(0)

    event.currentTarget.setPointerCapture?.(
      event.pointerId
    )
  }

  const moveDrag = (event) => {
    if (!draggingRef.current) return

    const nextY = Math.max(
      0,
      event.clientY - startYRef.current
    )

    dragYRef.current = nextY
    setDragY(nextY)
  }

  const endDrag = () => {
    if (!draggingRef.current) return

    draggingRef.current = false

    const shouldClose =
      dragYRef.current >= 90

    dragYRef.current = 0

    if (shouldClose) {
      onClose()
      return
    }

    setDragY(0)
  }

  if (!open) return null

  return (
    <div
      className="fixed inset-0 z-[240] flex items-end bg-black/45"
      onClick={onClose}
    >
      <section
        className="w-full rounded-t-[28px] bg-[var(--shadow-bg-surface)] px-5 pb-[calc(24px+env(safe-area-inset-bottom))] pt-2 shadow-2xl"
        style={{
          transform: `translateY(${dragY}px)`,
          transition: draggingRef.current
            ? 'none'
            : 'transform 220ms ease',
        }}
        onClick={(event) =>
          event.stopPropagation()
        }
      >
        <button
          type="button"
          onPointerDown={startDrag}
          onPointerMove={moveDrag}
          onPointerUp={endDrag}
          onPointerCancel={endDrag}
          className="mx-auto flex h-8 w-20 touch-none items-center justify-center"
          aria-label={getDisplayText('chatStoryEditor.dragDownToClose')}
        >
          <span className="h-1.5 w-12 rounded-full bg-[var(--shadow-border-strong)]" />
        </button>

        <h2 className="mt-1 text-center text-[16px] font-bold text-[var(--shadow-text-primary)]">
          {getDisplayText('chatStoryEditor.more')}
        </h2>

        <div className="mt-5 grid grid-cols-2 gap-4">
          <button
            type="button"
            onClick={onUploadAudio}
            className="flex min-h-[126px] flex-col items-center justify-center rounded-[20px] bg-[var(--shadow-bg-soft)] px-3 text-center active:scale-[0.98]"
          >
            <span className="flex h-14 w-14 items-center justify-center rounded-[16px] bg-[var(--shadow-bg-soft)] text-[#7c3aed]">
              <i className="fa-solid fa-microphone text-[22px]" />
            </span>

            <span className="mt-3 text-[12px] font-medium text-[var(--shadow-text-primary)]">
              {getDisplayText('chatStoryEditor.uploadAudio')}
            </span>
          </button>

          <button
            type="button"
            onClick={onAuthorNote}
            className="flex min-h-[126px] flex-col items-center justify-center rounded-[20px] bg-[var(--shadow-bg-soft)] px-3 text-center active:scale-[0.98]"
          >
            <span className="flex h-14 w-14 items-center justify-center rounded-[16px] bg-[var(--shadow-bg-soft)] text-[#7c3aed]">
              <i className="fa-regular fa-comment-dots text-[22px]" />
            </span>

            <span className="mt-3 text-[12px] font-medium text-[var(--shadow-text-primary)]">
              {hasAuthorNote
                ? getDisplayText('chatStoryEditor.editAuthorsNote')
                : getDisplayText('chatStoryEditor.addAuthorsNote')}
            </span>
          </button>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="mt-5 h-12 w-full rounded-full bg-gradient-to-r from-[#9362ef] to-[#6d42db] text-[13px] font-medium text-white"
        >
          {getDisplayText('chatStoryEditor.done')}
        </button>
      </section>
    </div>
  )
}


function AuthorNoteSheet({ open, value, onChange, onClose, onSave }) {
  const [dragY, setDragY] = useState(0)
  const startYRef = useRef(0)
  const dragYRef = useRef(0)
  const draggingRef = useRef(false)

  useEffect(() => {
    if (!open) return undefined

    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    setDragY(0)
    dragYRef.current = 0

    return () => {
      document.body.style.overflow = previousOverflow
    }
  }, [open])

  const startDrag = (event) => {
    draggingRef.current = true
    startYRef.current = event.clientY
    dragYRef.current = 0
    event.currentTarget.setPointerCapture?.(event.pointerId)
  }

  const moveDrag = (event) => {
    if (!draggingRef.current) return

    const nextY = Math.max(0, event.clientY - startYRef.current)
    dragYRef.current = nextY
    setDragY(nextY)
  }

  const endDrag = () => {
    if (!draggingRef.current) return

    draggingRef.current = false
    const shouldClose = dragYRef.current >= 90
    dragYRef.current = 0
    setDragY(0)

    if (shouldClose) onClose()
  }

  if (!open) return null

  return (
    <div
      className="fixed inset-0 z-[250] flex items-end bg-black/45"
      onClick={onClose}
    >
      <section
        className="w-full rounded-t-[28px] bg-[var(--shadow-bg-surface)] px-5 pb-[calc(22px+env(safe-area-inset-bottom))] pt-2 shadow-2xl"
        style={{
          transform: `translateY(${dragY}px)`,
          transition: draggingRef.current ? 'none' : 'transform 220ms ease',
        }}
        onClick={(event) => event.stopPropagation()}
      >
        <button
          type="button"
          onPointerDown={startDrag}
          onPointerMove={moveDrag}
          onPointerUp={endDrag}
          onPointerCancel={endDrag}
          className="mx-auto flex h-8 w-20 touch-none items-center justify-center"
          aria-label={getDisplayText('chatStoryEditor.dragDownToClose')}
        >
          <span className="h-1.5 w-12 rounded-full bg-[var(--shadow-border-strong)]" />
        </button>

        <div className="mt-1 flex items-center justify-between">
          <div>
            <h2 className="text-[17px] font-bold text-[var(--shadow-text-primary)]">
              {getDisplayText('chatStoryEditor.authorsNote')}
            </h2>
            <p className="mt-1 text-[11px] leading-5 text-[var(--shadow-text-secondary)]">
              {getDisplayText('chatStoryEditor.writeShortNote')}
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="flex h-9 w-9 items-center justify-center rounded-full bg-[var(--shadow-bg-soft)] text-[var(--shadow-text-primary)]"
            aria-label={getDisplayText('chatStoryEditor.closeAuthorsNote')}
          >
            <i className="fa-solid fa-xmark text-[14px]" />
          </button>
        </div>

        <div className="mt-5 rounded-[16px] border border-[#e5d8ff] bg-[var(--shadow-bg-soft)] px-4 py-3 focus-within:border-[#9b6cf3] focus-within:ring-2 focus-within:ring-[#9b6cf3]/15">
          <textarea
            autoFocus
            value={value}
            onChange={(event) => onChange(event.target.value)}
            maxLength={600}
            rows={7}
            placeholder={getDisplayText('chatStoryEditor.authorNotePlaceholder')}
            className="min-h-[170px] max-h-[260px] w-full resize-none overflow-y-auto bg-transparent text-[13px] leading-6 text-[var(--shadow-text-primary)] outline-none placeholder:text-[var(--shadow-placeholder)]"
          />

          <div className="mt-2 text-right text-[10.5px] font-medium text-[var(--shadow-text-tertiary)]">
            {value.length} / 600
          </div>
        </div>

        <button
          type="button"
          onClick={onSave}
          disabled={!value.trim()}
          className="mt-5 h-12 w-full rounded-full bg-gradient-to-r from-[#9362ef] to-[#6d42db] text-[13px] font-medium text-white active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-45"
        >
          {getDisplayText('chatStoryEditor.saveAuthorsNote')}
        </button>
      </section>
    </div>
  )
}

function AudioUploadSheet({
  open,
  file,
  previewUrl,
  duration,
  onChoose,
  onDropFile,
  onClose,
  onClear,
  onSend,
  uploading = false,
  progress = 0,
}) {
  const [dragY, setDragY] = useState(0)
  const [dropActive, setDropActive] = useState(false)
  const startYRef = useRef(0)
  const dragYRef = useRef(0)
  const draggingRef = useRef(false)
  const dragDepthRef = useRef(0)

  useEffect(() => {
    if (!open) return undefined

    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    setDragY(0)
    setDropActive(false)
    dragYRef.current = 0
    dragDepthRef.current = 0

    const preventFileNavigation = (event) => {
      const types = Array.from(event.dataTransfer?.types || [])
      if (types.includes('Files')) event.preventDefault()
    }

    window.addEventListener('dragover', preventFileNavigation)
    window.addEventListener('drop', preventFileNavigation)

    return () => {
      document.body.style.overflow = previousOverflow
      window.removeEventListener('dragover', preventFileNavigation)
      window.removeEventListener('drop', preventFileNavigation)
    }
  }, [open])

  const startDrag = (event) => {
    draggingRef.current = true
    startYRef.current = event.clientY
    dragYRef.current = 0
    event.currentTarget.setPointerCapture?.(event.pointerId)
  }

  const moveDrag = (event) => {
    if (!draggingRef.current) return

    const nextY = Math.max(0, event.clientY - startYRef.current)
    dragYRef.current = nextY
    setDragY(nextY)
  }

  const endDrag = () => {
    if (!draggingRef.current) return

    draggingRef.current = false
    const shouldClose = dragYRef.current >= 90
    dragYRef.current = 0
    setDragY(0)

    if (shouldClose) onClose()
  }

  const getDroppedFile = (dataTransfer) => {
    const directFile = dataTransfer?.files?.[0]
    if (directFile) return directFile

    const fileItem = Array.from(dataTransfer?.items || []).find(
      (item) => item.kind === 'file'
    )

    return fileItem?.getAsFile?.() || null
  }

  const handleDragEnter = (event) => {
    event.preventDefault()
    event.stopPropagation()

    if (!Array.from(event.dataTransfer?.types || []).includes('Files')) return

    dragDepthRef.current += 1
    setDropActive(true)
  }

  const handleDragOver = (event) => {
    event.preventDefault()
    event.stopPropagation()
    event.dataTransfer.dropEffect = 'copy'
    setDropActive(true)
  }

  const handleDragLeave = (event) => {
    event.preventDefault()
    event.stopPropagation()
    dragDepthRef.current = Math.max(0, dragDepthRef.current - 1)

    if (dragDepthRef.current === 0) setDropActive(false)
  }

  const handleDrop = (event) => {
    event.preventDefault()
    event.stopPropagation()
    dragDepthRef.current = 0
    setDropActive(false)

    const droppedFile = getDroppedFile(event.dataTransfer)
    if (droppedFile) onDropFile(droppedFile)
  }

  if (!open) return null

  const sizeMb = file ? (file.size / (1024 * 1024)).toFixed(2) : '0.00'
  const roundedDuration = Math.max(0, Math.round(duration || 0))
  const durationText = `${Math.floor(roundedDuration / 60)}:${String(
    roundedDuration % 60
  ).padStart(2, '0')}`

  return (
    <div
      className="fixed inset-0 z-[250] flex items-end bg-black/45"
      onClick={onClose}
      onDragEnter={handleDragEnter}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
    >
      <section
        className="w-full rounded-t-[28px] bg-[var(--shadow-bg-surface)] px-4 pb-[calc(18px+env(safe-area-inset-bottom))] pt-2 shadow-2xl"
        style={{
          transform: `translateY(${dragY}px)`,
          transition: draggingRef.current ? 'none' : 'transform 220ms ease',
        }}
        onClick={(event) => event.stopPropagation()}
      >
        <button
          type="button"
          onPointerDown={startDrag}
          onPointerMove={moveDrag}
          onPointerUp={endDrag}
          onPointerCancel={endDrag}
          className="mx-auto flex h-8 w-20 touch-none items-center justify-center"
          aria-label={getDisplayText('chatStoryEditor.dragDownToClose')}
        >
          <span className="h-1.5 w-12 rounded-full bg-[var(--shadow-border-strong)]" />
        </button>

        <div className="mt-1 flex items-center justify-between">
          <div>
            <h2 className="text-[16px] font-bold text-[var(--shadow-text-primary)]">
              {getDisplayText('chatStoryEditor.uploadAudio')}
            </h2>
            <p className="mt-1 text-[10.5px] text-[var(--shadow-text-secondary)]">
              {getDisplayText('chatStoryEditor.maximumAudio')}
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="flex h-9 w-9 items-center justify-center rounded-full bg-[var(--shadow-bg-soft)] text-[var(--shadow-text-primary)]"
            aria-label={getDisplayText('chatStoryEditor.closeAudioUpload')}
          >
            <i className="fa-solid fa-xmark text-[14px]" />
          </button>
        </div>

        {file && previewUrl ? (
          <div className="mt-5 rounded-[18px] border border-[#e5d8ff] bg-[var(--shadow-bg-soft)] p-4">
            <div className="flex items-center gap-3">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[14px] bg-[var(--shadow-bg-soft)] text-[#7c3aed]">
                <i className="fa-solid fa-music text-[16px]" />
              </span>

              <div className="min-w-0 flex-1">
                <div className="truncate text-[12.5px] font-semibold text-[var(--shadow-text-primary)]">
                  {file.name}
                </div>
                <div className="mt-1 text-[10.5px] text-[var(--shadow-text-secondary)]">
                  {durationText} · {sizeMb} MB
                </div>
              </div>

              <button
                type="button"
                onClick={onClear}
                className="flex h-8 w-8 items-center justify-center rounded-full bg-[var(--shadow-bg-surface)] text-[var(--shadow-text-tertiary)] ring-1 ring-[var(--shadow-border)]"
                aria-label={getDisplayText('chatStoryEditor.removeSelectedAudio')}
              >
                <i className="fa-solid fa-xmark text-[11px]" />
              </button>
            </div>

            <audio
              controls
              preload="metadata"
              ref={(node) => setSafeChatStoryAudio(node, previewUrl)}
              className="mt-4 h-10 w-full"
            />
          </div>
        ) : (
          <button
            type="button"
            onClick={onChoose}
            className={`mt-5 flex min-h-[170px] w-full flex-col items-center justify-center rounded-[20px] border border-dashed px-5 text-center transition active:scale-[0.99] ${
              dropActive
                ? 'border-[#7c3aed] bg-[var(--shadow-bg-soft)] ring-2 ring-[#7c3aed]/15'
                : 'border-[#cdbbff] bg-[var(--shadow-bg-soft)]'
            }`}
          >
            <span
              className={`flex h-14 w-14 items-center justify-center rounded-[18px] text-[#7c3aed] transition ${
                dropActive ? 'scale-105 bg-[var(--shadow-bg-surface)]' : 'bg-[var(--shadow-bg-soft)]'
              }`}
            >
              <i className="fa-solid fa-upload text-[19px]" />
            </span>

            <span className="mt-3 text-[13px] font-semibold text-[var(--shadow-text-primary)]">
              {dropActive
                ? getDisplayText('chatStoryEditor.dropAudioHere')
                : getDisplayText('chatStoryEditor.dropAudioHereOrChoose')}
            </span>

            <span className="mt-1 text-[10.5px] leading-5 text-[var(--shadow-text-secondary)]">
              {getDisplayText('chatStoryEditor.audioFormats')}
            </span>
          </button>
        )}

        {file ? (
          <button
            type="button"
            onClick={onChoose}
            className="mt-4 h-11 w-full rounded-full bg-[var(--shadow-bg-soft)] text-[12px] font-medium text-[var(--shadow-text-secondary)]"
          >
            {getDisplayText('chatStoryEditor.chooseAnotherAudio')}
          </button>
        ) : null}

        <button
          type="button"
          disabled={uploading}
          onClick={file ? onSend : onClose}
          className="mt-3 h-12 w-full rounded-full bg-gradient-to-r from-[#9362ef] to-[#6d42db] text-[13px] font-medium text-white"
        >
          {uploading ? `${getDisplayText('chatStoryEditor.uploadingVoice')} ${progress}%` : getDisplayText(file ? 'chatStoryEditor.sendVoice' : 'chatStoryEditor.done')}
        </button>
      </section>
    </div>
  )
}

registerTranslationNamespace('chatDraftSave', {
  "en": {
    "local": "Saved locally",
    "server": "Saved to server",
    "saving": "Saving to server…",
    "failed": "Save failed — draft kept on this device",
    "unsaved": "Unsaved changes",
    "conflict": "A newer server version exists. Your local draft is kept. Reload and review before saving.",
    "tabConflict": "Another tab changed this draft. Reload and review before saving.",
    "restoreQuestion": "A newer server version exists. Restore the local draft instead?"
  },
  "km": {
    "local": "បានរក្សាទុកក្នុងឧបករណ៍",
    "server": "បានរក្សាទុកទៅ Server",
    "saving": "កំពុងរក្សាទុកទៅ Server…",
    "failed": "រក្សាទុកបរាជ័យ — ព្រាងនៅក្នុងឧបករណ៍",
    "unsaved": "មានការកែមិនទាន់រក្សាទុក",
    "conflict": "Server មានកំណែថ្មីជាង។ ព្រាងក្នុងឧបករណ៍នៅដដែល។ សូម Reload ហើយពិនិត្យមុនរក្សាទុក។",
    "tabConflict": "Tab ផ្សេងបានកែព្រាងនេះ។ សូម Reload ហើយពិនិត្យមុនរក្សាទុក។",
    "restoreQuestion": "Server មានកំណែថ្មីជាង។ តើចង់ស្ដារព្រាងក្នុងឧបករណ៍ជំនួសឬទេ?"
  },
  "zh": {
    "local": "已保存在本机",
    "server": "已保存到服务器",
    "saving": "正在保存到服务器…",
    "failed": "保存失败，草稿仍在本机",
    "unsaved": "有未保存的更改",
    "conflict": "服务器上有更新版本。本机草稿已保留，请重新加载并检查。",
    "tabConflict": "其他标签页更改了草稿，请重新加载并检查。",
    "restoreQuestion": "服务器上有更新版本。仍要恢复本机草稿吗？"
  },
  "ja": {
    "local": "端末に保存済み",
    "server": "サーバーに保存済み",
    "saving": "サーバーに保存中…",
    "failed": "保存に失敗しました。下書きは端末に残っています",
    "unsaved": "未保存の変更",
    "conflict": "サーバーに新しい版があります。端末の下書きは保持されています。再読み込みして確認してください。",
    "tabConflict": "別のタブで下書きが変更されました。再読み込みして確認してください。",
    "restoreQuestion": "サーバーに新しい版があります。端末の下書きを復元しますか？"
  },
  "ko": {
    "local": "기기에 저장됨",
    "server": "서버에 저장됨",
    "saving": "서버에 저장 중…",
    "failed": "저장 실패 — 초안은 기기에 남아 있습니다",
    "unsaved": "저장되지 않은 변경사항",
    "conflict": "서버에 새 버전이 있습니다. 기기의 초안은 유지됩니다. 새로고침 후 확인하세요.",
    "tabConflict": "다른 탭에서 초안이 변경되었습니다. 새로고침 후 확인하세요.",
    "restoreQuestion": "서버에 새 버전이 있습니다. 기기의 초안을 복원할까요?"
  }
})

const CHAT_EPISODE_UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
function newChatEpisodeId() {
  if (globalThis.crypto?.randomUUID) return globalThis.crypto.randomUUID()
  if (!globalThis.crypto?.getRandomValues) throw new Error('Secure draft identifier unavailable')
  const bytes = globalThis.crypto.getRandomValues(new Uint8Array(16))
  bytes[6] = (bytes[6] & 15) | 64
  bytes[8] = (bytes[8] & 63) | 128
  const hex = Array.from(bytes, b => b.toString(16).padStart(2, '0')).join('')
  return `${hex.slice(0,8)}-${hex.slice(8,12)}-${hex.slice(12,16)}-${hex.slice(16,20)}-${hex.slice(20)}`
}
function readChatDraft(raw) {
  try {
    const value = JSON.parse(raw)
    return value && typeof value === 'object' && !Array.isArray(value) &&
      Array.isArray(value.messages) && value.messages.every(item => item && typeof item === 'object' && !Array.isArray(item)) &&
      Array.isArray(value.characters) && value.characters.every(item => item && typeof item === 'object' && !Array.isArray(item)) ? value : null
  } catch { return null }
}
function hasChatDraftWork(value) {
  return Boolean(value && (value.episodeId || value.messages?.length ||
    String(value.episodeTitle || '').trim() || value.draft || value.titleDraft ||
    value.authorNoteDraft || value.messageEditMode))
}
function archiveChatDraft(storyId, raw) {
  const prefix = `chat_story_editor_recovery_${storyId}_`
  // Deduplicate identical archives, including backups from older versions.
  for (let i = 0; i < localStorage.length; i += 1) {
    const key = localStorage.key(i)
    if (key?.startsWith(prefix) && localStorage.getItem(key) === raw) return key
  }
  const key = `${prefix}${newChatEpisodeId()}`
  localStorage.setItem(key, raw)
  if (localStorage.getItem(key) !== raw) throw new Error('Draft backup verification failed')
  return key
}
function chatDraftText(en, km) {
  return getDisplayLanguageId() === 'km' ? km : en
}
function chatEpisodeDiagnostic(code, storyId, episodeId, stage = 'LOCAL_DRAFT') {
  // Existing monitor owns its deduplication, daily limit and failure cooldown.
  // No content, token, title or identifier is sent in the report payload.
  console.warn(code, { storyId, episodeId: episodeId || null, stage })
  try {
    const error = new Error(code)
    error.name = code
    void reportStoryCreationError(error, { stage, storyType: 'chat_story' }).catch(() => {})
  } catch {}
}

export default function ChatStoryEditorPage() {
  const { storyId } = useParams()
  const [params] = useSearchParams()
  const episode = params.get('episodeId') || params.get('episode_id') || 'new'
  // Remount when the episode identity changes; old refs and timers cannot write
  // into another episode. The route state carries the one-time publish handoff.
  return <ChatStoryEditorSession key={`${storyId}:${episode}`} />
}

function ChatStoryEditorSession() {
  useDisplayTranslation()
  const navigate = useNavigate()
  const { storyId } = useParams()
  const [searchParams] = useSearchParams()
  const location = useLocation()
  const messagesEndRef = useRef(null)
  const shouldScrollToEndRef = useRef(false)
  const messageElementsRef = useRef(new Map())
  const messageToolbarAutoScrollRef = useRef('')
  const composerRef = useRef(null)
  const audioInputRef = useRef(null)
  const imageInputRef = useRef(null)
  const characterImageInputRef = useRef(null)
  const messagesRef = useRef([])
  const undoStackRef = useRef([])
  const redoStackRef = useRef([])
  const restoredEditorDraftRef = useRef(false)
  const restoredDraftCharactersRef = useRef(false)
  const [characters, setCharacters] = useState([])
  const [messages, setMessages] = useState([])
  const [canUndo, setCanUndo] = useState(false)
  const [canRedo, setCanRedo] = useState(false)
  const [selectedCharacterId, setSelectedCharacterId] = useState(null)
  const [profilePopupCharacter, setProfilePopupCharacter] = useState(null)
  const [draft, setDraft] = useState('')
  const [loading, setLoading] = useState(true)
  const [toast, setToast] = useState('')
  const [episodeTitle, setEpisodeTitle] = useState('')
  const [titlePopupOpen, setTitlePopupOpen] = useState(false)
  const [titleDraft, setTitleDraft] = useState('')
  const [episodeId, setEpisodeId] = useState('')
  const [saving, setSaving] = useState(false)
  const [imageUploading, setImageUploading] = useState(false)
  const chatImageQueueRef = useRef(null)
  const chatImageReconcileRef = useRef(null)
  const [composerFocused, setComposerFocused] = useState(false)
  const [addPopupOpen, setAddPopupOpen] = useState(false)
  const [imageSourceOpen, setImageSourceOpen] = useState(false)
  const [newCharacterName, setNewCharacterName] = useState('')
  const [newCharacterImage, setNewCharacterImage] = useState('')
  const [newCharacterAvatarSource, setNewCharacterAvatarSource] =
    useState('device')
  const [newCharacterGender, setNewCharacterGender] = useState('')
  const [randomAvatarLoading, setRandomAvatarLoading] = useState(false)
  const [addCharacterSaving, setAddCharacterSaving] = useState(false)
  const addCharacterSavingRef = useRef(false)
  const characterAvatarUploadRef = useRef(null)
  const characterSaveAttemptRef = useRef(null)
  const characterImageQueueRef = useRef(null)
  const [characterQueueTasks, setCharacterQueueTasks] = useState([])
  const [characterQueueIssue, setCharacterQueueIssue] = useState('')
  const characterQueueRetryRef = useRef(null)
  const [morePopupOpen, setMorePopupOpen] = useState(false)
  const [authorNoteOpen, setAuthorNoteOpen] = useState(false)
  const [authorNoteDraft, setAuthorNoteDraft] = useState('')
  const [audioSheetOpen, setAudioSheetOpen] = useState(false)
  const [audioFile, setAudioFile] = useState(null)
  const [audioPreviewUrl, setAudioPreviewUrl] = useState('')
  const [audioDuration, setAudioDuration] = useState(0)
  const [audioUploading, setAudioUploading] = useState(false)
  const [audioUploadProgress, setAudioUploadProgress] = useState(0)
  const audioUploadBusyRef = useRef(false)
  const audioUploadControllerRef = useRef(null)
  const audioUploadCacheRef = useRef(new WeakMap())
  const audioPreviewRef = useRef('')
  audioPreviewRef.current = audioPreviewUrl
  useEffect(() => () => {
    audioUploadControllerRef.current?.abort()
    if (audioPreviewRef.current) URL.revokeObjectURL(audioPreviewRef.current)
  }, [])
  const [symbolPanelOpen, setSymbolPanelOpen] = useState(false)
  const [stickerOpen, setStickerOpen] = useState(false)
  const [stickerHeight, setStickerHeight] = useState(320)
  const [composerMode, setComposerMode] = useState('message')
  const [activeMessageId, setActiveMessageId] = useState('')
  const [messageToolbarPosition, setMessageToolbarPosition] =
    useState(null)
  const [messageEditMode, setMessageEditMode] = useState(null)
  const [notificationSettingsTarget, setNotificationSettingsTarget] = useState(null)
  const notificationCharacterReturnRef = useRef(null)
  const notificationCharacterReturnKey = `shadow_chat_notification_return_${storyId}`
  const [notificationCharacterRevision, setNotificationCharacterRevision] = useState(0)
  const notificationCharacterAdding =
  Boolean(notificationCharacterReturnRef.current) &&
  (imageSourceOpen || addPopupOpen)
  const [notificationMaxVisible, setNotificationMaxVisible] = useState(2)
  const [episodeLeadCharacterId, setEpisodeLeadCharacterId] = useState('')
  const [savedSeconds, setSavedSeconds] = useState(0)
  const [draftSaveStatus, setDraftSaveStatus] = useState('local')
  const draftSnapshotRef = useRef(null)
  const localSignatureRef = useRef('')
  const serverSignatureRef = useRef('')
  const serverVersionRef = useRef(null)
  const serverEpisodeIdRef = useRef('')
  const serverBusyRef = useRef(null)
  const serverDueRef = useRef(0)
  const saveConflictRef = useRef(false)
  const tabConflictRef = useRef(false)
  const hydrationRef = useRef(false)
  const writerIdRef = useRef(globalThis.crypto?.randomUUID?.() || makeId())
  const createEpisodeIdRef = useRef('')
  const manualSaveRef = useRef(false)
  const savedCreateResultRef = useRef(null)
  const publishBusyRef = useRef(false)
  const [recoveryChoice, setRecoveryChoice] = useState(null)
  const [recoveryList, setRecoveryList] = useState(null)
  const [loadFailure, setLoadFailure] = useState('')
  const [conflictCode, setConflictCode] = useState('')
  const restoreDraftActionRef = useRef(null)
  const didHydrateRef = useRef(false)
  const handoffRef = useRef(location.state?.chatPublishHandoff || null)
  const recoveryBlockedRef = useRef(false)
  const publishedDraftRef = useRef(false)
  const [draftHydrated, setDraftHydrated] = useState(false)
  const [publishSettingsOpen, setPublishSettingsOpen] = useState(false)
  const [settingsSaving, setSettingsSaving] = useState(false)
  const [storyRecord, setStoryRecord] = useState(null)
  const [storyInfoLoading, setStoryInfoLoading] = useState(true)
  const [storyLanguage, setStoryLanguage] = useState('Khmer')
  const [mainGenre, setMainGenre] = useState('Other')
  const [storySettings, setStorySettings] = useState([])
  const [legacyStorySettingsBlank, setLegacyStorySettingsBlank] = useState(true)
  const [storyTags, setStoryTags] = useState([])
  const [storyUpdateDays, setStoryUpdateDays] = useState([])
  const [storyStatus, setStoryStatus] = useState('New')
  const [storyAdult, setStoryAdult] = useState(false)
  const [releaseOption, setReleaseOption] = useState('publish')
  const [scheduleDate, setScheduleDate] = useState('')
  const [scheduleTime, setScheduleTime] = useState('')
  const [episodeAdult, setEpisodeAdult] = useState(false)
  const [episodeFree, setEpisodeFree] = useState(true)
  const [successOpen, setSuccessOpen] = useState(false)
  const [publishedIsFirstEpisode, setPublishedIsFirstEpisode] = useState(false)
  const [publishedEpisodeNumber, setPublishedEpisodeNumber] = useState(null)
  const [, refreshGuide] = useState(0)

  useEffect(() => {
    const textarea = composerRef.current
    if (!textarea) return
    textarea.style.height = 'auto'
    textarea.style.height = `${Math.min(textarea.scrollHeight, 96)}px`
    textarea.style.overflowY = textarea.scrollHeight > 96 ? 'auto' : 'hidden'
  }, [draft])

  const requestedEpisodeId =
  searchParams.get('episodeId') ||
  searchParams.get('episode_id') ||
  ''
const startNewEpisode = !requestedEpisodeId
  const requestedReturnTo = searchParams.get('returnTo')
const storyManagerPath = `/author/story/${storyId}/manage`

const returnTo =
  requestedReturnTo === '/author/stories' ||
  requestedReturnTo === '/author/dashboard' ||
  requestedReturnTo === storyManagerPath
    ? requestedReturnTo
    : storyManagerPath
const draftScope = startNewEpisode
  ? 'new'
  : requestedEpisodeId
    ? `episode_${requestedEpisodeId}`
    : 'new'
const storageKey =
  `chat_story_editor_draft_${storyId || 'unknown'}_${draftScope}`
const gallerySnapshotKey =
  `chat_story_editor_gallery_snapshot_${storyId || 'unknown'}_${draftScope}`
  const castStorageKey =
  `chat_story_episode_cast_${storyId || 'unknown'}_new`

  useEffect(() => {
    let ignore = false

    async function loadStoryInfo() {
      const token = getAuthToken()

      if (!token) {
        setStoryInfoLoading(false)
        setLoadFailure('CHAT_LOGIN_REQUIRED')
        return
      }

      try {
        setStoryInfoLoading(true)

        let story = handoffRef.current?.episodeId === requestedEpisodeId &&
          String(handoffRef.current?.story?.id || '') === storyId ? handoffRef.current.story : null
        if (!story) {
          const response = await fetch(`${API_BASE_URL}/api/stories/${storyId}`, {
            headers: { Authorization: `Bearer ${token}` },
          })
          const data = await response.json().catch(() => ({}))
          if (!response.ok || data.ok === false || !data.story) {
            throw new Error(data.message || getDisplayText('episodeEditor.storyLoading'))
          }
          story = data.story
        }
        if (ignore) return
        const settings = (
          Array.isArray(story.story_settings)
            ? story.story_settings
            : []
        )
          .map((item) => String(item || '').trim())
          .filter(Boolean)
          .slice(0, 6)

        const tags = (
          Array.isArray(story.tags)
            ? story.tags
            : []
        )
          .map((item) => String(item || '').trim())
          .filter(Boolean)
          .slice(0, 6)

        const updateDays = (
          Array.isArray(story.update_days)
            ? story.update_days
            : []
        )
          .map((item) => String(item || '').trim())
          .filter(Boolean)

        setStoryRecord(story)
        setStoryLanguage(story.story_language || 'Khmer')
        setMainGenre(story.main_genre || 'Other')
        setStorySettings(settings)
        setLegacyStorySettingsBlank(settings.length === 0)
        setStoryTags(tags)
        setStoryUpdateDays(updateDays)
        setStoryStatus(story.story_status || 'New')
        setStoryAdult(Boolean(story.is_adult))
      } catch (error) {
        if (!ignore) {
          setLoadFailure('CHAT_STORY_INFO_FAILED')
          chatEpisodeDiagnostic('CHAT_STORY_INFO_FAILED', storyId, requestedEpisodeId, 'RESTORE_DRAFT')
          showToast(error.message || getDisplayText('episodeEditor.storyLoading'))
        }
      } finally {
        if (!ignore) {
          setStoryInfoLoading(false)
        }
      }
    }

    if (storyId) {
      loadStoryInfo()
    } else {
      setStoryInfoLoading(false)
    }

    return () => {
      ignore = true
    }
  }, [storyId])

  useEffect(() => {
  const update = () => {
    refreshGuide(value => value + 1)
  }

  window.addEventListener(
    'shadow-author-creation-guide-change',
    update
  )

  update()

  return () => {
    window.removeEventListener(
      'shadow-author-creation-guide-change',
      update
    )
  }
}, [])

  const characterMap = useMemo(() => {
    return characters.reduce((result, character) => {
      result[character.id] = character
      return result
    }, {})
  }, [characters])

  const selectedCharacter = selectedCharacterId
    ? characterMap[selectedCharacterId] || null
    : null

  const defaultLeadCharacterId =
  characters.find(
    (character) => character.isLead
  )?.id ||
  characters.find(
    (character) =>
      character.chatSide === 'right'
  )?.id ||
  characters.find(
    (character) =>
      character.group === 'main'
  )?.id ||
  characters[0]?.id ||
  ''

const effectiveLeadCharacterId =
  episodeLeadCharacterId ||
  defaultLeadCharacterId

const activeMessage =
  messages.find(
    (message) =>
      message.id === activeMessageId
  ) || null

const storyMessages = messages.filter(
  (message) =>
    message.type !== 'author_note'
)

const activeStoryIndex =
  storyMessages.findIndex(
    (message) =>
      message.id === activeMessageId
  )

const activeMessageCharacter =
  activeMessage?.characterId
    ? characterMap[
        activeMessage.characterId
      ] || null
    : null

const activeMessageIsLead =
  activeMessage?.type === 'chat' &&
  activeMessage.characterId ===
    effectiveLeadCharacterId

const canMoveActiveMessageUp =
  activeStoryIndex > 0

const canMoveActiveMessageDown =
  activeStoryIndex >= 0 &&
  activeStoryIndex <
    storyMessages.length - 1


const registerMessageElement = (
  messageId,
  node
) => {
  if (node) {
    messageElementsRef.current.set(
      messageId,
      node
    )
    return
  }

  messageElementsRef.current.delete(
    messageId
  )
}

useEffect(() => {
  if (!activeMessageId) {
    setMessageToolbarPosition(null)
    return undefined
  }

  messageToolbarAutoScrollRef.current = ''
  let timeoutId = 0

  const updateToolbarPosition = () => {
    const element =
      messageElementsRef.current.get(
        activeMessageId
      )

    if (!element) {
      setMessageToolbarPosition(null)
      return
    }

    const rect =
      element.getBoundingClientRect()

    const toolbarActions = 3 +
      Number(!['image', 'audio', 'voice'].includes(activeMessage?.type)) +
      Number(activeMessage?.type === 'chat' && !activeMessageIsLead) +
      Number(canMoveActiveMessageUp) +
      Number(canMoveActiveMessageDown) +
      Number(activeMessage?.type === 'notification')
    const toolbarHeight = toolbarActions > 7 ? Math.ceil(toolbarActions / 2) * 60 : 64
    const gap = 8
    const topSafeArea = 62
    const bottomSafeArea = 170
    const bottomLimit =
      window.innerHeight -
      bottomSafeArea
    const belowTop = rect.bottom + gap
    const aboveTop =
      rect.top - gap - toolbarHeight
    const canPlaceBelow =
      belowTop + toolbarHeight <=
      bottomLimit
    const canPlaceAbove =
      aboveTop >= topSafeArea

    if (
      !canPlaceBelow &&
      !canPlaceAbove &&
      messageToolbarAutoScrollRef.current !==
        activeMessageId
    ) {
      messageToolbarAutoScrollRef.current =
        activeMessageId

      element.scrollIntoView({
        behavior: 'smooth',
        block: 'center',
      })

      timeoutId = window.setTimeout(
        updateToolbarPosition,
        320
      )
      return
    }

    const top = canPlaceBelow
      ? belowTop
      : canPlaceAbove
        ? aboveTop
        : Math.max(
            topSafeArea,
            Math.min(
              belowTop,
              bottomLimit -
                toolbarHeight
            )
          )

    setMessageToolbarPosition({
      top,
      placement: canPlaceBelow
        ? 'below'
        : 'above',
    })
  }

  const frameId =
    window.requestAnimationFrame(
      updateToolbarPosition
    )

  window.addEventListener(
    'resize',
    updateToolbarPosition
  )
  window.addEventListener(
    'scroll',
    updateToolbarPosition,
    true
  )

  return () => {
    window.cancelAnimationFrame(frameId)
    window.clearTimeout(timeoutId)
    window.removeEventListener(
      'resize',
      updateToolbarPosition
    )
    window.removeEventListener(
      'scroll',
      updateToolbarPosition,
      true
    )
  }
}, [
  activeMessageId,
  activeMessageIsLead,
  canMoveActiveMessageDown,
  canMoveActiveMessageUp,
  messages,
])

  useEffect(() => {
  if (
    !episodeLeadCharacterId &&
    defaultLeadCharacterId
  ) {
    setEpisodeLeadCharacterId(
      defaultLeadCharacterId
    )
  }
}, [
  defaultLeadCharacterId,
  episodeLeadCharacterId,
])

  const wordCount = useMemo(() => {
  return messages
    .filter((message) => message.type !== 'author_note')
    .reduce((total, message) => total + countWords(message.text), 0)
}, [messages])

  const showToast = (message) => {
    setToast(message)
    window.setTimeout(() => setToast(''), 2300)
  }

  const { requireAgreement, agreementModal } = useStoryPublishAgreementGate({
    storyId,
    apiBaseUrl: API_BASE_URL,
    getAuthToken,
    navigate,
    onError: showToast,
  })

  const openTitlePopup = () => {
  setTitleDraft(episodeTitle)
  setTitlePopupOpen(true)
}

const saveEpisodeTitle = () => {
  const cleanTitle = titleDraft.trim()
  if (!cleanTitle) return

  setEpisodeTitle(cleanTitle)
  setTitlePopupOpen(false)
}

useEffect(() => {
  if (!titlePopupOpen) return undefined

  const previousOverflow = document.body.style.overflow
  document.body.style.overflow = 'hidden'

  return () => {
    document.body.style.overflow = previousOverflow
  }
}, [titlePopupOpen])

  useEffect(() => {
  messagesRef.current = messages
}, [messages])

useEffect(() => {
  undoStackRef.current = []
  redoStackRef.current = []
  setCanUndo(false)
  setCanRedo(false)
}, [requestedEpisodeId, startNewEpisode, storyId])

const commitMessages = (updater) => {
  const current = messagesRef.current
  const next = typeof updater === 'function' ? updater(current) : updater

  undoStackRef.current = [...undoStackRef.current.slice(-49), current]
  redoStackRef.current = []
  messagesRef.current = next

  setMessages(next)
  setCanUndo(true)
  setCanRedo(false)
}

const handleUndo = () => {
  if (!undoStackRef.current.length) return

  const previous = undoStackRef.current.at(-1)
  undoStackRef.current = undoStackRef.current.slice(0, -1)
  redoStackRef.current = [...redoStackRef.current.slice(-49), messagesRef.current]
  messagesRef.current = previous

  setMessages(previous)
  setCanUndo(undoStackRef.current.length > 0)
  setCanRedo(true)
}

const handleRedo = () => {
  if (!redoStackRef.current.length) return

  const next = redoStackRef.current.at(-1)
  redoStackRef.current = redoStackRef.current.slice(0, -1)
  undoStackRef.current = [...undoStackRef.current.slice(-49), messagesRef.current]
  messagesRef.current = next

  setMessages(next)
  setCanUndo(true)
  setCanRedo(redoStackRef.current.length > 0)
}

  useEffect(() => {
    // StrictMode may replay effects; do not restore or prompt twice.
    if (didHydrateRef.current) return
    didHydrateRef.current = true
    hydrationRef.current = false
    recoveryBlockedRef.current = false
    setDraftHydrated(false)
    try {
      if (startNewEpisode) createEpisodeIdRef.current = newChatEpisodeId()
      serverEpisodeIdRef.current = requestedEpisodeId || ''
  const restoreDraft = (parsed) => {
  draftSnapshotRef.current = parsed
  serverVersionRef.current = startNewEpisode ? null : parsed.serverUpdatedAt || null
  serverSignatureRef.current = startNewEpisode ? '' : parsed.serverSignature || ''
  if (startNewEpisode && CHAT_EPISODE_UUID.test(String(parsed.clientEpisodeId || ''))) createEpisodeIdRef.current = parsed.clientEpisodeId
  const restoredEpisodeId = startNewEpisode ? '' : requestedEpisodeId
  serverEpisodeIdRef.current = restoredEpisodeId
  setDraft(String(parsed.draft || ''))
  setSelectedCharacterId(parsed.selectedCharacterId || null)
  setComposerMode(parsed.composerMode || 'message')
  setMessageEditMode(parsed.messageEditMode || null)
  setAuthorNoteDraft(String(parsed.authorNoteDraft || ''))
  setTitleDraft(String(parsed.titleDraft || ''))
  setNotificationMaxVisible(Math.min(3, Math.max(1, Number(parsed.notificationMaxVisible || 2))))
  const restoredMessages =
    Array.isArray(parsed.messages)
      ? parsed.messages.map((message) => message?.type === 'image' &&
          message.uploadTaskId && /^blob:/i.test(String(message.imageUrl || ''))
        ? { ...message, imageUrl: '' }
        : message)
      : []

  const restoredCharacters =
    Array.isArray(parsed.characters)
      ? parsed.characters
          .map((character) =>
            character?.role_group
              ? mapCharacter(character)
              : character
          )
          .filter(
            (character) =>
              character?.id
          )
      : []

  const savedTitle = String(
    parsed.episodeTitle || ''
  ).trim()

  restoredEditorDraftRef.current =
    Boolean(
      restoredMessages.length ||
        savedTitle ||
        parsed.draft ||
        parsed.episodeId
    )

  restoredDraftCharactersRef.current =
    restoredCharacters.length > 0

  messagesRef.current =
    restoredMessages

  setMessages(
    restoredMessages
  )

  if (restoredCharacters.length) setCharacters(restoredCharacters)

  setEpisodeTitle(
    savedTitle === 'Episode 1' ||
      savedTitle === 'New Episode'
      ? ''
      : savedTitle
  )

  setEpisodeId(restoredEpisodeId)

  setEpisodeLeadCharacterId(
    parsed.leadCharacterId || ''
  )
}


      restoreDraftActionRef.current = restoreDraft
      const localRaw = localStorage.getItem(storageKey)
      const galleryRaw = sessionStorage.getItem(gallerySnapshotKey)
      const local = readChatDraft(localRaw)
      const gallery = readChatDraft(galleryRaw)
      // Prefer the newer valid snapshot; never silently discard a different draft.
      const entries = [
        { raw: localRaw, parsed: local, source: 'local' },
        { raw: galleryRaw, parsed: gallery, source: 'gallery' },
      ].filter(entry => entry.raw)
      const valid = entries.filter(entry => entry.parsed &&
        (startNewEpisode ? !entry.parsed.episodeId :
          !entry.parsed.episodeId || String(entry.parsed.episodeId) === requestedEpisodeId))
      valid.sort((a, b) => (Date.parse(b.parsed.updatedAt || '') || 0) - (Date.parse(a.parsed.updatedAt || '') || 0))
      const candidate = valid[0]
      for (const entry of entries) {
        if (entry === candidate || entry.raw === candidate?.raw) continue
        if (!entry.parsed || hasChatDraftWork(entry.parsed)) {
          archiveChatDraft(storyId, entry.raw)
          if (!entry.parsed || !valid.includes(entry)) {
            chatEpisodeDiagnostic('CHAT_NEW_EP_STALE_ID', storyId, entry.parsed?.episodeId, 'RESTORE_DRAFT')
          }
        }
        if (entry.source === 'gallery') sessionStorage.removeItem(gallerySnapshotKey)
        else localStorage.removeItem(storageKey)
      }
      // A saved episode ID found in a New scope is never automatically restored.
      // Offer explicit recovery of the original work, or start clean.
      const stale = startNewEpisode && entries.find(entry => entry.parsed?.episodeId)
      if (startNewEpisode && (hasChatDraftWork(candidate?.parsed) || stale)) {
        recoveryBlockedRef.current = true
        setRecoveryChoice({ candidate: hasChatDraftWork(candidate?.parsed) ? candidate : stale })
        return
      }
      if (candidate) {
        restoreDraft(candidate.parsed)
        if (candidate.source === 'gallery') {
          localStorage.setItem(storageKey, candidate.raw)
          if (localStorage.getItem(storageKey) !== candidate.raw) throw new Error('Draft transfer verification failed')
        }
      }
      if (galleryRaw) sessionStorage.removeItem(gallerySnapshotKey)
      setDraftHydrated(true)
    } catch {
      recoveryBlockedRef.current = true
      setLoadFailure('CHAT_DRAFT_STORAGE_FAILED')
      setDraftSaveStatus('failed')
      chatEpisodeDiagnostic('CHAT_DRAFT_STORAGE_FAILED', storyId, requestedEpisodeId, 'RESTORE_DRAFT')
    }
  }, [storageKey, gallerySnapshotKey, storyId, requestedEpisodeId, startNewEpisode])

  const finishNewDraftRecovery = (choice) => {
    const candidate = recoveryChoice?.candidate
    if (!candidate) return
    try {
      const old = candidate.parsed
      const activeRaw = localStorage.getItem(storageKey)
      if (activeRaw && activeRaw !== candidate.raw) archiveChatDraft(storyId, activeRaw)
      const galleryRaw = sessionStorage.getItem(gallerySnapshotKey)
      if (galleryRaw && galleryRaw !== candidate.raw) archiveChatDraft(storyId, galleryRaw)
      if (choice === 'existing') {
        const id = String(old?.episodeId || '')
        if (!CHAT_EPISODE_UUID.test(id)) throw new Error('Invalid episode ID')
        archiveChatDraft(storyId, candidate.raw)
        // Do not overwrite a separate edit draft. Open the server episode normally.
        localStorage.removeItem(storageKey)
        sessionStorage.removeItem(gallerySnapshotKey)
        navigate(`/author/story/${storyId}/chat/editor?${new URLSearchParams({ episodeId: id, returnTo })}`, { replace: true })
        return
      }
      if (choice === 'blank') {
        archiveChatDraft(storyId, candidate.raw)
        createEpisodeIdRef.current = newChatEpisodeId()
        restoreDraftActionRef.current({ messages: [], characters: [], episodeId: '', clientEpisodeId: createEpisodeIdRef.current })
        localStorage.removeItem(storageKey)
      } else {
        const copy = choice === 'copy' || Boolean(old.episodeId)
        if (copy) archiveChatDraft(storyId, candidate.raw)
        const parsed = { ...old, episodeId: '', serverUpdatedAt: null, serverSignature: '',
          clientEpisodeId: copy || !CHAT_EPISODE_UUID.test(String(old.clientEpisodeId || '')) ? newChatEpisodeId() : old.clientEpisodeId }
        const raw = JSON.stringify(parsed)
        localStorage.setItem(storageKey, raw)
        if (localStorage.getItem(storageKey) !== raw) throw new Error('Draft transfer verification failed')
        restoreDraftActionRef.current(parsed)
      }
      sessionStorage.removeItem(gallerySnapshotKey)
      recoveryBlockedRef.current = false
      localSignatureRef.current = ''
      saveConflictRef.current = false
      setConflictCode('')
      setRecoveryChoice(null)
      setRecoveryList(null)
      setDraftHydrated(true)
    } catch {
      setDraftSaveStatus('failed')
      chatEpisodeDiagnostic('CHAT_DRAFT_STORAGE_FAILED', storyId, requestedEpisodeId, 'RESTORE_DRAFT')
      showToast(chatDraftText('Could not preserve your draft. Free device storage and retry.', 'មិនអាចរក្សាទុក Draft បានទេ។ សូមបង្កើនទំហំទំនេរ ហើយព្យាយាមម្ដងទៀត។'))
    }
  }

  const openRecoveredDrafts = () => {
    try {
      const prefix = `chat_story_editor_recovery_${storyId}_`
      const list = []
      for (let i = 0; i < localStorage.length; i += 1) {
        const key = localStorage.key(i)
        if (!key?.startsWith(prefix)) continue
        const raw = localStorage.getItem(key)
        const parsed = readChatDraft(raw)
        if (parsed && hasChatDraftWork(parsed)) list.push({ key, raw, parsed, source: 'archive' })
      }
      list.sort((a,b) => (Date.parse(b.parsed.updatedAt || '') || 0) - (Date.parse(a.parsed.updatedAt || '') || 0))
      setRecoveryList(list)
    } catch { showToast('Could not read local recovery drafts.') }
  }

  const reviewArchivedDraft = (candidate) => {
    // Preserve current work before leaving it or replacing its contents.
    if (!flushLocalDraft()) return showToast(getDisplayText('chatStoryEditor.failedSaveEpisode'))
    // Recovery from an archive is an explicit COPY, not an update to its old ID.
    recoveryBlockedRef.current = true
    hydrationRef.current = false
    setDraftHydrated(false)
    setRecoveryList(null)
    setRecoveryChoice({ candidate, archive: true })
  }

  // Record a repeated mount pattern only when it actually happens. No polling.
  const loopRecordedRef = useRef(false)
  useEffect(() => {
    if (loopRecordedRef.current) return
    loopRecordedRef.current = true
    try {
      const key = `shadow_chat_editor_loop_${storyId}`
      const now = Date.now()
      const old = JSON.parse(sessionStorage.getItem(key) || 'null')
      const count = old && now - old.first < 30000 ? Number(old.count || 0) + 1 : 1
      const first = count === 1 ? now : old.first
      sessionStorage.setItem(key, JSON.stringify({ first, count }))
      if (count === 5) chatEpisodeDiagnostic('CHAT_EP_CREATE_LOOP', storyId, requestedEpisodeId, 'RESTORE_DRAFT')
    } catch {}
  }, [storyId, requestedEpisodeId])

  const getServerSignature = (snapshot) => JSON.stringify({
    episodeTitle: snapshot.episodeTitle,
    leadCharacterId: snapshot.leadCharacterId,
    characters: snapshot.characters.map((character) => character.id),
    messages: snapshot.messages,
    notificationMaxVisible: snapshot.messages.some((message) => message.type === 'notification') ? snapshot.notificationMaxVisible : undefined,
  })

  const serializeLocalDraft = () => {
    const snapshot = draftSnapshotRef.current
    if (!snapshot) return null
    const payload = {
      ...snapshot,
      messages: (snapshot.messages || []).map((message) =>
        message?.type === 'image' && message.uploadTaskId &&
        /^blob:/i.test(String(message.imageUrl || ''))
          ? { ...message, imageUrl: '' }
          : message
      ),
      episodeId: serverEpisodeIdRef.current || (startNewEpisode ? '' : requestedEpisodeId),
      serverUpdatedAt: serverVersionRef.current,
      serverSignature: serverSignatureRef.current,
      clientEpisodeId: createEpisodeIdRef.current,
      writerId: writerIdRef.current,
    }
    return JSON.stringify(payload)
  }

  const preserveDraftForExit = () => {
    if (!hydrationRef.current || publishedDraftRef.current) return true
    if (!tabConflictRef.current) return flushLocalDraft()
    try {
      const raw = serializeLocalDraft()
      if (raw) archiveChatDraft(storyId, raw)
      return Boolean(raw)
    } catch { return false }
  }

  const flushLocalDraft = () => {
    if (publishedDraftRef.current) return true
    if (!draftSnapshotRef.current || !hydrationRef.current || recoveryBlockedRef.current || tabConflictRef.current) return false
    const serialized = serializeLocalDraft()
    try {
      if (serialized === localSignatureRef.current && localStorage.getItem(storageKey) === serialized) return true
      localStorage.setItem(storageKey, serialized)
      localSignatureRef.current = serialized
      setSavedSeconds(0)
      setDraftSaveStatus((current) => current === 'saving' ? current : 'local')
      return true
    } catch {
      setDraftSaveStatus('failed')
      return false
    }
  }


  const chatHasPendingImages = chatStoryPendingImageCount(messages) > 0

  useEffect(() => {
    if (!draftHydrated || loading || loadFailure || !storyId) return undefined
    let queue
    try {
      queue = createChatStoryInlineUploadQueue({
        storyId,
        draftKey: storageKey,
        getToken: getAuthToken,
        apiBaseUrl: API_BASE_URL,
        onChange: () => { void chatImageReconcileRef.current?.() },
      })
    } catch (error) {
      if (chatStoryPendingImageCount(messagesRef.current)) {
        showToast(error.message || getDisplayText('chatStoryEditor.failedUploadImage'))
      }
      return undefined
    }
    let disposed = false
    let reconciling = false
    let rerun = false
    chatImageQueueRef.current = queue

    const reconcile = async () => {
      if (disposed || publishedDraftRef.current) return
      if (reconciling) {
        rerun = true
        return
      }
      reconciling = true
      try {
        const before = messagesRef.current
        const { messages: resolved, finishedIds } = await queue.resolve(before)
        if (disposed || chatImageQueueRef.current !== queue) return
        if (messagesRef.current !== before) {
          rerun = true
          return
        }
        let next = resolved
        let canAcknowledge = false
        if (finishedIds.length && draftSnapshotRef.current) {
          const previousSnapshot = draftSnapshotRef.current
          draftSnapshotRef.current = {
            ...previousSnapshot,
            messages: resolved,
            updatedAt: new Date().toISOString(),
          }
          canAcknowledge = flushLocalDraft()
          if (!canAcknowledge) draftSnapshotRef.current = previousSnapshot
        }
        if (finishedIds.length && !canAcknowledge) {
          const previousById = new Map(before.map((message) => [message.id, message]))
          next = resolved.map((message) => {
            const previous = previousById.get(message.id)
            return previous?.uploadTaskId && !message.uploadTaskId
              ? { ...message, uploadTaskId: previous.uploadTaskId, uploadState: 'uploaded', uploadProgress: 100 }
              : message
          })
        }
        const changed = next.length !== before.length || next.some((message, index) =>
          message.imageUrl !== before[index]?.imageUrl ||
          message.uploadTaskId !== before[index]?.uploadTaskId ||
          message.uploadState !== before[index]?.uploadState ||
          message.uploadProgress !== before[index]?.uploadProgress
        )
        if (changed) {
          messagesRef.current = next
          setMessages(next)
          if (draftSnapshotRef.current) {
            draftSnapshotRef.current = {
              ...draftSnapshotRef.current,
              messages: next,
              updatedAt: new Date().toISOString(),
            }
          }
        }
        if (canAcknowledge) {
          const completedById = new Map(resolved.filter((message) =>
            before.some((old) => old.id === message.id && old.uploadTaskId && !message.uploadTaskId)
          ).map((message) => [message.id, message]))
          const updateHistory = (stack) => stack.map((history) => history.map((message) =>
            completedById.has(message.id) ? completedById.get(message.id) : message
          ))
          undoStackRef.current = updateHistory(undoStackRef.current)
          redoStackRef.current = updateHistory(redoStackRef.current)
          await queue.acknowledge(finishedIds)
        }
      } catch (error) {
        if (!disposed && /storage|quota|indexeddb/i.test(String(error?.message || ''))) {
          setDraftSaveStatus('failed')
        }
      } finally {
        reconciling = false
        if (rerun && !disposed) {
          rerun = false
          queueMicrotask(() => { void reconcile() })
        }
      }
    }

    chatImageReconcileRef.current = reconcile
    queue.start()
    void reconcile()
    const timer = window.setInterval(() => { void reconcile() }, 8000)
    return () => {
      disposed = true
      window.clearInterval(timer)
      if (chatImageQueueRef.current === queue) chatImageQueueRef.current = null
      if (chatImageReconcileRef.current === reconcile) chatImageReconcileRef.current = null
      queue.stop()
    }
  }, [draftHydrated, loading, loadFailure, storyId, storageKey])

  const retryChatImage = async (taskId) => {
    try {
      const queue = chatImageQueueRef.current
      if (!queue) throw new Error('Local image queue is not ready')
      const retried = await queue.retry(taskId)
      if (!retried) throw new Error('This local image is no longer available')
      void chatImageReconcileRef.current?.()
    } catch (error) {
      showToast(error.message || getDisplayText('chatStoryEditor.failedUploadImage'))
    }
  }

  useEffect(() => {
    if (!storyId || loading) return undefined
    const initialToken = getAuthToken()
    const accountId = chatStoryQueueUserId(initialToken)
    if (!accountId) return undefined
    const ownerId = `${accountId}:chat-character:${storyId}`
    let disposed = false
    let savingTask = false
    const savingIds = new Set()
    const blockedIds = new Set()
    let queue = null
    const belongs = (task) => task?.category === 'chat_story_character' &&
      String(task.context?.storyId) === String(storyId)

    const refreshTasks = async () => {
      if (!queue || disposed) return []
      const tasks = (await queue.list()).filter(belongs)
      if (!disposed) setCharacterQueueTasks(tasks)
      return tasks
    }

    const persistCharacter = async (task) => {
      if (disposed || savingIds.has(task.id) || blockedIds.has(task.id) || task.status !== 'uploaded') return
      const imageUrl = String(task.result?.image_url || '')
      if (!/^https?:\/\//i.test(imageUrl)) return
      const context = task.context || {}
      savingIds.add(task.id)
      savingTask = true
      try {
        const token = getAuthToken()
        if (chatStoryQueueUserId(token) !== accountId) {
          throw new Error(getDisplayText('chatStoryEditor.sessionChanged'))
        }
        const response = await fetch(`${API_BASE_URL}/api/stories/${storyId}/chat/characters`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
          body: JSON.stringify({ characters: [{
            id: context.characterId,
            role_group: 'background',
            nickname: context.name,
            avatar_url: imageUrl,
            avatar_source: 'device',
            is_lead: false,
            chat_side: 'left',
            gender: context.gender === 'female' ? 'Female' : context.gender === 'male' ? 'Male' : context.gender || null,
            birthday: null,
            height_cm: null,
            occupation: null,
            personality: null,
            relationship: null,
            bio: null,
          }] }),
        })
        const data = await response.json().catch(() => ({}))
        if (!response.ok || data.ok === false) {
          const error = new Error(data.message || getDisplayText('chatStoryEditor.failedAddCharacter'))
          error.status = response.status
          throw error
        }
        if (chatStoryQueueUserId(getAuthToken()) !== accountId) throw new Error(getDisplayText('chatStoryEditor.sessionChanged'))
        const row = (data.characters || []).find((item) => String(item.id) === String(context.characterId)) ||
          (data.characters || []).find((item) => item.role_group === 'background' &&
            String(item.nickname || '') === String(context.name || '') &&
            String(item.avatar_url || '') === imageUrl)
        if (!row?.id) throw new Error(getDisplayText('chatStoryEditor.characterSavedMissing'))
        const saved = mapCharacter(row)
        if (!disposed) {
          setCharacters((current) => current.some((character) => String(character.id) === String(saved.id))
            ? current.map((character) => String(character.id) === String(saved.id) ? saved : character)
            : [...current, saved])
          if (!notificationCharacterReturnRef.current) {
            setSelectedCharacterId((current) => current || saved.id)
          }
          setCharacterQueueIssue('')
          showToast(getDisplayText('chatStoryEditor.characterAdded'))
        }
        const raw = sessionStorage.getItem(castStorageKey)
        let cast = {}
        try { cast = JSON.parse(raw || '{}') || {} } catch {}
        sessionStorage.setItem(castStorageKey, JSON.stringify({
          ...cast,
          characterIds: [...new Set([...(Array.isArray(cast.characterIds) ? cast.characterIds : []), String(saved.id)])],
          updatedAt: new Date().toISOString(),
        }))
        await queue.remove(task.id)
      } catch (error) {
        blockedIds.add(task.id)
        if (!disposed) setCharacterQueueIssue(error?.message || getDisplayText('chatStoryEditor.failedAddCharacter'))
      } finally {
        savingIds.delete(task.id)
        savingTask = false
        if (!disposed) void refreshTasks().catch(() => {})
      }
    }

    const reconcile = async () => {
      if (disposed || !queue) return
      const tasks = await refreshTasks()
      if (!savingTask) {
        for (const task of tasks) {
          if (task.status === 'uploaded') {
            void persistCharacter(task)
            break
          }
        }
      }
    }

    queue = createUploadQueueManager({
      ownerId,
      upload: async ({ task, file, signal, onProgress }) => {
        const token = getAuthToken()
        if (chatStoryQueueUserId(token) !== accountId || !belongs(task)) {
          const error = new Error(getDisplayText('chatStoryEditor.sessionChanged'))
          error.status = 401
          throw error
        }
        const imageUrl = await uploadCharacterImage(token, '', storyId, 0, { file, signal, onProgress })
        return { image_url: imageUrl }
      },
      onChange: ({ task }) => {
        if (belongs(task) && !disposed) void reconcile().catch(() => {})
      },
    })
    characterImageQueueRef.current = queue
    characterQueueRetryRef.current = async () => {
      blockedIds.clear()
      const tasks = await refreshTasks()
      for (const task of tasks) {
        if (task.status === 'failed' || task.status === 'retry_wait') await queue.retry(task.id)
      }
      setCharacterQueueIssue('')
      await reconcile()
    }
    queue.start()
    void reconcile().catch((error) => { if (!disposed) setCharacterQueueIssue(error.message || 'Local character queue failed') })
    const timer = window.setInterval(() => { void reconcile().catch(() => {}) }, 10000)
    return () => {
      disposed = true
      window.clearInterval(timer)
      if (characterImageQueueRef.current === queue) characterImageQueueRef.current = null
      characterQueueRetryRef.current = null
      queue.stop()
    }
  }, [storyId, loading, castStorageKey])

  const persistServerDraft = async (checkpoint = false) => {
    if (!hydrationRef.current || recoveryBlockedRef.current || loadFailure || publishedDraftRef.current) return null
    if (serverBusyRef.current) {
      await serverBusyRef.current
      if (checkpoint) return null
    }
    if (tabConflictRef.current || saveConflictRef.current) {
      throw new Error(getDisplayText('chatDraftSave.conflict'))
    }
    const snapshot = draftSnapshotRef.current
    if (snapshot?.messages?.some((message) => message?.type === 'image' &&
      (message.uploadTaskId || !/^https?:\/\//i.test(String(message.imageUrl || message.image_url || ''))))) {
      if (checkpoint) return null
      throw new Error('Chat images are still uploading. Wait for completion or retry failed images.')
    }
    const targetId = startNewEpisode ? '' : requestedEpisodeId
    if (!snapshot || (checkpoint && !targetId)) return null
    if (startNewEpisode && serverEpisodeIdRef.current) {
      // The server already acknowledged creation; only retry the local handoff.
      throw new Error('Episode already saved. Reopen the saved episode before continuing.')
    }
    if (!startNewEpisode && (serverEpisodeIdRef.current !== targetId || !serverVersionRef.current)) {
      chatEpisodeDiagnostic('CHAT_EP_SCOPE_MISMATCH', storyId, targetId, 'UPDATE_STORY')
      throw new Error('Episode identity or version is unavailable. Reload before saving.')
    }
    if (startNewEpisode && !CHAT_EPISODE_UUID.test(createEpisodeIdRef.current)) throw new Error('Invalid draft identifier')
    const signature = getServerSignature(snapshot)
    if (checkpoint && signature === serverSignatureRef.current) return null
    const token = getAuthToken()
    if (!token || navigator.onLine === false) return null
    if (!snapshot.episodeTitle.trim() || !snapshot.messages.some((item) => item.type !== 'author_note')) return null
    if (!flushLocalDraft()) throw new Error('Local draft could not be saved. Retry before sending to server.')
    const task = (async () => {
      const controller = new AbortController()
      const timeout = window.setTimeout(() => controller.abort(), 45000)
      setDraftSaveStatus('saving')
      try {
        const response = await fetch(`${API_BASE_URL}/api/stories/${storyId}/chat/episodes/save`, {
          method: 'POST',
          signal: controller.signal,
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            episode_id: targetId || null,
            client_episode_id: targetId ? null : createEpisodeIdRef.current,
            expected_updated_at: serverVersionRef.current,
            checkpoint,
            title: snapshot.episodeTitle.trim(),
            lead_character_id: snapshot.leadCharacterId || null,
            character_ids: snapshot.characters.map((character) => character.id),
            ...(snapshot.messages.some((item) => item.type === 'notification')
              ? { notification_settings: { max_visible: snapshot.notificationMaxVisible || 2 } }
              : {}),
            messages: snapshot.messages.map((message) => ({
              id: message.id,
              type: message.stickerImage ? 'sticker' : message.type,
              character_id: message.characterId || null,
              text: message.text || '',
              image_url: ['image', 'sticker', 'notification'].includes(message.stickerImage ? 'sticker' : message.type) ? message.imageUrl || message.image_url || null : null,
              ...(message.type === 'notification' ? {
                notification: {
                  dismiss_mode: message.notification?.dismissMode || 'duration',
                  duration_seconds: Number(message.notification?.durationSeconds || 4),
                  swipe_to_dismiss: message.notification?.swipeToDismiss !== false,
                },
              } : {}),
              ...(['audio', 'voice'].includes(message.type) ? {
                audio_url: message.audioUrl || message.audio_url || null,
                audio_duration: Number(message.audioDuration || message.audio_duration || 0),
              } : {}),
              created_at: message.createdAt || null,
            })),
          }),
        })
        const data = await response.json().catch(() => ({}))
        if (response.status === 409 || response.status === 404) {
          const code = String(data.code || (response.status === 404 ? 'CHAT_EP_NOT_FOUND' : 'CHAT_EP_VERSION_CONFLICT'))
          saveConflictRef.current = true
          setConflictCode(code)
          setDraftSaveStatus('conflict')
          flushLocalDraft()
          chatEpisodeDiagnostic(code === 'DRAFT_VERSION_CONFLICT' ? 'CHAT_EP_VERSION_CONFLICT' :
            ['EPISODE_DELETED','EPISODE_CREATE_ID_DELETED','EPISODE_CREATE_ID_REUSED'].includes(code) ? code : 'CHAT_EP_SAVE_CONFLICT', storyId, targetId, startNewEpisode ? 'CREATE_STORY' : 'UPDATE_STORY')
          throw new Error(data.message || getDisplayText('chatDraftSave.conflict'))
        }
        if (!response.ok || data.ok === false || !data.episode?.id) {
          chatEpisodeDiagnostic('CHAT_EP_SAVE_FAILED', storyId, targetId, startNewEpisode ? 'CREATE_STORY' : 'UPDATE_STORY')
          throw new Error(data.message || getDisplayText('chatStoryEditor.failedSaveEpisode'))
        }
        const expectedId = targetId || createEpisodeIdRef.current
        if (String(data.episode.id) !== expectedId || data.episode.deleted_at ||
            (startNewEpisode && !['draft','ready'].includes(String(data.episode.status || '')))) {
          saveConflictRef.current = true
          setConflictCode('CHAT_EP_RESPONSE_MISMATCH')
          chatEpisodeDiagnostic('CHAT_EP_RESPONSE_MISMATCH', storyId, targetId, 'CREATE_STORY')
          throw new Error('Unexpected episode identity or status. Your local draft was kept.')
        }
        if (snapshot.messages.some((item) => item.type === 'notification')) {
          let saved = null
          let savedContent = data.episode.content
          if (!savedContent) {
            const verifyResponse = await fetch(
              `${API_BASE_URL}/api/stories/${storyId}/episodes/${data.episode.id}`,
              { headers: { Authorization: `Bearer ${token}` }, signal: controller.signal }
            )
            const verified = await verifyResponse.json().catch(() => ({}))
            if (verifyResponse.ok && verified?.episode) savedContent = verified.episode.content
          }
          try {
            saved = typeof savedContent === 'string' ? JSON.parse(savedContent) : savedContent
          } catch {
            saved = null
          }
          const expected = snapshot.messages
            .filter((item) => item.type === 'notification')
            .map((item) => ({
              id: String(item.id),
              characterId: String(item.characterId || ''),
              text: String(item.text || ''),
              dismissMode: item.notification?.dismissMode || 'duration',
              durationSeconds: Number(item.notification?.durationSeconds || 4),
              swipeToDismiss: item.notification?.swipeToDismiss !== false,
              imageUrl: String(item.imageUrl || ''),
            }))
          const accepted = Array.isArray(saved?.messages)
            ? saved.messages.filter((item) => item.type === 'notification').map((item) => ({
                id: String(item.id),
                characterId: String(item.character_id || item.characterId || ''),
                text: String(item.text || ''),
                dismissMode: item.notification?.dismiss_mode || item.notification?.dismissMode || 'duration',
                durationSeconds: Number(item.notification?.duration_seconds || item.notification?.durationSeconds || 4),
                swipeToDismiss: item.notification?.swipe_to_dismiss !== false && item.notification?.swipeToDismiss !== false,
                imageUrl: String(item.image_url || item.imageUrl || ''),
              }))
            : []
          if (JSON.stringify(accepted) !== JSON.stringify(expected) ||
            Number(saved?.notification_settings?.max_visible) !== Number(snapshot.notificationMaxVisible || 2)) {
            throw new Error('Notification data could not be verified on the server. Your local draft remains saved; Backend support is required before publishing.')
          }
        }
        if (startNewEpisode) savedCreateResultRef.current = data
        serverVersionRef.current = data.episode.updated_at
        serverEpisodeIdRef.current = data.episode.id
        serverSignatureRef.current = signature
        setEpisodeId(data.episode.id)
        flushLocalDraft()
        setDraftSaveStatus(getServerSignature(draftSnapshotRef.current) === signature ? 'server' : 'local')
        return data
      } catch (error) {
        if (!saveConflictRef.current) chatEpisodeDiagnostic('CHAT_EP_SAVE_FAILED', storyId, targetId, startNewEpisode ? 'CREATE_STORY' : 'UPDATE_STORY')
        setDraftSaveStatus(saveConflictRef.current ? 'conflict' : 'failed')
        throw error
      } finally {
        window.clearTimeout(timeout)
        serverDueRef.current = Date.now() + 10 * 60 * 1000
      }
    })()
    serverBusyRef.current = task
    try {
      return await task
    } finally {
      if (serverBusyRef.current === task) serverBusyRef.current = null
    }
  }

  useEffect(() => {
    if (!draftHydrated || loading || loadFailure || recoveryBlockedRef.current || publishedDraftRef.current) return
    const previous = draftSnapshotRef.current
    draftSnapshotRef.current = {
      episodeTitle,
      episodeId,
      leadCharacterId: effectiveLeadCharacterId,
      characters,
      messages,
      notificationMaxVisible,
      draft,
      selectedCharacterId,
      composerMode,
      messageEditMode,
      authorNoteDraft,
      titleDraft,
      updatedAt: new Date().toISOString(),
    }
    hydrationRef.current = true
    if (!serverSignatureRef.current && requestedEpisodeId && !restoredEditorDraftRef.current) {
      serverSignatureRef.current = getServerSignature(draftSnapshotRef.current)
    }
    if (!serverDueRef.current) serverDueRef.current = Date.now() + 10 * 60 * 1000
    if (previous && getServerSignature(draftSnapshotRef.current) !== serverSignatureRef.current) setDraftSaveStatus('unsaved')
  }, [draftHydrated, loading, loadFailure, episodeTitle, episodeId, effectiveLeadCharacterId, characters, messages, notificationMaxVisible, draft, selectedCharacterId, composerMode, messageEditMode, authorNoteDraft, titleDraft])

  const draftActionsRef = useRef({})
  draftActionsRef.current = { flushLocalDraft, persistServerDraft, canCheckpoint: !startNewEpisode && !saving && !settingsSaving && !imageUploading && !chatHasPendingImages && !loading && !loadFailure && !publishSettingsOpen && !successOpen }

  useEffect(() => () => {
    draftActionsRef.current.flushLocalDraft()
  }, [])

  useEffect(() => {
    const localTimer = window.setInterval(() => draftActionsRef.current.flushLocalDraft(), 10000)
    const serverTimer = window.setInterval(() => {
      if (!draftActionsRef.current.canCheckpoint || !hydrationRef.current || document.visibilityState !== 'visible' || navigator.onLine === false || serverBusyRef.current || saveConflictRef.current || tabConflictRef.current || publishedDraftRef.current) return
      if (serverDueRef.current && Date.now() >= serverDueRef.current) {
        serverDueRef.current = Date.now() + 10 * 60 * 1000
        void draftActionsRef.current.persistServerDraft(true).catch(() => {})
      }
    }, 15000)
    const flush = () => draftActionsRef.current.flushLocalDraft()
    const beforeLeave = (event) => {
      if (hydrationRef.current && !publishedDraftRef.current && !preserveDraftForExit()) {
        event.preventDefault()
        event.returnValue = ''
      }
    }
    const onStorage = (event) => {
      if (event.key !== storageKey || !event.newValue) return
      try {
        const incoming = JSON.parse(event.newValue)
        if (incoming.writerId && incoming.writerId !== writerIdRef.current) {
          tabConflictRef.current = true
          setDraftSaveStatus('tabConflict')
          setConflictCode('CHAT_DRAFT_TAB_CONFLICT')
          preserveDraftForExit()
          chatEpisodeDiagnostic('CHAT_DRAFT_TAB_CONFLICT', storyId, requestedEpisodeId, 'LOCAL_DRAFT')
        }
      } catch {}
    }
    document.addEventListener('visibilitychange', flush)
    window.addEventListener('pagehide', flush)
    window.addEventListener('beforeunload', beforeLeave)
    window.addEventListener('storage', onStorage)
    const onNavigation = () => draftActionsRef.current.flushLocalDraft()
    window.addEventListener('popstate', onNavigation)
    return () => {
      window.clearInterval(localTimer)
      window.clearInterval(serverTimer)
      document.removeEventListener('visibilitychange', flush)
      window.removeEventListener('pagehide', flush)
      window.removeEventListener('beforeunload', beforeLeave)
      window.removeEventListener('storage', onStorage)
      window.removeEventListener('popstate', onNavigation)
    }
  }, [storageKey])

  useEffect(() => {
    const timer = window.setInterval(() => setSavedSeconds((current) => current + 1), 1000)
    return () => window.clearInterval(timer)
  }, [])

  useEffect(() => {
  if (!storyId) return undefined

  const draftKey = `shadow_gallery_chat_editor_draft_${storyId}`
  const draftRaw = sessionStorage.getItem(draftKey)
  if (!draftRaw) return undefined

  let active = true

  async function restoreGalleryDraft() {
    try {
      const stored = JSON.parse(draftRaw)
      const draft = stored?.version === 1
        ? await decryptChatGalleryDraft(draftRaw)
        : stored

      if (!active) return

      const expired =
        !draft.createdAt ||
        Date.now() - Number(draft.createdAt) > 30 * 60 * 1000

      if (expired) {
        sessionStorage.removeItem(draftKey)
        return
      }

      const selectedRaw = sessionStorage.getItem('shadow_gallery_selected_image')
      let selected = null

      if (selectedRaw) {
        const parsedSelected = JSON.parse(selectedRaw)
        if (
          String(parsedSelected.storyId || '') === String(storyId) &&
          parsedSelected.origin === 'chat-editor'
        ) {
          selected = parsedSelected
        }
      }

      setNewCharacterName(draft.name || '')
      setNewCharacterGender(draft.gender || '')

      if (selected?.imageUrl) {
        setNewCharacterImage(selected.imageUrl)
        setNewCharacterAvatarSource('shadow_gallery')
        setImageSourceOpen(false)
        setAddPopupOpen(true)
      } else {
        setNewCharacterImage(draft.image || '')
        setNewCharacterAvatarSource(draft.avatarSource || 'device')
        setAddPopupOpen(false)
        setImageSourceOpen(true)
      }

      sessionStorage.removeItem(draftKey)
      if (selected) sessionStorage.removeItem('shadow_gallery_selected_image')
    } catch {
      if (!active) return
      sessionStorage.removeItem(draftKey)
      sessionStorage.removeItem('shadow_gallery_selected_image')
    }
  }

  void restoreGalleryDraft()
  return () => { active = false }
}, [storyId])

useEffect(() => {
  let active = true
  async function loadCharacters() {
    const token = getAuthToken()

    if (!token) {
      setLoading(false)
      setLoadFailure('CHAT_LOGIN_REQUIRED')
      return
    }

    if (!startNewEpisode) return

    try {
      setLoading(true)

      const response = await fetch(
        `${API_BASE_URL}/api/stories/${storyId}/chat/characters`,
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      )

      const data = await response.json().catch(() => ({}))

      if (!response.ok || data.ok === false) {
        throw new Error(
          data.message || getDisplayText('chatStoryEditor.failedLoadCharacters')
        )
      }

      const libraryCharacters =
  (data.characters || []).map(
    mapCharacter
  )

let nextCharacters =
  libraryCharacters

if (
  startNewEpisode ||
  !requestedEpisodeId
) {
  try {
    const savedCast =
      sessionStorage.getItem(
        castStorageKey
      )

    const parsedCast = savedCast
      ? JSON.parse(savedCast)
      : null

    const candidateIds =
      Array.isArray(parsedCast)
        ? parsedCast
        : Array.isArray(
              parsedCast?.characterIds
            )
          ? parsedCast.characterIds
          : []

    const selectedIdSet =
      new Set(
        candidateIds.map(
          (id) => String(id)
        )
      )

    if (selectedIdSet.size) {
      nextCharacters =
        libraryCharacters.filter(
          (character) =>
            selectedIdSet.has(
              String(character.id)
            )
        )
    }
  } catch {
    sessionStorage.removeItem(
      castStorageKey
    )
  }
}

if (active && !restoredDraftCharactersRef.current) setCharacters(nextCharacters)
    } catch (error) {
      if (active) {
        setLoadFailure('CHAT_CHARACTERS_LOAD_FAILED')
        showToast(error.message || getDisplayText('chatStoryEditor.failedLoadCharacters'))
        chatEpisodeDiagnostic('CHAT_CHARACTERS_LOAD_FAILED', storyId, requestedEpisodeId, 'RESTORE_DRAFT')
      }
    } finally {
      if (active) setLoading(false)
    }
  }

  if (storyId) {
    loadCharacters()
  } else {
    setLoading(false)
  }
  return () => { active = false }
}, [
  castStorageKey,
  navigate,
  requestedEpisodeId,
  startNewEpisode,
  storyId,
])

  useEffect(() => {
    let active = true
    async function loadRequestedEpisode() {
      if (!requestedEpisodeId || startNewEpisode) return

      const token = getAuthToken()
      if (!token) { setLoadFailure('CHAT_LOGIN_REQUIRED'); setLoading(false); return }

      try {
        const response = await fetch(
          `${API_BASE_URL}/api/stories/${storyId}/episodes/${requestedEpisodeId}`,
          { headers: { Authorization: `Bearer ${token}` } }
        )
        const data = await response.json().catch(() => ({}))

        if (!response.ok || data.ok === false) {
          throw new Error(data.message || getDisplayText('chatStoryEditor.failedLoadEpisode'))
        }

        if (!active) return
        if (String(data.episode?.id || '') !== requestedEpisodeId || data.episode?.deleted_at) throw new Error('Episode unavailable')
        const localDraft = draftSnapshotRef.current
        if (restoredEditorDraftRef.current && localDraft) {
          const localTime = Date.parse(localDraft.updatedAt || '') || 0
          const serverTime = Date.parse(data.episode?.updated_at || '') || 0
          const serverChanged = localDraft.serverUpdatedAt
            ? localDraft.serverUpdatedAt !== data.episode?.updated_at
            : serverTime > localTime
          if (serverChanged) {
            archiveChatDraft(storyId, JSON.stringify(localDraft))
            chatEpisodeDiagnostic('CHAT_DRAFT_RESTORE_CONFLICT', storyId, requestedEpisodeId, 'RESTORE_DRAFT')
          }
          if (serverChanged && !window.confirm(getDisplayText('chatDraftSave.restoreQuestion'))) {
            restoredEditorDraftRef.current = false
            restoredDraftCharactersRef.current = false
            setDraft('')
            setMessageEditMode(null)
            setAuthorNoteDraft('')
            setTitleDraft('')
            serverSignatureRef.current = ''
          }
        }
        serverVersionRef.current = data.episode?.updated_at || null
        serverEpisodeIdRef.current = requestedEpisodeId
        const parsed = JSON.parse(String(data.episode?.content || ''))
        if (parsed?.format !== 'shadow_chat_story_v1') {
          throw new Error(getDisplayText('chatStoryEditor.notChatStoryEpisode'))
        }

        const parsedCharacters =
          Array.isArray(parsed.characters)
            ? parsed.characters
            : []

        const snapshotCharacters =
          parsedCharacters
            .map(mapCharacter)
            .filter(
              (character) =>
                character?.id
            )

        const savedLeadCharacterId =
          parsed.lead_character_id ||
          parsedCharacters.find(
            (character) =>
              character.is_lead === true
          )?.id ||
          parsedCharacters.find(
            (character) =>
              character.chat_side === 'right'
          )?.id ||
          ''

        const restoredMessages =
          (parsed.messages || []).map(
            (message) => ({
              id:
                message.id || makeId(),
              type:
                ['audio', 'voice'].includes(message.type)
                  ? 'audio'
                  : message.type === 'chat'
                  ? 'chat'
                  : message.type ===
                      'author_note'
                    ? 'author_note'
                    : message.type === 'image'
                      ? 'image'
                      : message.type === 'sticker'
                        ? 'sticker'
                      : message.type === 'notification'
                        ? 'notification'
                        : 'aside',
              characterId:
                message.character_id ||
                null,
              text:
                message.text || '',
              imageUrl:
                message.image_url ||
                message.imageUrl ||
                '',
              stickerImage: message.type === 'sticker',
              notification: message.type === 'notification' ? {
                dismissMode: message.notification?.dismiss_mode || message.notification?.dismissMode || 'duration',
                durationSeconds: Number(message.notification?.duration_seconds || message.notification?.durationSeconds || 4),
                swipeToDismiss: message.notification?.swipe_to_dismiss !== false && message.notification?.swipeToDismiss !== false,
              } : undefined,
              audioUrl: message.audio_url || message.audioUrl || '',
              audioDuration: Number(message.audio_duration || message.audioDuration || 0),
              createdAt:
                message.created_at ||
                new Date().toISOString(),
            })
          )

        if (!restoredEditorDraftRef.current) {
          setNotificationMaxVisible(Math.min(3, Math.max(1, Number(parsed.notification_settings?.max_visible || 2))))
        }
        setEpisodeId(
          data.episode.id
        )

        if (
          !restoredDraftCharactersRef.current
        ) {
          setCharacters(
            snapshotCharacters
          )
        }

        if (
          !restoredEditorDraftRef.current
        ) {
          setEpisodeTitle(
            data.episode.title ||
              parsed.episode_title ||
              getDisplayText('chatStoryEditor.episode')
          )

          setEpisodeLeadCharacterId(
            savedLeadCharacterId
          )

          messagesRef.current =
            restoredMessages

          setMessages(
            restoredMessages
          )
        }
        const handoff = handoffRef.current
        if (handoff?.episodeId !== requestedEpisodeId) {
          setEpisodeAdult(Boolean(data.episode.is_adult))
          setEpisodeFree(Boolean(data.episode.is_free_published))
        }
        if (handoff?.episodeId === requestedEpisodeId) {
          setEpisodeAdult(Boolean(handoff.episodeAdult))
          setEpisodeFree(Boolean(handoff.episodeFree))
          setPublishedIsFirstEpisode(Boolean(handoff.isFirst))
          setPublishedEpisodeNumber(Number(handoff.number) || null)
          setPublishSettingsOpen(true)
          handoffRef.current = null
          // Clear one-time handoff on this history entry, without remounting.
          navigate(window.location.pathname + window.location.search, { replace: true, state: null })
        }
      } catch (error) {
        if (active) {
          setLoadFailure('CHAT_EP_LOAD_FAILED')
          chatEpisodeDiagnostic('CHAT_EP_LOAD_FAILED', storyId, requestedEpisodeId, 'RESTORE_DRAFT')
          showToast(error.message || getDisplayText('chatStoryEditor.failedLoadEpisode'))
        }
      } finally {
        if (active) setLoading(false)
      }
    }

    loadRequestedEpisode()
    return () => { active = false }
  }, [requestedEpisodeId, startNewEpisode, storyId])

  useEffect(() => {
  if (!shouldScrollToEndRef.current) {
    return
  }

  shouldScrollToEndRef.current = false

  messagesEndRef.current?.scrollIntoView({
    behavior: 'smooth',
  })
}, [messages])
  const toggleCharacter = (characterId) => {
  setSelectedCharacterId((current) =>
    current === characterId ? null : characterId
  )
}
  
  
const insertMessageSymbol = (symbol) => {
  setDraft((current) =>
    `${current}${current && !/\s$/.test(current) ? ' ' : ''}${symbol}`
  )
  setSymbolPanelOpen(false)
  setComposerFocused(true)
  window.setTimeout(() => composerRef.current?.focus(), 50)
}

const openStickerPicker = () => {
  if (messageEditMode?.type === 'modify') {
    showToast(getDisplayText('chatStoryEditor.finishCurrentEdit'))
    return
  }
  const viewport = window.visualViewport
  const detected = viewport ? Math.max(0, window.innerHeight - viewport.height - viewport.offsetTop) : 0
  const fallback = Math.round(window.innerHeight * 0.39)
  setStickerHeight(Math.max(260, Math.min(380, Math.round(detected || fallback))))
  composerRef.current?.blur()
  setComposerFocused(false)
  setSymbolPanelOpen(false)
  setStickerOpen(true)
}

const chooseStickerMessage = (item) => {
  if (!item?.imageUrl || !/^https:\/\//i.test(item.imageUrl)) return
  if (messageEditMode?.type === 'modify') return
  const nextMessage = {
    id: makeId(),
    type: 'sticker',
    characterId: selectedCharacter?.id || null,
    text: '',
    imageUrl: item.imageUrl,
    stickerImage: true,
    createdAt: new Date().toISOString(),
  }
  const inserting = ['insert_above', 'insert_below'].includes(messageEditMode?.type)
  shouldScrollToEndRef.current = !inserting
  commitMessages(current => {
    const note = current.find(message => message.type === 'author_note')
    const story = current.filter(message => message.type !== 'author_note')
    if (inserting) {
      const index = story.findIndex(message => message.id === messageEditMode.targetId)
      const at = index < 0 ? story.length : messageEditMode.type === 'insert_above' ? index : index + 1
      story.splice(at, 0, nextMessage)
    } else {
      story.push(nextMessage)
    }
    return note ? [...story, note] : story
  })
  setMessageEditMode(null)
  setActiveMessageId('')
  if (draftSnapshotRef.current) {
    draftSnapshotRef.current = {
      ...draftSnapshotRef.current,
      messages: messagesRef.current,
      updatedAt: new Date().toISOString(),
    }
    flushLocalDraft()
  }
}

const openMessageToolbar = (messageId) => {
  if (messageEditMode) {
    showToast(
      getDisplayText('chatStoryEditor.finishCurrentEdit')
    )
    return
  }

  setSymbolPanelOpen(false)

  setActiveMessageId((current) =>
    current === messageId
      ? ''
      : messageId
  )
}

useEffect(() => {
  if (!activeMessageId) {
    return undefined
  }

  const closeMessageToolbar = () => {
    setActiveMessageId('')
  }

  const handleOutsidePointerDown = (event) => {
    const target = event.target

    if (!(target instanceof Element)) {
      return
    }

    if (
      target.closest(
        '[data-message-toolbar="true"]'
      )
    ) {
      return
    }

    const messageElement =
      target.closest('[data-message-id]')

    if (
      messageElement?.dataset.messageId ===
      activeMessageId
    ) {
      return
    }

    closeMessageToolbar()
  }

  const handleEscapeKey = (event) => {
    if (event.key === 'Escape') {
      closeMessageToolbar()
    }
  }

  document.addEventListener(
    'pointerdown',
    handleOutsidePointerDown
  )

  window.addEventListener(
    'keydown',
    handleEscapeKey
  )

  return () => {
    document.removeEventListener(
      'pointerdown',
      handleOutsidePointerDown
    )

    window.removeEventListener(
      'keydown',
      handleEscapeKey
    )
  }
}, [activeMessageId])

const cancelMessageEditMode = () => {
  setMessageEditMode(null)
  setActiveMessageId('')
  setDraft('')
  setSymbolPanelOpen(false)
  setComposerFocused(false)
}

const beginInsertMessage = (position) => {
  if (!activeMessage) return

  setMessageEditMode({
    type:
      position === 'above'
        ? 'insert_above'
        : 'insert_below',
    targetId: activeMessage.id,
  })

  setSelectedCharacterId(
    activeMessage.type === 'chat' ||
    ['image', 'audio', 'voice'].includes(activeMessage.type)
      ? activeMessage.characterId
      : null
  )

  setActiveMessageId('')
  setDraft('')
  setSymbolPanelOpen(false)
  setComposerFocused(true)

  window.setTimeout(() => {
    composerRef.current?.focus()
  }, 50)
}

const beginModifyMessage = () => {
  if (!activeMessage) return

  setMessageEditMode({
    type: 'modify',
    targetId: activeMessage.id,
  })

  setSelectedCharacterId(
    activeMessage.type === 'chat'
      ? activeMessage.characterId
      : null
  )

  setDraft(activeMessage.text || '')
  setActiveMessageId('')
  setSymbolPanelOpen(false)
  setComposerFocused(true)

  window.setTimeout(() => {
    composerRef.current?.focus()
  }, 50)
}

const makeActiveMessageLead = () => {
  if (
    activeMessage?.type !== 'chat' ||
    !activeMessage.characterId
  ) {
    return
  }

  setEpisodeLeadCharacterId(
    activeMessage.characterId
  )

  setActiveMessageId('')

  showToast(
    `${
      activeMessageCharacter?.nickname ||
      'Character'
    } is now Lead Chat.`
  )
}

const moveActiveMessage = (direction) => {
  if (!activeMessage) return

  commitMessages((current) => {
    const authorNote = current.find(
      (message) =>
        message.type === 'author_note'
    )

    const nextStoryMessages =
      current.filter(
        (message) =>
          message.type !== 'author_note'
      )

    const currentIndex =
      nextStoryMessages.findIndex(
        (message) =>
          message.id ===
          activeMessage.id
      )

    const targetIndex =
      direction === 'up'
        ? currentIndex - 1
        : currentIndex + 1

    if (
      currentIndex < 0 ||
      targetIndex < 0 ||
      targetIndex >=
        nextStoryMessages.length
    ) {
      return current
    }

    const nextMessages = [
      ...nextStoryMessages,
    ]

    ;[
      nextMessages[currentIndex],
      nextMessages[targetIndex],
    ] = [
      nextMessages[targetIndex],
      nextMessages[currentIndex],
    ]

    return authorNote
      ? [...nextMessages, authorNote]
      : nextMessages
  })
}

const openNotificationSettings = (target = null) => {
  setActiveMessageId('')
  setSymbolPanelOpen(false)
  setNotificationSettingsTarget(target || { mode: 'new', insertion: messageEditMode })
}

const saveNotificationSettings = (value, maximum) => {
  const next = normalizeChatNotification(value)
  if (!next.characterId || !next.text.trim()) return
  const item = {
    type: 'notification', characterId: next.characterId, text: next.text,
    imageUrl: next.imageUrl,
    notification: { dismissMode: next.dismissMode, durationSeconds: next.durationSeconds, swipeToDismiss: next.swipeToDismiss },
  }
  setNotificationMaxVisible(maximum)
  if (notificationSettingsTarget?.mode === 'edit') {
    commitMessages((current) => current.map((message) => message.id === notificationSettingsTarget.targetId ? { ...message, ...item } : message))
  } else {
    const insertion = notificationSettingsTarget?.insertion
    commitMessages((current) => {
      const note = current.find((message) => message.type === 'author_note')
      const story = current.filter((message) => message.type !== 'author_note')
      const index = ['insert_above', 'insert_below'].includes(insertion?.type)
        ? story.findIndex((message) => message.id === insertion.targetId) : -1
      const position = index < 0 ? story.length : index + Number(insertion.type === 'insert_below')
      story.splice(position, 0, { ...item, id: makeId(), createdAt: new Date().toISOString() })
      return note ? [...story, note] : story
    })
  }
  setMessageEditMode(null)
  notificationCharacterReturnRef.current = null
  sessionStorage.removeItem(notificationCharacterReturnKey)
  setNotificationSettingsTarget(null)
  setActiveMessageId('')
}

const resumeNotificationAfterCharacter = (characterId = '') => {
  let pending = notificationCharacterReturnRef.current

  if (!pending) {
    try {
      pending = JSON.parse(
        sessionStorage.getItem(notificationCharacterReturnKey) || 'null'
      )
    } catch {
      return
    }
  }

  if (!pending?.target || pending.storyId !== String(storyId)) return

  notificationCharacterReturnRef.current = null
  sessionStorage.removeItem(notificationCharacterReturnKey)

  setNotificationMaxVisible(pending.maximum)
  setNotificationSettingsTarget({
    ...pending.target,
    draft: {
      ...pending.draft,
      characterId: characterId || pending.draft.characterId,
    },
  })
  setNotificationCharacterRevision((current) => current + 1)
}

const openNotificationCharacterAdd = (draft, maximum) => {
  const pending = {
    storyId: String(storyId),
    target: notificationSettingsTarget,
    draft,
    maximum,
    characterIds: characters.map((character) => String(character.id)),
  }

  notificationCharacterReturnRef.current = pending
  sessionStorage.setItem(
    notificationCharacterReturnKey,
    JSON.stringify(pending)
  )

  openAddCharacterPopup()
}

useEffect(() => {
  let pending = notificationCharacterReturnRef.current

  if (!pending) {
    try {
      pending = JSON.parse(
        sessionStorage.getItem(notificationCharacterReturnKey) || 'null'
      )
    } catch {
      return
    }
  }

  if (!pending?.target || pending.storyId !== String(storyId)) return

  const existingIds = new Set(pending.characterIds || [])
  const added = characters.find(
    (character) => !existingIds.has(String(character.id))
  )

  if (added) {
    resumeNotificationAfterCharacter(String(added.id))
  }
}, [characters, storyId])

useEffect(() => {
  let pending
  try {
    pending = JSON.parse(sessionStorage.getItem(notificationCharacterReturnKey) || 'null')
  } catch {
    sessionStorage.removeItem(notificationCharacterReturnKey)
    return
  }
  if (!pending?.target || pending.storyId !== String(storyId)) return
  notificationCharacterReturnRef.current = pending
  setNotificationMaxVisible(pending.maximum)
  setNotificationSettingsTarget({ ...pending.target, draft: pending.draft })
}, [notificationCharacterReturnKey, storyId])

const sendMessage = () => {
  const text = draft.trim()
  if (!text) return

  if (
    messageEditMode?.type === 'modify'
  ) {
    commitMessages((current) =>
      current.map((message) =>
        message.id ===
        messageEditMode.targetId
          ? {
              ...message,
              text,
            }
          : message
      )
    )

    setDraft('')
    setMessageEditMode(null)
    setActiveMessageId('')
    setSymbolPanelOpen(false)

    showToast(getDisplayText('chatStoryEditor.messageUpdated'))
    return
  }

  const nextMessage = {
    id: makeId(),
    type: selectedCharacter
      ? 'chat'
      : 'aside',
    characterId:
      selectedCharacter?.id || null,
    text,
    createdAt:
      new Date().toISOString(),
  }

  const inserting =
    messageEditMode?.type ===
      'insert_above' ||
    messageEditMode?.type ===
      'insert_below'

  if (!inserting) {
    shouldScrollToEndRef.current = true
  }

  commitMessages((current) => {
    const authorNote = current.find(
      (message) =>
        message.type === 'author_note'
    )

    const nextStoryMessages =
      current.filter(
        (message) =>
          message.type !== 'author_note'
      )

    if (inserting) {
      const targetIndex =
        nextStoryMessages.findIndex(
          (message) =>
            message.id ===
            messageEditMode.targetId
        )

      const insertIndex =
        targetIndex < 0
          ? nextStoryMessages.length
          : messageEditMode.type ===
              'insert_above'
            ? targetIndex
            : targetIndex + 1

      nextStoryMessages.splice(
        insertIndex,
        0,
        nextMessage
      )
    } else {
      nextStoryMessages.push(nextMessage)
    }

    return authorNote
      ? [...nextStoryMessages, authorNote]
      : nextStoryMessages
  })

  setDraft('')
  setMessageEditMode(null)
  setActiveMessageId('')
  setSymbolPanelOpen(false)
}

const deleteMessage = (messageId) => {
  commitMessages((current) =>
    current.filter(
      (message) =>
        message.id !== messageId
    )
  )

  if (activeMessageId === messageId) {
    setActiveMessageId('')
  }

  if (
    messageEditMode?.targetId ===
    messageId
  ) {
    setMessageEditMode(null)
    setDraft('')
  }
}

  const handleComposerKeyDown = (event) => {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault()
      sendMessage()
    }
  }

  const openAddCharacterPopup = () => {
  characterAvatarUploadRef.current = null
  characterSaveAttemptRef.current = null
  setNewCharacterName('')
  setNewCharacterImage('')
  setNewCharacterAvatarSource('device')
  setNewCharacterGender('')
  sessionStorage.removeItem('shadow_gallery_selected_image')
  setAddPopupOpen(false)
  setImageSourceOpen(true)
}

const closeAddCharacterPopup = () => {
  if (addCharacterSaving) return
  setAddPopupOpen(false)
  resumeNotificationAfterCharacter()
}

const chooseNewCharacterDeviceImage = () => {
  setImageSourceOpen(false)
  characterImageInputRef.current?.click()
}

const openNewCharacterShadowGallery = async () => {
  if (!storyId) return

  const origin = 'chat-editor'
  const returnUrl = new URL(window.location.href)
  const returnPath = returnUrl.pathname + returnUrl.search + returnUrl.hash

  try {
    const securedCharacterDraft = await encryptChatGalleryDraft({
      origin,
      returnPath,
      name: newCharacterName,
      image: newCharacterImage,
      avatarSource: newCharacterAvatarSource,
      gender: newCharacterGender,
      createdAt: Date.now(),
    })

    if (!flushLocalDraft()) throw new Error(getDisplayText('chatStoryEditor.failedSaveEpisode'))
    sessionStorage.removeItem(gallerySnapshotKey)
    sessionStorage.removeItem('shadow_gallery_selected_image')
    sessionStorage.setItem(`shadow_gallery_chat_editor_draft_${storyId}`, securedCharacterDraft)
  } catch (error) {
    showToast(error?.message || getDisplayText('chatStoryEditor.failedSaveEpisode'))
    return
  }

  setImageSourceOpen(false)
  navigate(
    `/author/story/${storyId}/chat/shadow-gallery` +
      `?origin=${encodeURIComponent(origin)}` +
      `&return=${encodeURIComponent(returnPath)}`
  )
}


const handleNewCharacterImageChange = (event) => {
  const file = event.target.files?.[0]
  event.target.value = ''

  if (!file) {
  setImageSourceOpen(true)
  return
}

  if (!file.type.startsWith('image/')) {
    showToast(getDisplayText('chatStoryEditor.chooseImageFile'))
    return
  }

  if (file.size > 2 * 1024 * 1024) {
  showToast(getDisplayText('chatStoryEditor.profileImageTooLarge'))
  return
}

  const reader = new FileReader()

  reader.onload = () => {
  characterAvatarUploadRef.current = null
  setNewCharacterImage(String(reader.result || ''))
  setNewCharacterAvatarSource('device')
  setImageSourceOpen(false)
  setAddPopupOpen(true)
}

  reader.readAsDataURL(file)
}

const pickRandomCharacterAvatar = async (gender) => {
  const token = getAuthToken()

  if (!token) {
    navigate('/login')
    return
  }

  try {
    setRandomAvatarLoading(true)

    const response = await fetch(
      `${API_BASE_URL}/api/stories/chat/avatar-gallery?limit=200`,
      {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      }
    )

    const data = await response.json().catch(() => ({}))

    if (!response.ok || data.ok === false) {
      throw new Error(data.message || getDisplayText('chatStoryEditor.failedLoadCharacterImages'))
    }

    const candidates = (data.images || []).filter((item) => {
      const text = [
        item.category,
        item.title,
        item.alt_text,
        item.gender,
        item.folder,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase()

      const isFemale =
        text.includes('female') ||
        text.includes('girl') ||
        text.includes('woman')

      const isMale =
        !isFemale &&
        (text.includes('male') ||
          text.includes('boy') ||
          text.includes('man'))

      return gender === 'female' ? isFemale : isMale
    })

    if (!candidates.length) {
      throw new Error(
        gender === 'female'
          ? getDisplayText('chatStoryEditor.noFemaleImages')
          : getDisplayText('chatStoryEditor.noMaleImages')
      )
    }

    const randomItem =
      candidates[Math.floor(Math.random() * candidates.length)]

    characterAvatarUploadRef.current = null
    setNewCharacterImage(randomItem.image_url || '')
    setNewCharacterAvatarSource('shadow_gallery')
    setNewCharacterGender(gender)
  } catch (error) {
    showToast(
      error.message === 'Failed to fetch'
        ? getDisplayText('chatStoryEditor.cannotConnectBackend')
        : error.message || getDisplayText('chatStoryEditor.failedChooseRandom')
    )
  } finally {
    setRandomAvatarLoading(false)
  }
}

const handleAddConfirm = async () => {
  const cleanName = newCharacterName.trim()

  if (!cleanName) {
    showToast(getDisplayText('chatStoryEditor.enterCharacterRequired'))
    return
  }

  const token = getAuthToken()
  if (!token) {
    navigate('/login')
    return
  }

  if (addCharacterSavingRef.current) return
  addCharacterSavingRef.current = true

  if (newCharacterAvatarSource === 'device' && /^data:image\//i.test(newCharacterImage)) {
    setAddCharacterSaving(true)
    try {
      const queue = characterImageQueueRef.current
      if (!queue) throw new Error('Local character upload queue is not ready')
      const source = dataUrlToFile(newCharacterImage, `chat-character-${storyId}-${Date.now()}.jpg`)
      const optimized = await optimizeImageForUpload(source, {
        preset: 'avatar',
        maxSourceBytes: 2 * 1024 * 1024,
      })
      if (!optimized.file?.size || optimized.file.size > 2 * 1024 * 1024) {
        throw new Error(getDisplayText('chatStoryEditor.profileImageTooLarge'))
      }
      if (getAuthToken() !== token) throw new Error(getDisplayText('chatStoryEditor.sessionChanged'))
      await queue.enqueue({
        file: optimized.file,
        category: 'chat_story_character',
        kind: 'image',
        context: {
          storyId: String(storyId),
          characterId: globalThis.crypto?.randomUUID?.() || makeId(),
          name: cleanName,
          gender: newCharacterGender,
        },
      })
      setAddPopupOpen(false)
      setNewCharacterName('')
      setNewCharacterImage('')
      setNewCharacterAvatarSource('device')
      setNewCharacterGender('')
      characterAvatarUploadRef.current = null
      characterSaveAttemptRef.current = null
      showToast('បានរក្សាទុករូបតួអង្គក្នុងឧបករណ៍។ កំពុង Upload ដោយស្វ័យប្រវត្តិ។')
    } catch (error) {
      showToast(error?.message || getDisplayText('chatStoryEditor.failedUploadCharacterImage'))
    } finally {
      addCharacterSavingRef.current = false
      setAddCharacterSaving(false)
    }
    return
  }

  const previousAttempt = characterSaveAttemptRef.current
  const sameAttempt =
    previousAttempt?.token === token &&
    previousAttempt?.storyId === String(storyId) &&
    previousAttempt?.name === cleanName &&
    previousAttempt?.image === newCharacterImage &&
    previousAttempt?.avatarSource === newCharacterAvatarSource &&
    previousAttempt?.gender === newCharacterGender

  const newCharacterId = sameAttempt
    ? previousAttempt.id
    : (globalThis.crypto?.randomUUID?.() ||
        'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (part) => {
          const random = Math.floor(Math.random() * 16)
          return (part === 'x' ? random : (random & 3) | 8).toString(16)
        }))

  characterSaveAttemptRef.current = {
    id: newCharacterId,
    token,
    storyId: String(storyId),
    name: cleanName,
    image: newCharacterImage,
    avatarSource: newCharacterAvatarSource,
    gender: newCharacterGender,
  }

  const newCharacter = {
    id: newCharacterId,
    nickname: cleanName,
    image: newCharacterImage,
    group: 'background',
    avatarSource: newCharacterAvatarSource,
    isLead: false,
    chatSide: 'left',
    gender: newCharacterGender,
    birthday: '',
    heightCm: '',
    occupation: '',
    personality: '',
    relationship: '',
    bio: '',
  }

  try {
    setAddCharacterSaving(true)

    const previousUpload = characterAvatarUploadRef.current
    const avatarUrl = previousUpload?.token === token &&
      previousUpload?.storyId === String(storyId) &&
      previousUpload?.source === newCharacter.image
        ? previousUpload.url
        : await uploadCharacterImage(token, newCharacter.image, storyId, 0)

    if (getAuthToken() !== token) {
      throw new Error(getDisplayText('chatStoryEditor.sessionChanged'))
    }

    if (String(newCharacter.image || '').startsWith('data:image/')) {
      characterAvatarUploadRef.current = {
        token,
        storyId: String(storyId),
        source: newCharacter.image,
        url: avatarUrl,
      }
    } else {
      characterAvatarUploadRef.current = null
    }

    const response = await fetch(
      `${API_BASE_URL}/api/stories/${storyId}/chat/characters`,
      {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          characters: [
            {
              id: newCharacter.id,
              role_group: newCharacter.group,
              nickname: newCharacter.nickname || null,
              avatar_url: avatarUrl,
              avatar_source: newCharacter.avatarSource || 'device',
              is_lead: false,
              chat_side: 'left',
              gender:
                newCharacter.gender === 'female'
                  ? 'Female'
                  : newCharacter.gender === 'male'
                    ? 'Male'
                    : newCharacter.gender || null,
              birthday: null,
              height_cm: null,
              occupation: null,
              personality: null,
              relationship: null,
              bio: null,
            },
          ],
        }),
      }
    )

    const data = await response.json().catch(() => ({}))

    if (getAuthToken() !== token) {
      throw new Error(getDisplayText('chatStoryEditor.sessionChanged'))
    }

    if (!response.ok || data.ok === false) {
      throw new Error(
        data.message || getDisplayText('chatStoryEditor.failedAddCharacter')
      )
    }

    const savedCharacterRows = (data.characters || [])
      .filter((character) =>
        character.role_group === 'background' &&
        String(character.nickname || '') === cleanName &&
        String(character.avatar_url || '') === String(avatarUrl || '')
      )
      .sort(
        (first, second) =>
          new Date(second.created_at || 0).getTime() -
          new Date(first.created_at || 0).getTime()
      )

    const savedCharacterRow =
      (data.characters || []).find(
        (character) => String(character.id) === String(newCharacter.id)
      ) || savedCharacterRows[0] || null

    const savedCharacter = savedCharacterRow
      ? mapCharacter(savedCharacterRow)
      : null

    if (!savedCharacter) {
      throw new Error(getDisplayText('chatStoryEditor.characterSavedMissing'))
    }

    setCharacters((current) => {
      const alreadyExists = current.some(
        (character) => String(character.id) === String(savedCharacter.id)
      )

      if (alreadyExists) {
        return current.map((character) =>
          String(character.id) === String(savedCharacter.id)
            ? savedCharacter
            : character
        )
      }

      return [...current, savedCharacter]
    })

    if (startNewEpisode || !requestedEpisodeId) {
      const nextCharacterIds = [
        ...new Set([
          ...characters.map((character) => String(character.id)),
          String(savedCharacter.id),
        ]),
      ]

      sessionStorage.setItem(
        castStorageKey,
        JSON.stringify({
          characterIds: nextCharacterIds,
          updatedAt: new Date().toISOString(),
        })
      )
    }

    characterAvatarUploadRef.current = null
    characterSaveAttemptRef.current = null
    setAddPopupOpen(false)
    const addedFromNotification = Boolean(notificationCharacterReturnRef.current)
    if (!addedFromNotification) {
      setSelectedCharacterId(savedCharacter.id)
      setComposerMode('message')
    }
    setNewCharacterName('')
    setNewCharacterImage('')
    setNewCharacterAvatarSource('device')
    setNewCharacterGender('')
    showToast(getDisplayText('chatStoryEditor.characterAdded'))

    if (!addedFromNotification) {
      window.setTimeout(() => {
        composerRef.current?.focus()
      }, 50)
    }
  } catch (error) {
    showToast(
      error.message === 'Failed to fetch'
        ? getDisplayText('chatStoryEditor.cannotConnectBackend')
        : error.message || getDisplayText('chatStoryEditor.failedAddCharacter')
    )
  } finally {
    addCharacterSavingRef.current = false
    setAddCharacterSaving(false)
  }
}


  const handleAuthorNote = () => {
    const existingNote = messages.find(
      (message) => message.type === 'author_note'
    )

    setMorePopupOpen(false)
    setAuthorNoteDraft(existingNote?.text || '')
    setAuthorNoteOpen(true)
  }

  const closeAuthorNote = () => {
    setAuthorNoteOpen(false)
    setMorePopupOpen(true)
  }

  const saveAuthorNote = () => {
    const text = authorNoteDraft.trim()
    if (!text) return

    const existingNote = messages.find(
      (message) => message.type === 'author_note'
    )

    const nextNote = {
      id: existingNote?.id || makeId(),
      type: 'author_note',
      characterId: null,
      text,
      createdAt: existingNote?.createdAt || new Date().toISOString(),
    }

    commitMessages((current) => [
      ...current.filter((message) => message.type !== 'author_note'),
      nextNote,
    ])

    setAuthorNoteOpen(false)
    setMorePopupOpen(true)
    showToast(existingNote ? getDisplayText('chatStoryEditor.authorNoteUpdated') : getDisplayText('chatStoryEditor.authorNoteSaved'))
  }

  const clearSelectedAudio = () => {
    if (audioUploadBusyRef.current) return
    if (audioPreviewUrl) URL.revokeObjectURL(audioPreviewUrl)
    setAudioFile(null)
    setAudioPreviewUrl('')
    setAudioDuration(0)
  }

  const openAudioSheet = () => {
    setMorePopupOpen(false)
    setAudioSheetOpen(true)
  }

  const closeAudioSheet = () => {
    if (audioUploadBusyRef.current) return
    setAudioSheetOpen(false)
    setMorePopupOpen(true)
  }

  const sendAudioMessage = async () => {
    if (audioUploadBusyRef.current || !audioFile) return
    if (!selectedCharacter?.id) {
      showToast(getDisplayText('chatStoryEditor.voiceCharacterRequired'))
      return
    }
    const token = getAuthToken()
    if (!token) { navigate('/login'); return }
    const file = audioFile
    const characterId = selectedCharacter.id
    const insertMode = messageEditMode
    const controller = new AbortController()
    const timeout = window.setTimeout(() => controller.abort(), 240000)
    audioUploadControllerRef.current = controller
    audioUploadBusyRef.current = true
    setAudioUploading(true)
    setAudioUploadProgress(0)
    try {
      let uploaded = audioUploadCacheRef.current.get(file)
      if (!uploaded) {
        uploaded = await uploadChatStoryVoice(file, token, storyId, audioDuration, controller.signal, setAudioUploadProgress)
        audioUploadCacheRef.current.set(file, uploaded)
      }
      if (controller.signal.aborted) return
      if (getAuthToken() !== token) throw new Error(getDisplayText('chatStoryEditor.voiceUploadFailed'))
      const nextMessage = { id: makeId(), type: 'audio', characterId, text: '', ...uploaded, createdAt: new Date().toISOString() }
      const inserting = ['insert_above', 'insert_below'].includes(insertMode?.type)
      if (!inserting) shouldScrollToEndRef.current = true
      commitMessages((current) => {
        const note = current.find((item) => item.type === 'author_note')
        const storyMessages = current.filter((item) => item.type !== 'author_note')
        const target = inserting ? storyMessages.findIndex((item) => item.id === insertMode.targetId) : -1
        const index = target < 0 ? storyMessages.length : target + (insertMode.type === 'insert_below' ? 1 : 0)
        storyMessages.splice(index, 0, nextMessage)
        return note ? [...storyMessages, note] : storyMessages
      })
      setMessageEditMode(null)
      setActiveMessageId('')
      setAudioSheetOpen(false)
      setMorePopupOpen(false)
      URL.revokeObjectURL(audioPreviewUrl)
      setAudioFile(null)
      setAudioPreviewUrl('')
      setAudioDuration(0)
    } catch (error) {
      if (!controller.signal.aborted) showToast(error.message || getDisplayText('chatStoryEditor.voiceUploadFailed'))
      else if (audioUploadControllerRef.current === controller) showToast(getDisplayText('chatStoryEditor.voiceUploadFailed'))
    } finally {
      window.clearTimeout(timeout)
      if (audioUploadControllerRef.current === controller) {
        audioUploadControllerRef.current = null
        audioUploadBusyRef.current = false
        setAudioUploading(false)
      }
    }
  }

  const selectAudioFile = (file) => {
    if (audioUploadBusyRef.current) return
    if (!file) return

    const allowedAudio =
      file.type.startsWith('audio/') ||
      /\.(mp3|m4a|aac|wav|webm)$/i.test(file.name)

    if (!allowedAudio) {
      showToast(getDisplayText('chatStoryEditor.chooseAudioTypes'))
      return
    }

    if (file.size > MAX_AUDIO_SIZE_BYTES) {
      showToast(getDisplayText('chatStoryEditor.audioTooLarge'))
      return
    }

    const objectUrl = URL.createObjectURL(file)
    const audio = document.createElement('audio')
    let finished = false
    let timeoutId = 0

    const cleanup = () => {
      window.clearTimeout(timeoutId)
      audio.removeEventListener('loadedmetadata', readDuration)
      audio.removeEventListener('durationchange', readDuration)
      audio.removeEventListener('canplay', readDuration)
      audio.removeEventListener('error', handleReadError)
      audio.removeAttribute('src')
      audio.load()
    }

    const fail = (message) => {
      if (finished) return
      finished = true
      cleanup()
      URL.revokeObjectURL(objectUrl)
      showToast(message)
    }

    const acceptFile = (durationValue) => {
      if (finished) return
      finished = true
      cleanup()

      if (
        durationValue < MIN_AUDIO_DURATION_SECONDS ||
        durationValue > MAX_AUDIO_DURATION_SECONDS
      ) {
        URL.revokeObjectURL(objectUrl)
        showToast(getDisplayText('chatStoryEditor.audioDuration'))
        return
      }

      if (audioPreviewUrl) URL.revokeObjectURL(audioPreviewUrl)
      setAudioFile(file)
      setAudioPreviewUrl(objectUrl)
      setAudioDuration(durationValue)
    }

    function readDuration() {
      const durationValue = Number(audio.duration)

      if (Number.isFinite(durationValue) && durationValue > 0) {
        acceptFile(durationValue)
        return
      }

      if (durationValue === Infinity && audio.seekable?.length) {
        const seekEnd = audio.seekable.end(audio.seekable.length - 1)
        if (Number.isFinite(seekEnd) && seekEnd > 0) {
          acceptFile(seekEnd)
        }
      }
    }

    function handleReadError() {
      fail(getDisplayText('chatStoryEditor.audioUnreadable'))
    }

    audio.preload = 'metadata'
    audio.addEventListener('loadedmetadata', readDuration)
    audio.addEventListener('durationchange', readDuration)
    audio.addEventListener('canplay', readDuration)
    audio.addEventListener('error', handleReadError)
    setSafeChatStoryAudio(audio, objectUrl)
    audio.load()

    timeoutId = window.setTimeout(() => {
      fail(getDisplayText('chatStoryEditor.audioInfoUnreadable'))
    }, 10000)
  }

  const handleAudioChange = (event) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    selectAudioFile(file)
  }

  const handleImageChange = async (event, asSticker = false) => {
  const file =
    event.target.files?.[0]

  event.target.value = ''

  if (!file) return

  if (!file.type.startsWith('image/')) {
    showToast(
      getDisplayText('chatStoryEditor.chooseImageFile')
    )
    return
  }

  if (file.size > 8 * 1024 * 1024) {
    showToast(
      getDisplayText('chatStoryEditor.imageTooLarge')
    )
    return
  }

  const token = getAuthToken()

  if (!token) {
    navigate('/login')
    return
  }

  try {
    setImageUploading(true)

    const queue = chatImageQueueRef.current
    if (!queue) throw new Error('Local image queue is not ready. Reopen this editor and try again.')
    const messageId = makeId()
    const task = await queue.enqueue(file, messageId)
    const imageUrl = await queue.preview(task.id)

    const nextMessage = {
      id: messageId,
      type: 'image',
      stickerImage: Boolean(asSticker),
      characterId:
        selectedCharacter?.id || null,
      text: '',
      imageUrl,
      uploadTaskId: task.id,
      uploadState: 'queued',
      uploadProgress: 0,
      createdAt:
        new Date().toISOString(),
    }

    const inserting =
      messageEditMode?.type ===
        'insert_above' ||
      messageEditMode?.type ===
        'insert_below'

    if (!inserting) {
      shouldScrollToEndRef.current = true
    }

    commitMessages((current) => {
      const authorNote = current.find(
        (message) =>
          message.type ===
          'author_note'
      )

      const nextStoryMessages =
        current.filter(
          (message) =>
            message.type !==
            'author_note'
        )

      if (inserting) {
        const targetIndex =
          nextStoryMessages.findIndex(
            (message) =>
              message.id ===
              messageEditMode.targetId
          )

        const insertIndex =
          targetIndex < 0
            ? nextStoryMessages.length
            : messageEditMode.type ===
                'insert_above'
              ? targetIndex
              : targetIndex + 1

        nextStoryMessages.splice(
          insertIndex,
          0,
          nextMessage
        )
      } else {
        nextStoryMessages.push(
          nextMessage
        )
      }

      return authorNote
        ? [
            ...nextStoryMessages,
            authorNote,
          ]
        : nextStoryMessages
    })

    setMessageEditMode(null)
    setActiveMessageId('')
    setSymbolPanelOpen(false)

    if (draftSnapshotRef.current) {
      draftSnapshotRef.current = {
        ...draftSnapshotRef.current,
        messages: messagesRef.current,
        updatedAt: new Date().toISOString(),
      }
      if (!flushLocalDraft()) {
        showToast('Image queued, but the local draft could not be saved.')
      }
    }
    void chatImageReconcileRef.current?.()
    showToast(getDisplayText('chatStoryEditor.imageAdded'))
  } catch (error) {
    showToast(
      error.message === 'Failed to fetch'
        ? getDisplayText('chatStoryEditor.cannotConnectBackend')
        : error.message ||
            getDisplayText('chatStoryEditor.failedUploadImage')
    )
  } finally {
    setImageUploading(false)
  }
}

  const toggleStoryUpdateDay = (day) => {
    setStoryUpdateDays((current) =>
      current.includes(day)
        ? current.filter((item) => item !== day)
        : [...current, day]
    )
  }

  const saveStorySettings = async (token) => {
    if (!storyRecord) {
      throw new Error(getDisplayText('episodeEditor.storyLoading'))
    }

    const slides = (storyRecord.slides || []).map((slide, index) => ({
      image_url: slide.image_url,
      sort_order: Number(slide.sort_order ?? index),
      is_active: slide.is_active !== false,
    }))

    const storyPayload = {
      title: storyRecord.title,
      story_type: storyRecord.story_type || 'chat_story',
      story_language: storyLanguage,
      main_genre: mainGenre,
      story_status: storyStatus,
      story_settings: storySettings,
      tags: storyTags,
      update_days: storyUpdateDays,
      description: storyRecord.description || null,
      is_adult: storyAdult,
      cover_url: storyRecord.cover_url || null,
      landscape_thumbnail_url: storyRecord.landscape_thumbnail_url || null,
      slides,
    }

    const response = await fetch(
      `${API_BASE_URL}/api/stories/${storyId}`,
      {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(storyPayload),
      }
    )

    const data = await response.json().catch(() => ({}))

    if (!response.ok || data.ok === false) {
      throw new Error(
        data.error ||
          data.message ||
          getDisplayText('episodeEditor.failedUpdateStoryInfo')
      )
    }

    setStoryRecord(data.story || storyRecord)

    if (storySettings.length > 0) {
      setLegacyStorySettingsBlank(false)
    }
  }

  const handleSavePublishSettings = async () => {
  if (!episodeId || settingsSaving || publishBusyRef.current || manualSaveRef.current || serverBusyRef.current || loadFailure || !hydrationRef.current || publishedDraftRef.current) return
  if (saveConflictRef.current || tabConflictRef.current || serverEpisodeIdRef.current !== requestedEpisodeId || !serverVersionRef.current) {
    showToast(getDisplayText('chatDraftSave.conflict'))
    return
  }
  if (!draftSnapshotRef.current || getServerSignature(draftSnapshotRef.current) !== serverSignatureRef.current) {
    showToast(chatDraftText('Save the latest changes before publishing.', 'សូមរក្សាទុកការកែប្រែថ្មីៗមុន Publish។'))
    setPublishSettingsOpen(false)
    return
  }
  if (imageUploading || chatStoryPendingImageCount(messagesRef.current)) {
    showToast('Chat images are still uploading. Wait for completion or retry failed images.')
    return
  }

  const status =
    releaseOption === 'schedule'
      ? 'scheduled'
      : releaseOption === 'draft'
        ? 'draft'
        : 'published'

  if (
    status !== 'draft' &&
    (storyInfoLoading || !storyRecord)
  ) {
    showToast(getDisplayText('episodeEditor.storyLoading'))
    return
  }

  if (
    status !== 'draft' &&
    legacyStorySettingsBlank &&
    !storySettings.length
  ) {
    showToast(getDisplayText('storySettingSheet.required'))
    return
  }

  if (
    releaseOption === 'schedule' &&
    (!scheduleDate || !scheduleTime)
  ) {
    showToast(getDisplayText('chatStoryEditor.chooseSchedule'))
    return
  }

  const token = getAuthToken()

  if (!token) {
    navigate('/login')
    return
  }

  const scheduledAt =
    releaseOption === 'schedule'
      ? new Date(
          `${scheduleDate}T${scheduleTime}:00`
        ).toISOString()
      : null

  publishBusyRef.current = true
  try {
    setSettingsSaving(true)

    if (
      legacyStorySettingsBlank &&
      storySettings.length > 0
    ) {
      await saveStorySettings(token)
    }

    if (status !== 'draft' && publishedIsFirstEpisode) {
      const accepted = await requireAgreement()
      if (!accepted) return
    }

    const publishEpisodeStatus = async () => {
      const response = await fetch(
        `${API_BASE_URL}/api/stories/${storyId}/chat/episodes/${episodeId}/status`,
        {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            status,
            scheduled_at: scheduledAt,
            is_adult: episodeAdult,
            is_free_published: episodeFree,
          }),
        }
      )

      const data = await response.json().catch(() => ({}))
      return { response, data }
    }

    let { response, data } = await publishEpisodeStatus()

    if (
      status !== 'draft' &&
      response.status === 409 &&
      data.code === 'PUBLISH_AGREEMENT_REQUIRED'
    ) {
      const accepted = await requireAgreement()
      if (!accepted) return

      const retried = await publishEpisodeStatus()
      response = retried.response
      data = retried.data
    }

    if (!response.ok || data.ok === false) {
      if (response.status === 409 || response.status === 404) {
        saveConflictRef.current = true
        setConflictCode(String(data.code || 'CHAT_EP_PUBLISH_CONFLICT'))
        setPublishSettingsOpen(false)
        chatEpisodeDiagnostic('CHAT_EP_PUBLISH_CONFLICT', storyId, requestedEpisodeId, 'UPDATE_STORY')
      }
      throw new Error(data.message || getDisplayText('chatStoryEditor.failedPublishEpisode'))
    }

    serverVersionRef.current = data.episode?.updated_at || serverVersionRef.current
    flushLocalDraft()
    setPublishSettingsOpen(false)

    const snapshot = draftSnapshotRef.current
    const fullySaved = snapshot && getServerSignature(snapshot) === serverSignatureRef.current &&
      !snapshot.draft && !snapshot.authorNoteDraft && !snapshot.titleDraft && !snapshot.messageEditMode && !tabConflictRef.current
    if (fullySaved) {
      publishedDraftRef.current = true
      hydrationRef.current = false
      try { localStorage.removeItem(storageKey); sessionStorage.removeItem(gallerySnapshotKey) } catch {}
    } else {
      flushLocalDraft()
    }

    setSuccessOpen(true)
  } catch (error) {
    showToast(
      error.message === 'Failed to fetch'
        ? getDisplayText('chatStoryEditor.cannotConnectBackend')
        : error.message || getDisplayText('chatStoryEditor.failedPublishEpisode')
    )
  } finally {
    publishBusyRef.current = false
    setSettingsSaving(false)
  }
}

  const saveAndContinue = async () => {
    if (manualSaveRef.current || publishBusyRef.current || !draftHydrated || loading || loadFailure || recoveryBlockedRef.current || publishedDraftRef.current) return
    const cleanTitle = episodeTitle.trim()

    if (storyInfoLoading || !storyRecord) {
      showToast(getDisplayText('episodeEditor.storyLoading'))
      return
    }

    if (!cleanTitle) {
      showToast(getDisplayText('chatStoryEditor.enterEpisodeTitleRequired'))
      return
    }

    if (!messages.some((message) => message.type !== 'author_note')) {
  showToast(getDisplayText('chatStoryEditor.addOneMessage'))
  return
}
    if (imageUploading || chatStoryPendingImageCount(messagesRef.current)) {
      showToast('Chat images are still uploading. Wait for completion or retry failed images.')
      return
    }

    const token = getAuthToken()

    if (!token) {
      navigate('/login')
      return
    }

    manualSaveRef.current = true
    try {
      setSaving(true)

      const data = savedCreateResultRef.current || await persistServerDraft(false)
      if (!data) throw new Error(getDisplayText('chatStoryEditor.cannotConnectBackend'))

      const savedEpisode = data.episode || {}
      const savedEpisodeId = savedEpisode.id

      if (!savedEpisodeId) {
        throw new Error(getDisplayText('chatStoryEditor.episodeSavedMissingId'))
      }

      setEpisodeId(savedEpisodeId)
setPublishedIsFirstEpisode(
  Boolean(data.is_first_episode)
)

      if (
  startNewEpisode ||
  (
    !episodeId &&
    !requestedEpisodeId
  )
) {
  sessionStorage.removeItem(
    castStorageKey
  )
}
      
setPublishedEpisodeNumber(
  Number(
    savedEpisode.episode_number || 0
  ) || null
)

      if (startNewEpisode) {
        const savedDraftKey = `chat_story_editor_draft_${storyId || 'unknown'}_episode_${savedEpisodeId}`
        const raw = JSON.stringify({ ...draftSnapshotRef.current, episodeId: savedEpisodeId,
          serverUpdatedAt: serverVersionRef.current, serverSignature: serverSignatureRef.current,
          clientEpisodeId: createEpisodeIdRef.current, writerId: writerIdRef.current })
        const previous = localStorage.getItem(savedDraftKey)
        if (previous && previous !== raw) archiveChatDraft(storyId, previous)
        localStorage.setItem(savedDraftKey, raw)
        if (localStorage.getItem(savedDraftKey) !== raw) throw new Error('Draft transfer verification failed')
        // Disarm old timers BEFORE removing the old key or navigating.
        publishedDraftRef.current = true
        hydrationRef.current = false
        try { localStorage.removeItem(storageKey); sessionStorage.removeItem(gallerySnapshotKey) } catch {
          chatEpisodeDiagnostic('CHAT_DRAFT_CLEANUP_FAILED', storyId, savedEpisodeId, 'LOCAL_DRAFT')
        }
        navigate(`/author/story/${storyId}/chat/editor?${new URLSearchParams({ episodeId: savedEpisodeId, returnTo })}`, {
          replace: true,
          state: { chatPublishHandoff: {
            episodeId: savedEpisodeId, isFirst: Boolean(data.is_first_episode), number: savedEpisode.episode_number,
            episodeAdult, episodeFree,
            story: { id: storyId, title: storyRecord.title, story_type: storyRecord.story_type,
              description: storyRecord.description, cover_url: storyRecord.cover_url,
              landscape_thumbnail_url: storyRecord.landscape_thumbnail_url, slides: storyRecord.slides,
              story_language: storyLanguage, main_genre: mainGenre,
              story_settings: storySettings, tags: storyTags, update_days: storyUpdateDays,
              story_status: storyStatus, is_adult: storyAdult },
          } },
        })
        return
      }
      setPublishSettingsOpen(true)
    } catch (error) {
      showToast(
        error.message === 'Failed to fetch'
          ? getDisplayText('chatStoryEditor.cannotConnectBackend')
          : error.message || getDisplayText('chatStoryEditor.failedSaveEpisode')
      )
    } finally {
      manualSaveRef.current = false
      setSaving(false)
    }
  }

  return (
  <div className="min-h-screen bg-[var(--shadow-bg-surface)] pb-[170px]">
    <ChatStoryEditorGuide
  open={
    !loading &&
    !storyInfoLoading &&
    Boolean(storyRecord) &&
    draftHydrated &&
    !recoveryChoice && !recoveryList && !loadFailure && !conflictCode &&
    (startNewEpisode || !requestedEpisodeId) &&
    !titlePopupOpen &&
    !publishSettingsOpen &&
    !successOpen &&
    !saving &&
    isGuidePending('chat_story', 'editor')
  }
  steps={[
        {
          id: 'title',
          selector: '[data-guide="episode-title"]',
          title: getDisplayText('chatStoryEditor.episodeTitle'),
          description: getDisplayText('chatStoryEditor.episodeTitleHelp'),
        },
        {
          id: 'speaker',
          selector: '[data-guide="character-picker"]',
          title: getDisplayText('chatStoryEditor.chooseSpeaker'),
          description: getDisplayText('chatStoryEditor.chooseSpeakerHelp'),
        },
        {
          id: 'add-character',
          selector: '[data-guide="add-character"]',
          title: getDisplayText('chatStoryEditor.addCharacter'),
          description: getDisplayText('chatStoryEditor.addCharacterHelp'),
        },
        {
          id: 'message',
          selector: '[data-guide="message-composer"]',
          title: getDisplayText('chatStoryEditor.writeMessage'),
          description: getDisplayText('chatStoryEditor.writeMessageHelp'),
        },
        {
          id: 'notification',
          selector: '[data-guide="notification"]',
          title: getDisplayText('chatStoryEditor.notificationGuideTitle'),
          description: getDisplayText('chatStoryEditor.notificationGuideHelp'),
        },
        {
          id: 'sticker-emoji',
          selector: '[data-guide="sticker-emoji"]',
          title: getDisplayText('chatStoryEditor.stickerGuideTitle'),
          description: getDisplayText('chatStoryEditor.stickerGuideHelp'),
        },
        {
          id: 'more',
          selector: '[data-guide="more-menu"]',
          title: getDisplayText('chatStoryEditor.moreTools'),
          description: getDisplayText('chatStoryEditor.moreToolsHelp'),
        },
        {
          id: 'publish',
          selector: '[data-guide="next-publish"]',
          title: getDisplayText('chatStoryEditor.saveAndPublish'),
          description: getDisplayText('chatStoryEditor.savePublishHelp'),
        },
      ]}
    />
      {recoveryChoice && storyRecord && !storyInfoLoading && !loadFailure ? (
        <div className="fixed inset-0 z-[400] flex items-center justify-center bg-black/55 px-5" role="dialog" aria-modal="true">
          <section className="w-full max-w-[360px] rounded-[22px] bg-[var(--shadow-bg-surface)] p-5 shadow-xl text-[var(--shadow-text-primary)]">
            <h2 className="text-center text-[17px] font-semibold">{chatDraftText('Unfinished draft', 'ភាគព្រាងមិនទាន់ចប់')}</h2>
            <p className="mt-2 text-center text-[13px] text-[var(--shadow-text-secondary)]">{recoveryChoice.candidate.parsed?.episodeId ? chatDraftText('This draft belongs to an existing episode. It cannot update that episode from New Episode.', 'Draft នេះភ្ជាប់ភាគចាស់។ មុខងារ New Episode មិនអាចកែភាគចាស់ដោយស្វ័យប្រវត្តិទេ។') : chatDraftText('Continue your draft or start a clean episode. Previous work is kept in recovery.', 'បន្ត Draft ឬចាប់ផ្ដើមភាគថ្មី។ ការងារចាស់ត្រូវបានរក្សាទុកក្នុង Recovery។')}</p>
            <p className="mt-3 break-words text-center text-sm">{recoveryChoice.candidate.parsed?.episodeTitle || getDisplayText('chatStoryEditor.newEpisode')} · {recoveryChoice.candidate.parsed?.messages?.length || 0} {chatDraftText('messages', 'សារ')}</p>
            <div className="mt-4 grid gap-2">
              {recoveryChoice.candidate.parsed?.episodeId ? <button type="button" className="rounded-full border px-4 py-3 text-sm" onClick={() => finishNewDraftRecovery('existing')}>{chatDraftText('Open existing episode', 'បើកភាគចាស់')}</button> : null}
              <button type="button" className="rounded-full bg-[#7c3aed] px-4 py-3 text-sm font-medium text-white" onClick={() => finishNewDraftRecovery(recoveryChoice.archive || recoveryChoice.candidate.parsed?.episodeId ? 'copy' : 'continue')}>{recoveryChoice.archive || recoveryChoice.candidate.parsed?.episodeId ? chatDraftText('Recover as a new copy', 'យក Draft ជាច្បាប់ចម្លងភាគថ្មី') : chatDraftText('Continue draft', 'បន្ត Draft')}</button>
              <button type="button" className="rounded-full border px-4 py-3 text-sm" onClick={() => finishNewDraftRecovery('blank')}>{chatDraftText('Start new episode', 'ចាប់ផ្ដើមភាគថ្មី')}</button>
              <button type="button" className="px-4 py-2 text-sm" onClick={() => navigate(storyManagerPath, { replace: true })}>{getDisplayText('chatStoryEditor.cancel')}</button>
            </div>
          </section>
        </div>
      ) : null}
      {recoveryList ? (
        <div className="fixed inset-0 z-[400] flex items-center justify-center bg-black/55 px-5" role="dialog" aria-modal="true">
          <section className="max-h-[80vh] w-full max-w-[400px] overflow-auto rounded-[22px] bg-[var(--shadow-bg-surface)] p-5 text-[var(--shadow-text-primary)]">
            <h2 className="text-center text-[17px] font-semibold">{chatDraftText('Recovered drafts', 'Draft ដែលបានរក្សាទុក')}</h2>
            {!recoveryList.length ? <p className="my-4 text-center text-sm">{chatDraftText('No recovery drafts on this device.', 'មិនមាន Draft សម្រាប់ស្ដារលើឧបករណ៍នេះទេ។')}</p> : recoveryList.map(item => <button type="button" key={item.key} className="mt-2 block w-full rounded-xl border p-3 text-left text-sm" onClick={() => reviewArchivedDraft(item)}>{item.parsed.episodeTitle || getDisplayText('chatStoryEditor.newEpisode')} · {item.parsed.messages.length} {chatDraftText('messages', 'សារ')}</button>)}
            <button type="button" className="mt-3 w-full rounded-full border p-3 text-sm" onClick={() => setRecoveryList(null)}>{getDisplayText('chatStoryEditor.cancel')}</button>
          </section>
        </div>
      ) : null}
      {loadFailure || conflictCode ? (
        <div className="fixed inset-0 z-[410] flex items-center justify-center bg-black/55 px-5" role="dialog" aria-modal="true">
          <section className="w-full max-w-[380px] rounded-[22px] bg-[var(--shadow-bg-surface)] p-5 text-[var(--shadow-text-primary)]">
            <h2 className="text-center text-[17px] font-semibold">{chatDraftText('Episode recovery', 'ស្ដារការរក្សាទុកភាគ')}</h2>
            <p className="mt-2 text-center text-sm">{loadFailure || conflictCode}</p>
            <p className="mt-2 text-center text-sm text-[var(--shadow-text-secondary)]">{chatDraftText('Your draft is kept. Reload to review the latest episode, or go back to Story Manager.', 'Draft របស់អ្នកត្រូវបានរក្សាទុក។ សូមបើកឡើងវិញដើម្បីផ្ទៀងផ្ទាត់ ឬត្រឡប់ទៅ Story Manager។')}</p>
            {startNewEpisode && ['EPISODE_CREATE_ID_DELETED','EPISODE_CREATE_ID_REUSED'].includes(conflictCode) ? <button type="button" className="mt-4 w-full rounded-full border p-3 text-sm" onClick={() => {
              try {
                if (!flushLocalDraft()) throw new Error('Draft not saved')
                const raw = localStorage.getItem(storageKey)
                if (raw) archiveChatDraft(storyId, raw)
                createEpisodeIdRef.current = newChatEpisodeId()
                localSignatureRef.current = ''
                if (!flushLocalDraft()) throw new Error('Draft not saved')
                saveConflictRef.current = false
                setConflictCode('')
              } catch { showToast(getDisplayText('chatStoryEditor.failedSaveEpisode')) }
            }}>{chatDraftText('Use a fresh draft ID and retry', 'ប្រើ Draft ID ថ្មី ហើយសាក Save ម្ដងទៀត')}</button> : null}
            {loadFailure === 'CHAT_LOGIN_REQUIRED' ? <button type="button" className="mt-4 w-full rounded-full border p-3 text-sm" onClick={() => { if (preserveDraftForExit()) navigate('/login') }}>{chatDraftText('Sign in', 'ចូលគណនី')}</button> : null}
            <button type="button" className="mt-4 w-full rounded-full bg-[#7c3aed] p-3 text-sm text-white" onClick={() => { if (!preserveDraftForExit()) return showToast(getDisplayText('chatStoryEditor.failedSaveEpisode')); window.location.reload() }}>{chatDraftText('Reload & review', 'បើកឡើងវិញ និងផ្ទៀងផ្ទាត់')}</button>
            <button type="button" className="mt-2 w-full rounded-full border p-3 text-sm" onClick={() => { if (!preserveDraftForExit()) return showToast(getDisplayText('chatStoryEditor.failedSaveEpisode')); navigate(storyManagerPath, { replace: true }) }}>{chatDraftText('Story Manager', 'គ្រប់គ្រងរឿង')}</button>
          </section>
        </div>
      ) : null}
      {agreementModal}
      <PublishSettingsSheet
        open={publishSettingsOpen}
        episodeTitle={episodeTitle}
        previewDraft={buildChatStoryPreviewDraft({
          episodeTitle,
          messages,
          characters
        })}
        showStorySettings={legacyStorySettingsBlank}
        storySettingRequired={legacyStorySettingsBlank}
        requireStoryDetails={publishedIsFirstEpisode}
        genreOptions={CHAT_STORY_GENRES}
        storyLanguage={storyLanguage}
        onStoryLanguageChange={setStoryLanguage}
        mainGenre={mainGenre}
        onMainGenreChange={setMainGenre}
        storySettings={storySettings}
        onStorySettingsChange={setStorySettings}
        storyTags={storyTags}
        onStoryTagsChange={setStoryTags}
        updateDays={storyUpdateDays}
        onToggleUpdateDay={toggleStoryUpdateDay}
        storyStatus={storyStatus}
        onStoryStatusChange={setStoryStatus}
        storyAdult={storyAdult}
        onStoryAdultChange={setStoryAdult}
        episodeAdult={episodeAdult}
        onEpisodeAdultChange={setEpisodeAdult}
        episodeFree={episodeFree}
        onEpisodeFreeChange={setEpisodeFree}
        releaseOption={releaseOption}
        onReleaseOptionChange={setReleaseOption}
        scheduleDate={scheduleDate}
        onScheduleDateChange={setScheduleDate}
        scheduleTime={scheduleTime}
        onScheduleTimeChange={setScheduleTime}
        saving={settingsSaving}
        onClose={() => setPublishSettingsOpen(false)}
        onSave={handleSavePublishSettings}
        isChatStory
      />

      <SuccessModal
        open={successOpen}
        isManga={false}
        isChatStory
        isFirstEpisode={publishedIsFirstEpisode}
        releaseOption={releaseOption}
        episodeNumber={publishedEpisodeNumber}
        episodeTitle={episodeTitle}
        onStoryManager={() => {
          if (!flushLocalDraft()) return showToast(getDisplayText('chatStoryEditor.failedSaveEpisode'))
          setSuccessOpen(false)
          navigate(storyManagerPath, { replace: true })
        }}
        onAddEpisode={() => {
          if (!flushLocalDraft()) return showToast(getDisplayText('chatStoryEditor.failedSaveEpisode'))
          setSuccessOpen(false)
          navigate(`/author/story/${storyId}/chat/characters?${new URLSearchParams({ new: '1', returnTo })}`, { replace: true })
        }}
      />

      {characterQueueTasks.length > 0 ? (
        <div className="fixed bottom-4 left-4 right-4 z-[240] mx-auto max-w-[440px] rounded-2xl border border-[var(--shadow-border)] bg-[var(--shadow-bg-surface)] px-4 py-3 text-[12px] text-[var(--shadow-text-primary)] shadow-xl">
          <div className="flex items-center justify-between gap-3">
            <span className="min-w-0 flex-1">
              Character images · {characterQueueTasks.length} pending
              {characterQueueTasks.some((task) => task.status === 'uploading') ? ` · ${Math.round(Math.max(...characterQueueTasks.map((task) => Number(task.progress || 0))))}%` : ''}
            </span>
            <button type="button" className="font-semibold underline" onClick={() => { void characterQueueRetryRef.current?.() }}>Retry</button>
          </div>
          {characterQueueIssue ? <p className="mt-1 text-red-600">{characterQueueIssue}</p> : null}
        </div>
      ) : null}
      <input
        ref={audioInputRef}
        type="file"
        accept={AUDIO_ACCEPT}
        onChange={handleAudioChange}
        className="hidden"
      />
      <input
        ref={imageInputRef}
        type="file"
        accept="image/*"
        onChange={handleImageChange}
        className="hidden"
      />
      
      <input
  ref={characterImageInputRef}
  type="file"
  accept="image/*"
  onChange={handleNewCharacterImageChange}
  onCancel={() => {
    if (notificationCharacterReturnRef.current) resumeNotificationAfterCharacter()
  }}
  className="hidden"
/>
      <NotificationAddLayer raised={notificationCharacterAdding}>
      <ImageSourceSheet
  open={imageSourceOpen}
  onClose={() => {
  setImageSourceOpen(false)
  resumeNotificationAfterCharacter()
}}
  onDevice={chooseNewCharacterDeviceImage}
  onShadowGallery={openNewCharacterShadowGallery}
/>

      <AddCharacterPopup
  open={addPopupOpen}
  name={newCharacterName}
  image={newCharacterImage}
  saving={addCharacterSaving}
  randomLoading={randomAvatarLoading}
  onNameChange={setNewCharacterName}
  onChooseImage={() => {
  setAddPopupOpen(false)
  setImageSourceOpen(true)
}}
  onRandomMale={() => pickRandomCharacterAvatar('male')}
  onRandomFemale={() => pickRandomCharacterAvatar('female')}
  onClose={closeAddCharacterPopup}
  onConfirm={handleAddConfirm}
/>
      </NotificationAddLayer>

      <CharacterQuickPopup
  character={profilePopupCharacter}
  onClose={() => setProfilePopupCharacter(null)}
  onConfirm={() => {
    if (!profilePopupCharacter) return

    setSelectedCharacterId(profilePopupCharacter.id)
    setComposerMode('message')
    setProfilePopupCharacter(null)
    setSymbolPanelOpen(false)

    window.setTimeout(() => {
      composerRef.current?.focus()
    }, 50)
  }}
  onEditProfile={() => {
  if (!profilePopupCharacter) return

  const characterId =
    profilePopupCharacter.id

  const returnPath =
    window.location.pathname +
    window.location.search +
    window.location.hash

  const profilePath =
    `/author/story/${storyId}/chat/characters/${characterId}/profile`

  setProfilePopupCharacter(null)

  navigate(
    `${profilePath}?returnTo=${encodeURIComponent(returnPath)}`
  )
}}
/>

      <ChatStoryNotificationSettings
  key={notificationCharacterRevision}
  characterAdding={notificationCharacterAdding}
  open={Boolean(notificationSettingsTarget)}
  characters={characters}
  maxVisible={notificationMaxVisible}
  value={notificationSettingsTarget?.draft || (
    notificationSettingsTarget?.mode === 'edit'
      ? messages.find(
          (message) => message.id === notificationSettingsTarget.targetId
        )
      : {
          characterId: selectedCharacterId || characters[0]?.id || '',
          text: '',
        }
  )}
  onClose={() => {
    notificationCharacterReturnRef.current = null
    sessionStorage.removeItem(notificationCharacterReturnKey)
    setNotificationSettingsTarget(null)
  }}
  onSave={saveNotificationSettings}
  onAddCharacter={openNotificationCharacterAdd}
/>

      <MorePopup
        open={morePopupOpen}
        onClose={() => setMorePopupOpen(false)}
        onUploadAudio={openAudioSheet}
        onAuthorNote={handleAuthorNote}
        hasAuthorNote={messages.some(
          (message) => message.type === 'author_note'
        )}
      />

      <AuthorNoteSheet
        open={authorNoteOpen}
        value={authorNoteDraft}
        onChange={setAuthorNoteDraft}
        onClose={closeAuthorNote}
        onSave={saveAuthorNote}
      />

      <AudioUploadSheet
        open={audioSheetOpen}
        file={audioFile}
        previewUrl={audioPreviewUrl}
        duration={audioDuration}
        onChoose={() => { if (!audioUploadBusyRef.current) audioInputRef.current?.click() }}
        onDropFile={selectAudioFile}
        onClose={closeAudioSheet}
        onClear={clearSelectedAudio}
        onSend={sendAudioMessage}
        uploading={audioUploading}
        progress={audioUploadProgress}
      />

      {titlePopupOpen ? (
  <div
    className="fixed inset-0 z-[250] flex items-center justify-center bg-black/55 px-4"
    onClick={() => setTitlePopupOpen(false)}
  >
    <section
      className="w-full max-w-[390px] rounded-[24px] bg-[var(--shadow-bg-surface)] px-5 pb-5 pt-6 shadow-2xl"
      onClick={(event) => event.stopPropagation()}
    >
      <h2 className="text-center text-[19px] font-bold text-[#7c3aed]">
        {getDisplayText('chatStoryEditor.enterEpisodeTitle')}
      </h2>

      <input
        autoFocus
        value={titleDraft}
        onChange={(event) => setTitleDraft(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === 'Enter' && titleDraft.trim()) {
            event.preventDefault()
            saveEpisodeTitle()
          }
        }}
        maxLength={80}
        placeholder={getDisplayText('chatStoryEditor.enterEpisodeTitle')}
        className="mt-6 h-14 w-full rounded-[6px] bg-[var(--shadow-bg-soft)] px-4 text-center text-[17px] font-medium text-[var(--shadow-text-primary)] outline-none placeholder:text-[var(--shadow-placeholder)] focus:ring-2 focus:ring-[#9362ef]/30"
      />

      <div className="mt-5 grid grid-cols-2 gap-3">
        <button
          type="button"
          onClick={() => setTitlePopupOpen(false)}
          className="h-12 text-[15px] font-bold text-[var(--shadow-text-primary)]"
        >
          {getDisplayText('chatStoryEditor.cancel')}
        </button>

        <button
          type="button"
          onClick={saveEpisodeTitle}
          disabled={!titleDraft.trim()}
          className="h-12 rounded-[8px] bg-gradient-to-r from-[#9362ef] to-[#6d42db] text-[15px] font-bold text-white disabled:bg-none disabled:bg-[var(--shadow-bg-soft)] disabled:text-[#d8cce6]"
        >
          {getDisplayText('chatStoryEditor.ok')}
        </button>
      </div>
    </section>
  </div>
) : null}
      
      {toast ? (
        <button
          type="button"
          onClick={() => setToast('')}
          className="fixed inset-x-4 top-[78px] z-[300] mx-auto max-w-[320px] rounded-[14px] bg-[var(--shadow-bg-surface)] px-4 py-3 text-center text-[12px] font-medium text-[var(--shadow-text-secondary)] shadow-[0_8px_28px_rgba(15,23,42,0.18)] ring-1 ring-[var(--shadow-border)]"
        >
          {toast}
        </button>
      ) : null}

      <header className="sticky top-0 z-50 border-b border-[var(--shadow-border)] bg-[var(--shadow-bg-surface)] px-3 py-2 backdrop-blur">
  <div className="mx-auto flex max-w-5xl items-center gap-2">
    <button
      type="button"
      onClick={() => {
        if (manualSaveRef.current || publishBusyRef.current) return
        if (!loadFailure && !recoveryBlockedRef.current && !flushLocalDraft()) {
          showToast(getDisplayText('chatStoryEditor.failedSaveEpisode'))
          return
        }
        if (startNewEpisode && !serverEpisodeIdRef.current && !loadFailure) {
          navigate(`/author/story/${storyId}/chat/characters?${new URLSearchParams({ new: '1', returnTo })}`, { replace: true })
        } else {
          navigate(storyManagerPath, { replace: true })
        }
      }}
      className="flex h-10 w-7 shrink-0 items-center justify-start text-[var(--shadow-text-primary)] active:scale-95"
      aria-label={getDisplayText('chatStoryEditor.goBack')}
    >
      <i className="fa-solid fa-chevron-left text-[14px]" />
    </button>

    <div className="min-w-0 flex-1">
      <button
  type="button"
  data-guide="episode-title"
  onClick={openTitlePopup}
  className="flex max-w-full items-center gap-1.5 text-left active:opacity-70"
>
  <span className="max-w-[180px] truncate text-[15px] font-bold text-[var(--shadow-text-primary)]">
    {episodeTitle.trim() || getDisplayText('chatStoryEditor.enterEpisodeTitle')}
  </span>

  <span className="shrink-0 text-[var(--shadow-text-tertiary)]">
  <ToolbarIcon name="modify" className="h-[13px] w-[13px]" />
</span>
</button>

      <div className="mt-0.5 truncate text-[8.5px] font-medium text-[var(--shadow-text-tertiary)]">
        {getDisplayText(messages.length === 1 ? 'chatStoryEditor.messageCount' : 'chatStoryEditor.messagesCount', { count: formatDisplayNumber(messages.length) })} ·{' '}
        {getDisplayText(wordCount === 1 ? 'chatStoryEditor.wordCount' : 'chatStoryEditor.wordsCount', { count: formatDisplayNumber(wordCount) })} |{' '}
        <span title={getDisplayText(`chatDraftSave.${draftSaveStatus}`)}>{getDisplayText(`chatDraftSave.${draftSaveStatus}`)}</span>
      </div>
    </div>

    <button
  type="button"
  onClick={saveAndContinue}
  data-guide="next-publish"
      disabled={
  saving ||
  loading ||
  !draftHydrated ||
  Boolean(loadFailure) ||
  Boolean(conflictCode) ||
  imageUploading ||
  chatHasPendingImages ||
  !messages.some(
    (message) =>
      message.type !== 'author_note'
  )
}
      className="h-10 shrink-0 rounded-full bg-gradient-to-r from-[#9362ef] to-[#6d42db] px-4 text-[12px] font-bold text-white shadow-sm active:scale-95 disabled:cursor-not-allowed disabled:opacity-50"
    >
      {saving ? getDisplayText('chatStoryEditor.saving') : getDisplayText('chatStoryEditor.next')}
    </button>
  </div>
</header>

      {startNewEpisode && draftHydrated && !loading && !loadFailure && !saving && !serverEpisodeIdRef.current ? <div className="mx-auto max-w-5xl px-4 pt-2 text-right"><button type="button" className="text-[11px] text-[var(--shadow-text-secondary)] underline" onClick={openRecoveredDrafts}>{chatDraftText('Recovered drafts', 'Draft ដែលបានរក្សាទុក')}</button></div> : null}
      <main className="mx-auto max-w-5xl px-4 pt-4" style={stickerOpen && window.matchMedia('(max-width: 767px)').matches ? { paddingBottom: `${stickerHeight + 150}px` } : undefined}>
        <section className="hidden rounded-[20px] bg-[var(--shadow-bg-surface)] p-3 shadow-sm ring-1 ring-[var(--shadow-border)] sm:block">
          <div className="grid grid-cols-4 gap-2">
            <Step number="1" title={getDisplayText('chatStoryEditor.storyInfo')} done />
            <Step number="2" title={getDisplayText('chatStoryEditor.characters')} done />
            <Step number="3" title={getDisplayText('chatStoryEditor.chat')} active />
            <Step number="4" title={getDisplayText('chatStoryEditor.publish')} />
          </div>
        </section>

        <section className="mt-4 min-h-[calc(100vh-330px)] bg-[var(--shadow-bg-surface)] p-4">
          {loading ? (
            <div className="flex min-h-[360px] flex-col items-center justify-center text-center">
              <i className="fa-solid fa-spinner fa-spin text-[24px] text-[#7c3aed]" />
              <div className="mt-3 text-[12px] font-bold text-[var(--shadow-text-secondary)]">
                {getDisplayText('chatStoryEditor.loadingCharacters')}
              </div>
            </div>
          ) : messages.length === 0 ? (
            <div className="flex min-h-[360px] flex-col items-center justify-center px-6 text-center">
              <span className="flex h-16 w-16 items-center justify-center rounded-[22px] bg-[var(--shadow-bg-soft)] text-[#7c3aed]">
                <i className="fa-regular fa-comments text-[25px]" />
              </span>
              <h2 className="mt-4 text-[17px] font-extrabold text-[var(--shadow-text-primary)]">
                {getDisplayText('chatStoryEditor.startConversation')}
              </h2>
              <p className="mt-2 max-w-[310px] text-[11.5px] leading-5 text-[var(--shadow-text-secondary)]">
                {getDisplayText('chatStoryEditor.startConversationHelp')}
              </p>
            </div>
          ) : (
            <div>
              {messages.map((message) =>
  message.type === 'author_note' ? (
    <AuthorNoteMessage
      key={message.id}
      message={message}
      onDelete={deleteMessage}
    />
  ) : ['audio', 'voice'].includes(message.type) ? (
    <EditorVoiceMessage key={message.id} message={message}
      character={characterMap[message.characterId]} right={message.characterId === effectiveLeadCharacterId}
      active={activeMessageId === message.id} onEdit={openMessageToolbar} onElementRef={registerMessageElement} />
  ) : ['image', 'sticker'].includes(message.type) ? (
    <EditorImageMessage
      key={message.id}
      message={message}
      character={
        message.characterId
          ? characterMap[
              message.characterId
            ]
          : null
      }
      right={
        Boolean(
          message.characterId
        ) &&
        message.characterId ===
          effectiveLeadCharacterId
      }
      active={
        activeMessageId ===
        message.id
      }
      onEdit={
        openMessageToolbar
      }
      onElementRef={
        registerMessageElement
      }
      onRetry={retryChatImage}
    />
  ) : message.type === 'notification' ? (
    <NotificationTimelineMessage
      key={message.id}
      message={message}
      character={characterMap[message.characterId]}
      active={activeMessageId === message.id}
      onEdit={openMessageToolbar}
      onElementRef={registerMessageElement}
    />
  ) : message.type === 'aside' ? (
    <AsideMessage
  key={message.id}
  message={message}
  active={
    activeMessageId === message.id
  }
  onEdit={openMessageToolbar}
  onElementRef={registerMessageElement}
/>
  ) : (
    <ChatMessage
  key={message.id}
  message={message}
  character={
    characterMap[
      message.characterId
    ]
  }
  right={
    message.characterId ===
    effectiveLeadCharacterId
  }
  active={
    activeMessageId === message.id
  }
  onEdit={openMessageToolbar}
  onElementRef={registerMessageElement}
/>
  )
)}
              <div ref={messagesEndRef} />
            </div>
          )}
        </section>
      </main>

<MessageEditToolbar
  message={activeMessage}
  position={messageToolbarPosition}
  isLead={activeMessageIsLead}
  canMoveUp={canMoveActiveMessageUp}
  canMoveDown={canMoveActiveMessageDown}
  onAbove={() =>
    beginInsertMessage('above')
  }
  onBelow={() =>
    beginInsertMessage('below')
  }
  onModify={beginModifyMessage}
  onMakeLead={makeActiveMessageLead}
  onMoveUp={() =>
    moveActiveMessage('up')
  }
  onMoveDown={() =>
    moveActiveMessage('down')
  }
    onDelete={() => {
    if (activeMessage?.id) {
      deleteMessage(activeMessage.id)
    }
  }}
  onSettings={() => {
    if (activeMessage?.type === 'notification') openNotificationSettings({ mode: 'edit', targetId: activeMessage.id })
  }}
/>

      <div className="fixed inset-x-0 bottom-0 z-[100] border-t border-[var(--shadow-border)] bg-[var(--shadow-bg-surface)] pb-[calc(8px+env(safe-area-inset-bottom))]" style={stickerOpen && window.matchMedia('(max-width: 767px)').matches ? { bottom: `${stickerHeight}px` } : undefined}>
  <div className="pointer-events-none absolute inset-x-0 -top-6 h-6 bg-gradient-to-t from-[var(--shadow-bg-surface)] to-transparent" />
        <div className="mx-auto max-w-5xl">
  {messageEditMode ? (
    <div className="flex items-center justify-between border-b border-[var(--shadow-border)] bg-[var(--shadow-bg-soft)] px-4 py-2">
      <span className="text-[10.5px] font-medium text-[var(--shadow-text-secondary)]">
        {messageEditMode.type ===
        'modify'
          ? getDisplayText('chatStoryEditor.modifyMessage')
          : messageEditMode.type ===
              'insert_above'
            ? getDisplayText('chatStoryEditor.insertAbove')
            : getDisplayText('chatStoryEditor.insertBelow')}
      </span>

      <button
        type="button"
        onClick={cancelMessageEditMode}
        className="text-[10.5px] font-bold text-[#7c3aed]"
      >
        {getDisplayText('chatStoryEditor.cancel')}
      </button>
    </div>
  ) : null}

          <div className="grid grid-cols-[minmax(0,1fr)_40px_40px] items-start gap-x-0 pl-4 pr-2 pb-1 pt-2">
  <div data-guide="character-picker" className="relative min-w-0">
  <div className="overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
    <div className="flex w-max gap-1.5 py-0.5">
      <AsideAvatar
        active={!selectedCharacterId}
        onClick={() => {
          setSelectedCharacterId(null)
          setComposerMode('message')
        }}
      />

      <NotificationAvatarChoice active={Boolean(notificationSettingsTarget)} onClick={() => openNotificationSettings()} />

      {characters.map((character) => (
        <CharacterAvatar
  key={character.id}
  character={character}
  selected={selectedCharacterId === character.id}
  onClick={() => {
  if (
    messageEditMode?.type ===
      'insert_above' ||
    messageEditMode?.type ===
      'insert_below'
  ) {
    setSelectedCharacterId(
      character.id
    )
  } else {
    toggleCharacter(character.id)
  }

  setComposerMode('message')
  setSymbolPanelOpen(false)

  window.setTimeout(() => {
    composerRef.current?.focus()
  }, 50)
}}
/>
      ))}
    </div>
  </div>

  <div className="pointer-events-none absolute inset-y-0 -right-1.5 z-10 w-6 bg-gradient-to-r from-transparent via-[var(--shadow-bg-surface)] to-[var(--shadow-bg-surface)]" />
</div>

  <button
    type="button"
    onClick={openAddCharacterPopup}
    data-guide="add-character"
    className="relative z-20 w-10 py-0.5 text-center active:scale-[0.97]"
  >
    <span className="relative mx-auto flex h-8 w-8 items-center justify-center text-[var(--shadow-text-secondary)]">
  <i className="fa-regular fa-user text-[16px]" />
  <i className="fa-solid fa-plus absolute right-[3px] top-[3px] text-[7px]" />
</span>
    <span className="mt-1 block text-[8px] font-bold text-[var(--shadow-text-secondary)]">
      {getDisplayText('chatStoryEditor.addCharacter')}
    </span>
  </button>

  <button
    type="button"
    onClick={() => setMorePopupOpen(true)}
    data-guide="more-menu"
    className="w-10 text-center active:scale-[0.97]"
  >
    <span className="mx-auto flex h-8 w-8 items-center justify-center text-[var(--shadow-text-secondary)]">
  <i className="fa-solid fa-chevron-down text-[16px]" />
</span>
    <span className="mt-1 block text-[8px] font-bold text-[var(--shadow-text-secondary)]">
      {getDisplayText('chatStoryEditor.more')}
    </span>
  </button>
</div>

<div className="grid grid-cols-[minmax(0,1fr)_40px_40px] items-center gap-x-0 pl-4 pr-2">
  <div
  data-guide="message-composer"
  className="relative flex min-h-11 min-w-0 flex-1 items-center rounded-[10px] bg-[var(--shadow-bg-soft)] px-3 py-2 pr-12"
>
    <textarea
      ref={composerRef}
      value={draft}
      onFocus={() => { setComposerFocused(true); setStickerOpen(false) }}
      onBlur={() => {
        if (!draft.trim()) setComposerFocused(false)
      }}
      onChange={(event) => setDraft(event.target.value)}
      onKeyDown={handleComposerKeyDown}
      rows={1}
      maxLength={2000}
      placeholder={
  messageEditMode?.type === 'modify'
    ? getDisplayText('chatStoryEditor.modifyMessagePrefix')
    : selectedCharacter
      ? `${selectedCharacter.nickname || getDisplayText('chatStoryEditor.character')}:`
      : getDisplayText('chatStoryEditor.asidePrefix')
}
      className="max-h-[96px] min-h-[20px] w-full resize-none overflow-y-hidden bg-transparent py-0 text-[12.5px] leading-5 text-[var(--shadow-text-primary)] outline-none placeholder:font-medium placeholder:text-[var(--shadow-text-secondary)]"
    />

    <button
      type="button"
      onMouseDown={(event) => event.preventDefault()}
      onClick={() => setSymbolPanelOpen((current) => !current)}
      className={`absolute right-1.5 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-[7px] text-[12px] font-medium text-[var(--shadow-text-primary)] active:scale-95 ${
        symbolPanelOpen ? 'bg-[var(--shadow-bg-elevated)]' : 'bg-[var(--shadow-bg-hover)]'
      }`}
      aria-label={getDisplayText('chatStoryEditor.messageSymbols')}
      aria-pressed={symbolPanelOpen}
    >
      「」
    </button>
  </div>

  <button
  type="button"
  onClick={() => stickerOpen ? (setStickerOpen(false), composerRef.current?.focus()) : openStickerPicker()}
  className="flex h-11 w-10 items-center justify-center text-[var(--shadow-text-secondary)] active:scale-95"
  aria-label="Stickers and Emoji"
  data-guide="sticker-emoji"
>
  <i className="fa-regular fa-face-smile text-[20px]" />
</button>

  {composerFocused || draft.trim() ? (
    <button
  type="button"
  onMouseDown={(event) => event.preventDefault()}
  onClick={sendMessage}
  disabled={!draft.trim()}
  className={`flex h-11 w-10 items-center justify-center transition active:scale-95 ${
    draft.trim() ? 'text-[#7c3aed]' : 'text-[var(--shadow-text-disabled)]'
  }`}
  aria-label={getDisplayText('chatStoryEditor.sendMessage')}
>
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.8"
    strokeLinecap="round"
    strokeLinejoin="round"
    className="h-5 w-5"
  >
    <path d="M22 2 11 13" />
    <path d="m22 2-7 20-4-9-9-4Z" />
  </svg>
</button>
  ) : (
    <button
  type="button"
  onClick={() => {
    setSymbolPanelOpen(false)
    imageInputRef.current?.click()
  }}
  disabled={imageUploading}
  className="flex h-11 w-10 items-center justify-center text-[var(--shadow-text-primary)] active:scale-95 disabled:opacity-50"
  aria-label={getDisplayText('chatStoryEditor.addImage')}
>
  <i
    className={`fa-solid ${
      imageUploading
        ? 'fa-spinner fa-spin'
        : 'fa-image'
    } text-[20px]`}
  />
</button>
  )}
</div>

          {symbolPanelOpen ? (
  <div className="flex w-full gap-1 px-2 pb-1 pt-2">
    {MESSAGE_SYMBOLS.map((symbol) => (
      <button
        key={symbol}
        type="button"
        onClick={() => insertMessageSymbol(symbol)}
        className="flex h-9 min-w-0 flex-1 items-center justify-center rounded-[8px] bg-[var(--shadow-bg-soft)] text-[12px] font-normal text-[var(--shadow-text-secondary)] active:bg-[var(--shadow-bg-hover)]"
      >
        {symbol}
      </button>
    ))}
  </div>
) : null}
        </div>
      </div>
      <ChatStoryStickerPicker
        open={stickerOpen}
        height={stickerHeight}
        onClose={() => setStickerOpen(false)}
        onReturnKeyboard={() => {
          setStickerOpen(false)
          window.setTimeout(() => composerRef.current?.focus(), 40)
        }}
        onChooseSticker={chooseStickerMessage}
        onChooseEmoji={emoji => {
          setStickerOpen(false)
          insertMessageSymbol(emoji)
        }}
        onCreateSticker={file => handleImageChange({ target: { files: [file], value: '' } }, true)}
      />
    </div>
  )
}
