import { cpSync, mkdirSync, rmSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const dist = path.join(root, 'dist')

rmSync(dist, { recursive: true, force: true })
mkdirSync(path.join(dist, 'remotes/workschd'), { recursive: true })
cpSync(path.join(root, 'host/dist'), dist, { recursive: true })
cpSync(path.join(root, 'remotes/workschd/dist'), path.join(dist, 'remotes/workschd'), { recursive: true })
