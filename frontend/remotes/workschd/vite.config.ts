import { fileURLToPath, URL } from 'node:url'
import path from 'node:path'

import { defineConfig, loadEnv } from 'vite'
import { federation } from '@module-federation/vite'
import vue from '@vitejs/plugin-vue'
import { quasar, transformAssetUrls } from '@quasar/vite-plugin'
import { sharedSingletons } from '../../federation.shared'

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, path.resolve(process.cwd(), '../../../'), '')
  const isTest = Boolean(process.env.VITEST)
  const hostPort = env.FRONTEND_PORT || '9003'

  return {
    base: '/remotes/workschd/',
    plugins: [
      vue({
        template: { transformAssetUrls }
      }),
      quasar({
        sassVariables: fileURLToPath(new URL('./src/assets/sass/quasar-variables.sass', import.meta.url))
      }),
      ...(isTest ? [] : [federation({
        name: 'workschd',
        filename: 'remoteEntry.js',
        manifest: true,
        exposes: {
          './manifest': './src/manifest.ts',
        },
        remotes: {
          host: {
            type: 'module',
            name: 'host',
            entry: '/mf-manifest.json',
          },
        },
        shared: sharedSingletons,
        dts: false,
      })]),
    ],
    build: {
      target: 'chrome89',
      outDir: 'dist',
      emptyOutDir: true,
    },
    server: {
      port: parseInt(env.WORKSCHD_REMOTE_PORT || '9013'),
      strictPort: true,
      host: true,
      cors: true,
      origin: `http://localhost:${hostPort}`,
    },
    resolve: {
      alias: {
        '@': fileURLToPath(new URL('./src', import.meta.url)),
        ...(isTest ? {
          'host/ui': fileURLToPath(new URL('./src/federation/host-ui.ts', import.meta.url)),
          'host/platform': fileURLToPath(new URL('./src/federation/host-platform.ts', import.meta.url)),
        } : {}),
      }
    },
    envDir: '../../../',
    test: {
      globals: true,
      environment: 'jsdom',
      setupFiles: './src/test/setup.ts',
      include: ['src/**/*.test.ts', 'src/**/*.spec.ts'],
    },
  }
})
