import { fileURLToPath, URL } from 'node:url'
import path from 'node:path'

import { defineConfig, loadEnv } from 'vite'
import { federation } from '@module-federation/vite'
import { VitePWA } from 'vite-plugin-pwa'
import viteCompression from 'vite-plugin-compression';
import vue from '@vitejs/plugin-vue'
import Components from 'unplugin-vue-components/vite';
import { visualizer } from 'rollup-plugin-visualizer';
import { quasar, transformAssetUrls } from '@quasar/vite-plugin'
import { sharedSingletons } from '../federation.shared'

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, path.resolve(process.cwd(), '../../'), '')
  const backendTarget = `http://127.0.0.1:${env.BACKEND_PORT || '9002'}`
  const remoteTarget = `http://127.0.0.1:${env.WORKSCHD_REMOTE_PORT || '9013'}`
  const isTest = Boolean(process.env.VITEST)

  return {
    plugins: [
      vue({
        template: { transformAssetUrls }
      }),
      viteCompression({
        ext: '.gz',
        algorithm: 'gzip',
        deleteOriginFile: false,
      }),
      VitePWA({
        srcDir: "/",
        filename: "service-worker.js",
        registerType: 'autoUpdate',
        devOptions: {
          enabled: true,
          type: 'module',
          navigateFallback: 'index.html',
        },
        workbox: {
          importScripts: ['push-sw.js'],
          globPatterns: ['**/*.{ts,js,css,html,ico,png,svg}'],
          navigateFallbackDenylist: [/^\/api\//, /^\/remotes\//],
          maximumFileSizeToCacheInBytes: 10000000,
          disableDevLogs: true,
          sourcemap: true,
        },
        includeAssets: ['favicon.ico', 'icon-192x192.png', 'icon-512x512.png'],
        manifest: {
          name: 'Voyagerss',
          short_name: 'Voyagerss',
          description: 'Voyagerss — 일정·재무·항공·자동 PR을 하나의 플랫폼에서 관리하세요.',
          theme_color: '#ffffff',
          icons: [
            {
              src: 'icon-192x192.png',
              sizes: '192x192',
              type: 'image/png'
            },
            {
              src: 'icon-512x512.png',
              sizes: '512x512',
              type: 'image/png'
            },
            {
              src: 'icon-512x512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'any maskable'
            }
          ]
        }
      }),
      quasar({
        sassVariables: '@/assets/sass/quasar-variables.sass'
      }),
      Components({
        resolvers: []
      }),
      visualizer({
        filename: 'dist/bundle-analyzer-report.html',
        gzipSize: true,
        brotliSize: true,
      }),
      ...(isTest ? [] : [federation({
        name: 'host',
        filename: 'remoteEntry.js',
        manifest: true,
        exposes: {
          './ui': './src/federation/host-ui.ts',
          './platform': './src/federation/host-platform.ts',
        },
        remotes: {
          workschd: {
            type: 'module',
            name: 'workschd',
            entry: '/remotes/workschd/mf-manifest.json',
          },
        },
        shared: sharedSingletons,
        dts: false,
        dev: { remoteHmr: true },
      })]),
    ],
    build: {
      target: 'chrome89',
      outDir: 'dist',
      emptyOutDir: true,
      rollupOptions: {
        output: {
          entryFileNames: 'assets/[name].[hash].js',
          assetFileNames: 'assets/[name].[hash].[ext]',
          chunkFileNames: 'assets/[name].[hash].js',
        }
      }
    },
    server: {
      port: parseInt(env.FRONTEND_PORT || '9003'),
      strictPort: true,
      open: false,
      host: true,
      allowedHosts: ['local.voyagerss.com'],
      cors: true,
      origin: `http://localhost:${env.FRONTEND_PORT || '9003'}`,
      proxy: {
        '/api': {
          target: backendTarget,
          changeOrigin: true,
        },
        '/socket.io': {
          target: backendTarget,
          changeOrigin: true,
          ws: true,
        },
        '/remotes/workschd': {
          target: remoteTarget,
          changeOrigin: true,
          ws: true,
        },
      }
    },
    resolve: {
      alias: {
        '@': fileURLToPath(new URL('./src', import.meta.url)),
        ...(isTest ? {
          'workschd/manifest': fileURLToPath(new URL('./src/federation/workschd-manifest-stub.ts', import.meta.url)),
        } : {}),
      }
    },
    envDir: '../../',
    test: {
      globals: true,
      environment: 'jsdom',
      setupFiles: './src/test/setup.ts',
      include: ['src/**/*.test.ts', 'src/**/*.spec.ts'],
    },
  }
})
