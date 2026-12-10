import { guideLocale } from './creationGuideText.mjs'
// Each stage uses visible, explicit data-creation-guide anchors. No upload or API calls.
// Order within each language follows: English, Khmer, Chinese, Japanese, Korean.
const L = (en, km, zh, ja, ko) => ({ en, km, zh, ja, ko })
const step = (id, anchor, title, description) => ({ id, anchor, title, description })
const content = {
  story: [
    step('cover', 'story-cover', L('Cover & slides','រូបក្រប និងរូបភាពបន្ថែម','封面与附加图片','表紙と追加画像','표지 및 추가 이미지'), L('Choose your manga cover and optional slides.','ជ្រើសរើសរូបក្រប Manga និងរូបភាពបន្ថែមតាមតម្រូវការ។','选择漫画封面和可选的附加图片。','漫画の表紙と必要に応じて追加画像を設定します。','만화 표지와 선택 사항인 추가 이미지를 설정하세요.')),
    step('title', 'story-title', L('Title & description','ចំណងជើង និងសេចក្តីផ្តើម','标题与简介','タイトルと紹介文','제목 및 소개'), L('Give your manga a title and a short description. Both are required.','ដាក់ចំណងជើង និងសេចក្តីផ្តើមខ្លីៗ។ ទាំងពីរត្រូវតែបំពេញ។','为漫画填写标题与简短简介，两项均为必填。','漫画のタイトルと短い紹介文を入力します。どちらも必須です。','만화 제목과 짧은 소개를 입력하세요. 둘 다 필수입니다.')),
  ],
  editor: [
    step('episode', 'episode-details', L('Episode information','ព័ត៌មានវគ្គ','章节信息','エピソード情報','회차 정보'), L('Set the episode title and add an optional episode cover.','ដាក់ចំណងជើងវគ្គ និងរូបក្របវគ្គបើចង់បាន។','填写章节标题，也可添加章节封面。','エピソードのタイトルと任意の表紙を設定します。','회차 제목과 선택 사항인 회차 표지를 설정하세요.')),
    step('upload', 'manga-upload', L('Upload manga pages','បញ្ចូលរូបភាព Manga','上传漫画页面','漫画ページをアップロード','만화 페이지 업로드'), L('Choose multiple images at once, or drag and drop them here.','ជ្រើសរើសរូបភាពច្រើនក្នុងពេលតែមួយ ឬអូសរូបភាពមកទម្លាក់ទីនេះ។','一次选择多张图片，或拖放到此处。','複数の画像を選択するか、ここにドラッグ＆ドロップします。','여러 이미지를 한 번에 선택하거나 이곳으로 끌어다 놓으세요.')),
    step('requirements', 'manga-count', L('Page requirements & auto save','ចំនួនទំព័រ និងការរក្សាទុក','页数要求与自动保存','ページ数と自動保存','페이지 수 및 자동 저장'), L('Publish with {min}–{max} pages. Your draft saves automatically; wait for uploads to finish before publishing.','វគ្គត្រូវមាន {min}–{max} ទំព័រសម្រាប់បង្ហោះ។ ព្រាងរក្សាទុកដោយស្វ័យប្រវត្តិ។ សូមរង់ចាំ Upload ចប់មុនបង្ហោះ។','发布需要 {min}–{max} 页。草稿自动保存，上传完成后再发布。','公開には {min}～{max} ページが必要です。下書きは自動保存されます。アップロード完了後に公開してください。','게시하려면 {min}~{max}페이지가 필요합니다. 초안은 자동 저장되며 업로드 완료 후 게시하세요.')),
  ],
  pages: [
    step('manage', 'manga-page-actions', L('Manage pages','រៀបចំទំព័រ','管理页面','ページの管理','페이지 관리'), L('Use the up/down arrows to reorder pages. Replace or delete an image using the other two buttons.','ប្រើសញ្ញាព្រួញឡើង/ចុះដើម្បីប្តូរលំដាប់ទំព័រ។ ប្រើប៊ូតុងពីរទៀតដើម្បីប្តូរ ឬលុបរូបភាព។','使用上下箭头调整顺序，另外两个按钮用于替换或删除图片。','上下の矢印で並べ替え、残りのボタンで画像を交換または削除します。','위/아래 화살표로 순서를 변경하고 나머지 버튼으로 이미지를 교체하거나 삭제하세요.')),
    step('status', 'manga-page-status', L('Upload status & retry','ស្ថានភាព Upload និង Retry','上传状态与重试','アップロード状態と再試行','업로드 상태 및 재시도'), L('Check each page’s status. If an upload fails, use Retry when available. Publish only when the required pages are ready.','ពិនិត្យស្ថានភាពទំព័រនីមួយៗ។ បើ Upload បរាជ័យ ចុច Retry ពេលមានប៊ូតុងនេះ។ បង្ហោះនៅពេលទំព័រដែលត្រូវការរួចរាល់។','查看每页状态。上传失败时，如有重试按钮请点击。所需页面就绪后再发布。','各ページの状態を確認し、失敗時は再試行ボタンがあれば使用します。必要なページが準備できてから公開します。','각 페이지 상태를 확인하고 실패 시 다시 시도 버튼을 사용하세요. 필요한 페이지가 준비되면 게시하세요.')),
  ],
  publish: [
    step('metadata', 'publish-story-metadata', L('Language, genre, setting & tags','ភាសា ប្រភេទ បរិបទ និង Tags','语言、类型、背景与标签','言語・ジャンル・設定・タグ','언어, 장르, 배경 및 태그'), L('Complete these story details so readers can find your manga.','បំពេញព័ត៌មានទាំងនេះ ដើម្បីឱ្យអ្នកអានងាយស្វែងរក Manga របស់អ្នក។','填写作品信息，方便读者找到你的漫画。','読者が漫画を見つけやすいように作品情報を設定します。','독자가 만화를 찾기 쉽도록 작품 정보를 입력하세요.')),
    step('adult', 'publish-adult', L('18+ episode','វគ្គសម្រាប់មនុស្សពេញវ័យ','成人章节','成人向けエピソード','성인용 회차'), L('Mark the episode as adult content when appropriate.','កំណត់សម្គាល់ 18+ ប្រសិនបើវគ្គមានខ្លឹមសារសម្រាប់មនុស្សពេញវ័យ។','章节含成人内容时，请正确标记。','成人向けの内容がある場合は適切に設定します。','성인용 콘텐츠가 포함된 경우 적절히 표시하세요.')),
    step('free', 'publish-free', L('Free & paid episodes','វគ្គ Free និងវគ្គជាប់សោ','免费与付费章节','無料・有料エピソード','무료 및 유료 회차'), L('Choose free or paid access where allowed. Shadow’s free-episode rules still apply.','ជ្រើសរើសវគ្គ Free ឬជាប់សោនៅពេលអនុញ្ញាត។ លក្ខខណ្ឌវគ្គ Free របស់ Shadow នៅតែអនុវត្ត។','在允许的情况下选择免费或付费，仍需遵守 Shadow 的免费章节规则。','許可されている場合に無料または有料を選択します。Shadow の無料公開ルールが適用されます。','허용되는 경우 무료 또는 유료를 선택하세요. Shadow의 무료 회차 규칙은 계속 적용됩니다.')),
    step('release', 'publish-release', L('Publish, schedule or draft','Publish, Schedule ឬ Draft','发布、定时或草稿','公開・予約・下書き','게시, 예약 또는 초안'), L('Publish now, choose a release time, or save the episode as a draft.','បង្ហោះភ្លាមៗ កំណត់ពេលបង្ហោះ ឬរក្សាទុកវគ្គជា Draft។','立即发布、设置发布时间或保存草稿。','今すぐ公開、予約公開、または下書き保存を選択します。','즉시 게시하거나 예약 시간을 설정하거나 초안으로 저장하세요.')),
    step('preview', 'publish-preview', L('Preview','មើលជាមុន','预览','プレビュー','미리보기'), L('Preview your manga in the reader layout before publishing.','មើល Manga ជាទម្រង់អ្នកអាន មុនចុចបង្ហោះ។','发布前以读者视图预览漫画。','公開前に読者向け画面で漫画を確認します。','게시 전에 독자 화면에서 만화를 미리 확인하세요.')),
  ],
}
export function getMangaGuideSteps(stage, language, options = {}) {
  const locale = guideLocale(language)
  const replace = (value) => value.replace(/\{min\}/g, String(options.minPages ?? '—')).replace(/\{max\}/g, String(options.maxPages ?? '—'))
  return (content[stage] || []).filter(item => item.id !== 'metadata' || options.showStorySettings !== false).map(item => ({
    id: item.id,
    selector: `[data-creation-guide="${item.anchor}"]`,
    title: item.title[locale],
    description: replace(item.description[locale]),
  }))
}
