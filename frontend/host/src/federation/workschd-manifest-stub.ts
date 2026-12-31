import type { RemoteManifest } from './workschd-manifest'

export function getManifest(): RemoteManifest {
  return {
    id: 'workschd',
    requiredModule: 'workschd',
    routes: [],
    menuTree: [],
  }
}

export default getManifest()
