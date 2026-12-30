import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// GitHub Pages serves the site from /Meridian/
/** List the code and fonts so the app can save them all for offline use. */
const parts = { name: 'parts', generateBundle(this: { emitFile: (f: { type: 'asset'; fileName: string; source: string }) => void }, _: unknown, b: Record<string, unknown>) { this.emitFile({ type: 'asset', fileName: 'parts.json', source: JSON.stringify(Object.keys(b).filter((f) => /\.(js|css|woff2)$/.test(f))) }); } };
export default defineConfig(({ command, isPreview }) => ({
  base: command === 'build' || isPreview ? process.env.BASE ?? '/Meridian/' : '/',
  plugins: [parts, react()],
  build: { chunkSizeWarningLimit: 900 },
}))
