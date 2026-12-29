import type { Task } from '@/types/workschd/task'

export function withPlaceNames(task: Task): Task {
  const row = task as Task & { shop?: { name?: string }; team?: { name?: string } }
  return {
    ...row,
    shopName: row.shopName || row.shop?.name,
    teamName: row.teamName || row.team?.name,
  }
}