/// <reference types="vite/client" />

declare module 'workschd/manifest' {
  import type { RemoteManifest } from './workschd-manifest'
  const manifest: RemoteManifest
  export function getManifest(): RemoteManifest
  export default manifest
}
