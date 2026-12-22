import { readFile, writeFile } from 'node:fs/promises'
const path = 'src/pages/ReaderPage.jsx'
const original = await readFile(path,'utf8')
const newline = original.includes('\r\n') ? '\r\n' : '\n'
let source = original.replace(/\r\n/g,'\n')
const edits = [
 ["import { trackSectionQualifiedRead } from '../services/storySectionRankTracking'", "import { trackSectionQualifiedRead } from '../services/storySectionRankTracking'\nimport { createEpisodeViewEventId, attachEpisodeViewEventId } from '../utils/episodeViewIntegrity'"],
 ["    async function requestView(mode) {\n      let viewBody = { mode }", "    async function requestView(mode) {\n      const eventId = createEpisodeViewEventId()\n      let viewBody = { mode }"],
 ["          body: JSON.stringify(viewBody),", "          body: JSON.stringify(attachEpisodeViewEventId(viewBody, eventId)),"]
]
if (source.includes('attachEpisodeViewEventId')) throw new Error('Already patched or conflicting edit; no changes made')
for (const [before, after] of edits) {
 if (source.split(before).length !== 2) throw new Error('Expected exactly one match: '+before+'; no changes made')
 source = source.replace(before,after)
}
await writeFile(path,source.replace(/\n/g,newline))
console.log('Stage 5 applied to '+path)
