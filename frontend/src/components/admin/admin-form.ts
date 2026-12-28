import type { AdminField } from '@/api/system/api-admin'

export function formFields(fields: AdminField[], editing: boolean): AdminField[] {
  return fields
    .filter((field) => (editing ? !field.createOnly : !field.updateOnly))
    .map((field) => (editing && field.type === 'password' && field.required
      ? { ...field, required: false, hint: field.hint ?? '바꿀 때만 입력하세요' }
      : field))
}

function toLocalInput(value: string): string {
  const date = new Date(value)
  return new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 16)
}

export function initialForm(fields: AdminField[], row?: Record<string, any>): Record<string, any> {
  const form: Record<string, any> = {}
  for (const field of formFields(fields, Boolean(row))) {
    const value = row?.[field.name]
    if (field.type === 'password') form[field.name] = ''
    else if (field.type === 'bool') form[field.name] = value ?? null
    else if (field.type === 'date' && value) form[field.name] = toLocalInput(value)
    else form[field.name] = value ?? ''
  }
  return form
}

export function formPayload(fields: AdminField[], form: Record<string, any>, editing: boolean): Record<string, unknown> {
  const payload: Record<string, unknown> = {}
  for (const field of formFields(fields, editing)) {
    const value = form[field.name]
    const empty = value === '' || value === null || value === undefined
    if (empty && (!editing || field.type === 'password' || field.type === 'bool')) continue
    if (empty) payload[field.name] = null
    else if (field.type === 'int' || field.type === 'float') payload[field.name] = Number(value)
    else if (field.type === 'date') payload[field.name] = new Date(value).toISOString()
    else payload[field.name] = value
  }
  return payload
}
