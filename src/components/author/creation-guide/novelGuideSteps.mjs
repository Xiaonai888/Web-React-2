import { guideLocale } from './creationGuideText.mjs'
import { getMangaGuideSteps } from './mangaGuideSteps.mjs'

const L = (en, km, zh, ja, ko) => ({ en, km, zh, ja, ko })
const step = (id, anchor, title, description) => ({ id, anchor, title, description })
const storySettings = step('story-settings', 'story-settings-note', L('Complete story information','បំពេញព័ត៌មានរឿង','完善作品信息','作品情報を完成','작품 정보 완성'), L('After creating your story, open Update Story or complete the available details in Publish: language, genre, setting and tags. Use Update Story for update days, status and the story-wide 18+ setting.','ក្រោយបង្កើតរឿង សូមបើកកែព័ត៌មានរឿង ឬបំពេញព័ត៌មានដែលមាននៅ Publish៖ ភាសា ប្រភេទ បរិបទ និង Tags។ កំណត់ថ្ងៃចេញវគ្គ ស្ថានភាព និង 18+ សម្រាប់រឿងទាំងមូលនៅទំព័រកែព័ត៌មានរឿង។','创建作品后，在编辑作品或发布页面填写语言、类型、背景和标签。更新日、状态及全作品的18+设置在编辑作品中管理。','作成後、作品編集または公開画面で言語、ジャンル、設定、タグを入力します。更新日、状態、作品全体の18+設定は作品編集で設定します。','작품 생성 후 작품 수정 또는 게시 화면에서 언어, 장르, 배경, 태그를 입력하세요. 업데이트 요일, 상태, 작품 전체의 18+ 설정은 작품 수정에서 관리하세요.'))
const story = [
  step('cover','story-cover', L('Cover & slides','រូបក្រប និងរូបភាពបន្ថែម','封面与附加图片','表紙と追加画像','표지 및 추가 이미지'), L('Choose your novel cover and optional slides.','ជ្រើសរូបក្របប្រលោមលោក និងរូបភាពបន្ថែមបើចង់បាន។','选择小说封面和可选的附加图片。','小説の表紙と任意の追加画像を設定します。','소설 표지와 선택 사항인 추가 이미지를 설정하세요.')),
  step('title','story-title', L('Title & description','ចំណងជើង និងសេចក្តីផ្តើម','标题与简介','タイトルと紹介文','제목 및 소개'), L('Add your novel title and description. Both are required.','បំពេញចំណងជើង និងសេចក្តីផ្តើមប្រលោមលោក។ ទាំងពីរចាំបាច់។','填写小说标题和简介，两项均为必填。','小説のタイトルと紹介文を入力します。どちらも必須です。','소설 제목과 소개를 입력하세요. 둘 다 필수입니다.')),
  storySettings,
]
const editor = [
  step('episode','episode-details', L('Episode information','ព័ត៌មានវគ្គ','章节信息','エピソード情報','회차 정보'), L('Set the episode title and optional episode cover.','ដាក់ចំណងជើងវគ្គ និងរូបក្របវគ្គបើចង់បាន។','填写章节标题和可选封面。','エピソードのタイトルと任意の表紙を設定します。','회차 제목과 선택 사항인 표지를 설정하세요.')),
  step('writing','novel-writing', L('Writing area','កន្លែងតែងនិពន្ធ','写作区','執筆エリア','글쓰기 영역'), L('Write or paste your story here. On phones, the tools appear when you edit the text.','សរសេរ ឬបិទភ្ជាប់សាច់រឿងនៅទីនេះ។ លើទូរសព្ទ Tool បង្ហាញពេលអ្នកកែអត្ថបទ។','在此编写或粘贴正文。手机上编辑文字时会显示工具栏。','ここに本文を書いたり貼り付けたりします。スマートフォンでは編集時にツールが表示されます。','여기에 본문을 작성하거나 붙여 넣으세요. 휴대폰에서는 글을 편집할 때 도구가 표시됩니다.')),
  step('basic','novel-basic-tools', L('Basic editing tools','ឧបករណ៍កែអត្ថបទមូលដ្ឋាន','基本编辑工具','基本編集ツール','기본 편집 도구'), L('Use bold, italic and alignment to format text. Undo and redo are in the header.','ប្រើអក្សរដិត ទ្រេត និងតម្រឹមអត្ថបទ។ Undo និង Redo នៅផ្នែកខាងលើ។','使用粗体、斜体和对齐设置格式。撤销与重做位于顶部。','太字、斜体、配置で整形します。元に戻す・やり直しはヘッダーにあります。','굵게, 기울임꼴, 정렬로 서식을 지정하세요. 실행 취소와 다시 실행은 상단에 있습니다.')),
  step('author','novel-author-words', L('Author Words','សារអ្នកនិពន្ធ','作者寄语','作者コメント','작가의 말'), L('Add a personal message for readers at the end of the episode, separate from the story.','សរសេរសារទៅអ្នកអាននៅចុងវគ្គ ដាច់ពីសាច់រឿង។','在章节末尾添加与正文分开的作者寄语。','本文とは別にエピソード末尾へ読者へのメッセージを追加します。','본문과 별도로 회차 끝에 독자에게 전할 메시지를 추가하세요.')),
  step('image','novel-image', L('Insert image','បញ្ចូលរូបភាព','插入图片','画像挿入','이미지 삽입'), L('Place the cursor in your story and insert an image there.','ដាក់ Cursor នៅទីតាំងដែលចង់បាន រួចបញ្ចូលរូបភាពក្នុងសាច់រឿង។','将光标放在正文所需位置并插入图片。','本文の挿入位置にカーソルを置いて画像を追加します。','본문의 원하는 위치에 커서를 놓고 이미지를 삽입하세요.')),
  step('ai','novel-ai', L('AI Space','AI Space','AI 空间','AI スペース','AI 공간'), L('Clean broken paragraph spacing. Review the result before saving.','សម្អាតគម្លាតកថាខណ្ឌដែលខូច ហើយពិនិត្យលទ្ធផលមុនរក្សាទុក។','清理异常段落间距，保存前检查结果。','崩れた段落間隔を整理し、保存前に確認します。','깨진 문단 간격을 정리하고 저장 전에 결과를 확인하세요.')),
  step('youtube','novel-youtube', L('YouTube video','វីដេអូ YouTube','YouTube 视频','YouTube 動画','YouTube 동영상'), L('Add a YouTube video link to your episode.','បន្ថែម Link វីដេអូ YouTube ទៅក្នុងវគ្គ។','在章节中添加 YouTube 视频链接。','エピソードに YouTube 動画のリンクを追加します。','회차에 YouTube 동영상 링크를 추가하세요.')),
  step('find','novel-find', L('Find & Replace','ស្វែងរក និងជំនួស','查找与替换','検索と置換','찾기 및 바꾸기'), L('Search for words and replace them. Open More Options for advanced tools.','ស្វែងរក និងជំនួសពាក្យ។ បើក More Options ដើម្បីប្រើឧបករណ៍កម្រិតខ្ពស់។','搜索和替换词语，通过更多选项使用高级工具。','単語を検索・置換します。その他のオプションから高度なツールを使えます。','단어를 찾고 바꾸세요. 추가 옵션에서 고급 도구를 사용하세요.')),
  step('dictionary','novel-find', L('Smart Dictionary','វចនានុក្រមឆ្លាតវៃ','智能词典','スマート辞書','스마트 사전'), L('Open Find & Replace, then More Options to access dictionary review and settings. Check suspected mistakes and choose Khmer or English as needed.','បើក Find & Replace រួច More Options ដើម្បីចូលការពិនិត្យ និងកំណត់វចនានុក្រម។ ពិនិត្យពាក្យសង្ស័យខុស និងជ្រើសខ្មែរ ឬអង់គ្លេសតាមតម្រូវការ។','打开查找与替换，再进入更多选项使用词典检查与设置。核对疑似错误，并按需选择高棉语或英语。','検索と置換からその他のオプションを開き、辞書確認と設定を利用します。誤り候補を確認し、必要に応じてクメール語または英語を選びます。','찾기 및 바꾸기에서 추가 옵션을 열어 사전 검토와 설정을 사용하세요. 의심되는 오류를 확인하고 필요에 따라 크메르어 또는 영어를 선택하세요.')),
  step('count','novel-count-save', L('Character count & auto save','ចំនួនតួអក្សរ និង Auto Save','字数与自动保存','文字数と自動保存','글자 수 및 자동 저장'), L('The header shows your current and required character counts, plus the draft save status. Requirements depend on the episode and language.','ផ្នែកខាងលើបង្ហាញចំនួនតួអក្សរបច្ចុប្បន្ន ចំនួនដែលត្រូវការ និងស្ថានភាពរក្សាទុកព្រាង។ លក្ខខណ្ឌអាស្រ័យលើវគ្គ និងភាសា។','顶部显示当前字数、所需字数和草稿保存状态。要求取决于章节与语言。','ヘッダーに現在の文字数、必要文字数、下書き保存状況が表示されます。条件はエピソードと言語によって異なります。','상단에서 현재 글자 수, 필요한 글자 수, 초안 저장 상태를 확인하세요. 조건은 회차와 언어에 따라 달라집니다.')),
]
const metadata = step('metadata','publish-story-metadata', L('Language, genre, setting & tags','ភាសា ប្រភេទ បរិបទ និង Tags','语言、类型、背景与标签','言語・ジャンル・設定・タグ','언어, 장르, 배경 및 태그'), L('Complete the story information so readers can find your novel.','បំពេញព័ត៌មានរឿង ដើម្បីឱ្យអ្នកអានងាយស្វែងរកប្រលោមលោក។','完善作品信息，方便读者找到你的小说。','読者が小説を見つけやすいよう作品情報を設定します。','독자가 소설을 찾기 쉽도록 작품 정보를 입력하세요.'))
const preview = step('preview','publish-preview', L('Preview','មើលជាមុន','预览','プレビュー','미리보기'), L('Preview your novel in the reader layout before publishing.','មើលប្រលោមលោកជាទម្រង់អ្នកអាន មុនបង្ហោះ។','发布前以读者视图预览小说。','公開前に読者向け画面で小説を確認します。','게시 전에 독자 화면에서 소설을 미리 확인하세요.'))
function localize(item, language) {
  const locale = guideLocale(language)
  return { id: item.id, selector: `[data-creation-guide="${item.anchor}"]`, title: item.title[locale], description: item.description[locale] }
}
export function getNovelGuideSteps(stage, language, options = {}) {
  if (stage === 'story') return story.map(item => localize(item, language))
  if (stage === 'editor') return editor.map(item => localize(item, language))
  if (stage === 'publish') return getMangaGuideSteps(stage, language, options).map(item => item.id === 'metadata' ? localize(metadata, language) : item.id === 'preview' ? localize(preview, language) : item)
  return []
}
// Shared create form: the remaining settings live on Update Story or Publish, not the basic creation form.
export function getCreationStorySteps(type, language) {
  if (type === 'novel') return getNovelGuideSteps('story', language)
  if (type === 'manga') return [...getMangaGuideSteps('story', language), localize(storySettings, language)]
  return []
}
