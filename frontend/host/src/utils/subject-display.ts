import type { RbacSubjectDisplay } from '@/api/rbac/api-rbac'

export function subjectRowLabel(display: RbacSubjectDisplay | null | undefined, subjectId: string): string {
  if (display?.label) return display.label
  return subjectId
}

export function subjectRevokeLabel(display: RbacSubjectDisplay | null | undefined, subjectId: string): string {
  return subjectRowLabel(display, subjectId)
}