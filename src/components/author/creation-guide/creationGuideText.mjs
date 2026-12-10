const L = (en, km, zh, ja, ko) => ({ en, km, zh, ja, ko })
export function guideLocale(language) {
  const code = String(language || 'en').toLowerCase().split(/[-_]/)[0]
  return ['km', 'zh', 'ja', 'ko'].includes(code) ? code : 'en'
}
export const GUIDE_BUTTONS = {
  title: L('Quick Guide', 'ការណែនាំរហ័ស', '快速指南', 'クイックガイド', '빠른 가이드'),
  skip: L('Skip all', 'រំលងទាំងអស់', '全部跳过', 'すべてスキップ', '모두 건너뛰기'),
  back: L('Back', 'ត្រឡប់ក្រោយ', '返回', '戻る', '뒤로'),
  next: L('Next', 'បន្ទាប់', '下一步', '次へ', '다음'),
  done: L('Done', 'រួចរាល់', '完成', '完了', '완료'),
}
