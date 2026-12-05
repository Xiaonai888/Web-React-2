import { lstat, mkdir, mkdtemp, readFile, rename, rm, writeFile } from 'node:fs/promises'
import { dirname, join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { createSeoConfig } from '../src/seo/seoConfig.js'
import { buildStaticSeoArtifacts } from '../src/seo/seoStaticArtifacts.js'

const MAX_INPUT_BYTES = 128 * 1024 * 1024
// Offline only. Never query production or deploy from this command.
// Input is a trusted complete export, not a raw public API response or a partial page.
export async function buildOffline({ input, output, siteUrl }) {
  if (!input || !output || !siteUrl) throw new TypeError('Input, output and siteUrl are required')
  const config = createSeoConfig({ siteUrl })
  const source = await lstat(input)
  if (!source.isFile() || source.size > MAX_INPUT_BYTES) throw new RangeError('Invalid snapshot input file')
  const snapshot = JSON.parse(await readFile(input, 'utf8'))
  if (snapshot?.complete !== true || !Array.isArray(snapshot.records) || snapshot.count !== snapshot.records.length) throw new TypeError('Incomplete snapshot')
  const artifacts = buildStaticSeoArtifacts(snapshot.records, config)
  const target = resolve(output)
  try { await lstat(target); throw new Error('Output already exists; use a new directory') }
  catch (error) { if (error.code !== 'ENOENT') throw error }
  // Stage in the same filesystem. A failed build never overwrites the previous snapshot.
  const parent = dirname(target)
  const staged = await mkdtemp(join(parent, '.seo-stage-'))
  try {
    for (const [path, content] of artifacts) {
      const dest = join(staged, path)
      await mkdir(dirname(dest), { recursive: true })
      await writeFile(dest, content, { flag: 'wx' })
    }
    // No automatic publish. Caller uses a unique target; concurrent runs require a lock.
    await rename(staged, target)
  } catch (error) {
    await rm(staged, { recursive: true, force: true })
    throw error
  }
  return { count: snapshot.count, files: artifacts.size }
}
if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const [input, output] = process.argv.slice(2)
  try {
    const result = await buildOffline({ input, output, siteUrl: process.env.VITE_SITE_URL })
    console.log(JSON.stringify(result))
  } catch (error) {
    console.error(`SEO offline build failed: ${error.message}`)
    process.exitCode = 1
  }
}
