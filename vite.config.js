import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { readBundledKhmerVersion } from './src/features/proofreading/build/readDictionaryVersion.mjs'

const buildVersion = `${Date.now()}`
const khmerDictionaryVersion = readBundledKhmerVersion(
  new URL('./src/features/proofreading/khmer/generated/khmer-data.json', import.meta.url),
)

function appVersionPlugin() {
  return {
    name: 'shadow-app-version',
    generateBundle() {
      this.emitFile({
        type: 'asset',
        fileName: 'app-version.json',
        source: JSON.stringify({ version: buildVersion }),
      })
    },
  }
}

export default defineConfig({
  plugins: [react(), appVersionPlugin()],
  optimizeDeps: {
    exclude: ['@jsquash/webp'],
  },
  // The dictionary module workers use dynamic imports of local assets/WASM.
  // ES output supports code splitting; retain separate lazy worker chunks.
  worker: { format: 'es' },
  define: {
    __APP_BUILD_VERSION__: JSON.stringify(buildVersion),
    __SHADOW_KHMER_DICTIONARY_VERSION__: JSON.stringify(khmerDictionaryVersion),
  },
})
