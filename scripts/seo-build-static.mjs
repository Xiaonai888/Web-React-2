import { constants } from 'node:fs'
import { open, mkdir, rm, writeFile } from 'node:fs/promises'
import { dirname, join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { createSeoConfig } from '../src/seo/seoConfig.js'
import { buildStaticSeoArtifacts } from '../src/seo/seoStaticArtifacts.js'

const MAX_INPUT_BYTES = 128 * 1024 * 1024
// Offline only. Never query production or deploy from this command.
async function readSnapshot(input) {
  // Validate and read the same file descriptor instead of checking a path
  // and subsequently reopening it. Reject links and non-regular files.
  const source = await open(input, constants.O_RDONLY | (constants.O_NOFOLLOW ?? 0) | (constants.O_NONBLOCK ?? 0))
  try {
    const stat = await source.stat()
    if (!stat.isFile() || stat.size > MAX_INPUT_BYTES) throw new RangeError('Invalid snapshot input file')
    const bytes = Buffer.alloc(stat.size + 1)
    let total = 0
    while (total < bytes.length) {
      const { bytesRead } = await source.read(bytes, total, bytes.length - total, total)
      if (!bytesRead) break
      total += bytesRead
    }
    if (total !== stat.size) throw new Error('Snapshot input changed during read')
    const after = await source.stat()
    if (after.size !== stat.size || after.mtimeMs !== stat.mtimeMs || after.ctimeMs !== stat.ctimeMs) throw new Error('Snapshot input changed during read')
    return JSON.parse(bytes.subarray(0, total).toString('utf8'))
  } finally { await source.close() }
}
// Input is a trusted complete export, not a raw public API response or a partial page.
export async function buildOffline({ input, output, siteUrl }) {
  if (!input || !output || !siteUrl) throw new TypeError('Input, output and siteUrl are required')
  const config = createSeoConfig({ siteUrl })
  const snapshot = await readSnapshot(input)
  if (snapshot?.complete !== true || !Array.isArray(snapshot.records) || snapshot.count !== snapshot.records.length) throw new TypeError('Incomplete snapshot')
  const artifacts = buildStaticSeoArtifacts(snapshot.records, config)
  const target = resolve(output)
  // Reserve the new output directory atomically. Never overwrite an existing
  // output, even when another build starts at the same time. Offline consumers
  // must use the output only after this function resolves successfully.
  try { await mkdir(target, { mode: 0o700 }) }
  catch (error) { if (error.code === 'EEXIST') throw new Error('Output already exists; use a new directory', { cause: error }); throw error }
  try {
    for (const [path, content] of artifacts) {
      const dest = join(target, path)
      await mkdir(dirname(dest), { recursive: true })
      await writeFile(dest, content, { flag: 'wx' })
    }
  } catch (error) {
    await rm(target, { recursive: true, force: true })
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
