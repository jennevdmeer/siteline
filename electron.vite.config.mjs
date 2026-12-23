import { resolve } from 'node:path'
import { defineConfig } from 'electron-vite'
import vue from '@vitejs/plugin-vue'
import tailwindcss from '@tailwindcss/vite'
import { faIcons } from './build/faIcons.mjs'

const devConnect = {
    name: 'dev-connect-src',
    apply: 'serve',
    transformIndexHtml(html) {
        return html.replace("connect-src 'self'", "connect-src 'self' ws://localhost:*")
    },
}

export default defineConfig({
    main: {},
    preload: {},
    renderer: {
        resolve: {
            alias: {
                '@': resolve(import.meta.dirname, 'src/renderer/src'),
            },
        },
        plugins: [vue(), tailwindcss(), faIcons(import.meta.dirname), devConnect],
    },
})
