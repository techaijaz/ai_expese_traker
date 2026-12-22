import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'
import { fileURLToPath } from 'url'
import path from 'path'

// Get the current directory equivalent to __dirname
const __dirname = path.dirname(fileURLToPath(import.meta.url))

// Vite Configuration
export default defineConfig({
    plugins: [
        react(),
        VitePWA({
            registerType: 'autoUpdate',
            injectRegister: 'auto',
            workbox: {
                navigateFallbackDenylist: [/^\/api\//, /^\/downloads\//],
            },
            devOptions: {
                enabled: true
            },
            includeAssets: ['favicon.ico', 'apple-touch-icon.png', 'mask-icon.svg'],
            manifest: {
                name: 'Capistat Web',
                short_name: 'Capistat Web',
                description: 'Premium Expense Tracker & Financial Planner',
                theme_color: '#ffffff',
                background_color: '#ffffff',
                display: 'standalone',
                id: '/',
                orientation: 'portrait',
                categories: ['finance', 'productivity'],
                icons: [
                    {
                        src: 'icon-web-192x192.png',
                        sizes: '192x192',
                        type: 'image/png'
                    },
                    {
                        src: 'icon-web-512x512.png',
                        sizes: '512x512',
                        type: 'image/png'
                    },
                    {
                        src: 'icon-web-maskable-512x512.png',
                        sizes: '512x512',
                        type: 'image/png',
                        purpose: 'maskable'
                    }
                ]
            }
        })
    ],
    server: {
        port: 5173,
        strictPort: true,
        open: false,
        proxy: {
            '/api/v1': {
                target: 'http://localhost:8080',
                changeOrigin: true
            }
        }
    },
    test: {
        globals: true,
        environment: 'jsdom',
        setupFiles: './vitest.setup.jsx',
        // Some pages (Recurring, Loans) take 4 to 6 seconds in jsdom when the whole suite runs at once; the default 5 is too tight
        testTimeout: 20000
    },
    resolve: {
        alias: {
            '@': path.resolve(__dirname, './src')
        }
    },
    build: {
        outDir: '../backend/public',
        emptyOutDir: true,
        rollupOptions: {
            output: {
                manualChunks: {
                    vendor: ['react', 'react-dom', 'react-router-dom'],
                    charts: ['recharts'],
                    icons: ['lucide-react'],
                    dayjs: ['dayjs'],
                    i18n: ['i18next', 'react-i18next', 'i18next-browser-languagedetector'],
                    geo: ['country-state-city'],
                    forms: ['react-hook-form', '@hookform/resolvers', 'zod'],
                    redux: ['@reduxjs/toolkit', 'react-redux', 'redux-persist']
                }
            }
        }
    }
})

