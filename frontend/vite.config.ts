import { fileURLToPath, URL } from 'node:url'
import path from 'node:path'

import { defineConfig, loadEnv } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'
import viteCompression from 'vite-plugin-compression';
import vue from '@vitejs/plugin-vue'
import Components from 'unplugin-vue-components/vite';
import { visualizer } from 'rollup-plugin-visualizer';
import { quasar, transformAssetUrls } from '@quasar/vite-plugin'
import basicSsl from '@vitejs/plugin-basic-ssl'

// https://vitejs.dev/config/
export default defineConfig(({ mode }) => {
  // Load env file based on `mode` in the current working directory.
  // Set the third parameter to '' to load all env regardless of the `VITE_` prefix.
  // Load env file based on `mode` in the current working directory.
  // Set the third parameter to '' to load all env regardless of the `VITE_` prefix.
  const env = loadEnv(mode, path.resolve(process.cwd(), '../'), '')
  const backendTarget = `http://127.0.0.1:${env.BACKEND_PORT || '9002'}`
  // 브라우저 웹캠(getUserMedia)은 https 또는 localhost 에서만 동작한다.
  // LAN IP / local.voyagerss.com 으로 dev 서버에 접속해 웹캠을 쓰려면 FRONTEND_HTTPS=true
  const devHttps = ['1', 'true'].includes(String(env.FRONTEND_HTTPS || '').toLowerCase())

  return {
    plugins: [
      ...(devHttps ? [basicSsl()] : []),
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
          // One worker per scope: push handlers must live in the generated worker.
          importScripts: ['push-sw.js'],
          globPatterns: ['**/*.{ts,js,css,html,ico,png,svg}'],
          // API responses opened in a tab (e.g. FAA chart PDFs) must not be answered with the SPA shell.
          navigateFallbackDenylist: [/^\/api\//],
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
      // @quasar/plugin-vite options list:
      // https://github.com/quasarframework/quasar/blob/dev/vite-plugin/index.d.ts
      quasar({
        sassVariables: '@/assets/sass/quasar-variables.sass'
      }),
      Components({
        resolvers: []
      }),
      visualizer({
        filename: 'dist/bundle-analyzer-report.html', // Output file name
        gzipSize: true, // Show gzip size
        brotliSize: true, // Show brotli size
      })
    ],
    build: {
      outDir: 'dist',
      emptyOutDir: true,
      rollupOptions: {
        output: {
          // 자바스크립트 파일을 루트 디렉토리에 배치
          entryFileNames: 'assets/[name].[hash].js',
          // 정적 자산(CSS, 이미지 등)을 특정 폴더로 이동
          assetFileNames: 'assets/[name].[hash].[ext]',
          // 청크 파일의 이름 패턴을 지정
          chunkFileNames: 'assets/[name].[hash].js',
          manualChunks(id) {
            if (!id.includes('node_modules')) return undefined
            if (id.includes('ag-grid')) return 'vendor-ag-grid'
            if (id.includes('leaflet')) return 'vendor-leaflet'
            if (id.includes('chart.js') || id.includes('vue-chartjs')) return 'vendor-chart'
            if (id.includes('date-fns')) return 'vendor-date-fns'
            if (id.includes('quasar') || id.includes('@quasar')) return 'vendor-quasar'
            if (id.includes('vue-router') || id.includes('pinia') || id.includes('vue-i18n') || id.includes('/vue/')) {
              return 'vendor-vue'
            }
            return undefined
          },
        }
      }
    },
    server: {
      port: parseInt(env.FRONTEND_PORT || '9003'), // 개발 서버 포트 설정
      open: true, // 브라우저 자동 열기
      host: true, // 0.0.0.0 — allow external/LAN access
      allowedHosts: ['local.voyagerss.com'],
      // https: FRONTEND_HTTPS=true 면 basicSsl 플러그인이 self-signed 인증서로 켠다
      cors: true, // CORS 활성화
      proxy: {
        // API 프록시 — browser → FE :9003 → BE :9002 (no direct backend calls)
        '/api': {
          target: backendTarget,
          changeOrigin: true,
        },
        '/socket.io': {
          target: backendTarget,
          changeOrigin: true,
          ws: true,
        },
      }
    },
    resolve: {
      alias: {
        '@': fileURLToPath(new URL('./src', import.meta.url))
      }
    },
    envDir: '../',
    test: {
      globals: true,
      environment: 'jsdom',
      setupFiles: './src/test/setup.ts',
      include: ['src/**/*.test.ts', 'src/**/*.spec.ts'],
    },
  }
})
