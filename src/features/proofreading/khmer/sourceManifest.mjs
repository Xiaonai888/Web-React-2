// Verified upstream Git blob IDs. Runtime code must never import this file.
const AK = 'sbbic-khmer/aksara-khmer-word-processor';
const CN = 'interscript/khmer-dict-spice';
const source = (repo, path, sha, group) => Object.freeze({repo, path, sha, destination: `${group}/${path}`});
const ak = (path, sha) => source(AK, path, sha, 'aksara');
const cn = (path, sha) => source(CN, path, sha, 'chuon-nath');
export const SOURCES = Object.freeze([
  cn('kh_dictionary_words.csv','4da27e5f0a09919c75d6e181e873f76aa4c79d0d'),
  cn('LICENSE','8000a6faacf471c537530805ab29523c7732e11a'),
  cn('README.adoc','30684b6fc71c93c9f5792252c675e7a083d9625f'),
  ak('LICENSE','1aee49d089d4180a25f11e8237926b7dbd4fe7e5'),
  ak('THIRD_PARTY_NOTICES.md','79a81df92c0029f4d314c053202b7378b3795cbb'),
  ak('lib/khmer-breaker.ts','617fe19ec5d1604a2175d7a88c46c4f5134b8cef'),
  ak('lib/khmer-kcc-tagger.ts','cf07d58258306e7891ad3d3309dd7c17402158b0'),
  ak('lib/khmer-kcc-features.ts','34c6d07ffc78a8f70f5036be421681b208ab1fac'),
  ak('lib/debug.ts','9951a23484e8ffce24b4f490d208176c73e67eb4'),
  ak('lib/protected-phrases.ts','eff7549e2c9230830f5914f55082dda826a4448c'),
  ak('lib/khmer-affixes.ts','074cd46d75984bde8ef573a3f6c316b84e35e1f2'),
  ak('lib/khmer-titles.ts','d81ffad53b065787541c87a28a3b95851441e221'),
  ak('lib/khmer-titles.json','348f1cf888bce40d696a4b90f8ce8218bc2da23d'),
  ak('lib/khmer-normalize.ts','9351f3e0be3ea4a4b1e3011d9a2f16ab1ccb0bcc'),
  ak('public/lib/symspell-browser.js','21b8aca0edcfec353cecbbcb46614da8b2a2d5bc'),
  // Shadow security-patched Aksara worker.
// Preserve the original upstream source reference.
Object.freeze({
  repo: 'Xiaonai888/Web-React-2',
  path: 'src/features/proofreading/khmer/vendor/aksara/public/workers/spell-check-worker.js',
  sha: '497a09294104463484f6eb0078e1b3b4b84489c0',
  destination: 'aksara/public/workers/spell-check-worker.js',
  upstreamRepo: AK,
  upstreamSha: '18a7de7b726a5d97b6effa2ba0611e873d9b88ec',
}),
  ak('public/dictionaries/km_frequency_dictionary.json','718ee5a343eba482c51bf8e3f284742be3314304'),
  ak('public/dictionaries/km_kcc_tagger.json','dfd131436f93ec377078e676e81d32ab24f795bd'),
  ak('public/dictionaries/km_symspell_dictionary.txt','5f71fc57bada8594b2a1685594ce6ce6713237fe'),
  ak('public/dictionaries/khmer-multiple-spellings.txt','dceafec94f871ea4d77123cb9f5a568e420bb6a3'),
]);
export const DATA_SCHEMA = 1;
