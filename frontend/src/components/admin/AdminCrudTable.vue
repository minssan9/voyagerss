<template>
  <q-card flat bordered>
    <q-table
      :rows="rows"
      :columns="tableColumns"
      :row-key="rowKey"
      :filter="search"
      :loading="loading"
      :pagination="{ rowsPerPage: 20 }"
      flat
      dense
      :no-data-label="t('adminCrud.noData')"
    >
      <template #top-left>
        <q-input v-model="search" outlined dense clearable :placeholder="t('common.search')" :aria-label="t('common.search')">
          <template #prepend><q-icon name="search" size="16px" /></template>
        </q-input>
      </template>
      <template #top-right>
        <q-btn flat dense round icon="refresh" :aria-label="t('common.refresh')" class="q-mr-sm" @click="load" />
        <q-btn v-if="!readOnly" color="primary" unelevated no-caps dense icon="add" :label="t('common.add')" data-testid="admin-crud-add" @click="open()" />
      </template>
      <template #body-cell="cell">
        <q-td :props="cell">
          <span class="admin-crud__cell">{{ display(cell.value) }}</span>
        </q-td>
      </template>
      <template #body-cell-actions="cell">
        <q-td :props="cell" class="no-wrap">
          <slot name="row-actions" :row="cell.row" />
          <q-btn flat dense round icon="edit" color="primary" :aria-label="t('common.edit')" @click="open(cell.row)" />
          <q-btn
            flat dense round icon="delete" color="negative" :aria-label="t('common.delete')"
            :disable="canDelete ? !canDelete(cell.row) : false"
            @click="confirmDelete(cell.row)"
          />
        </q-td>
      </template>
    </q-table>

    <q-dialog v-model="dialog" :maximized="$q.screen.lt.sm" persistent>
      <q-card class="dialog-card small">
        <q-card-section class="dialog-title">
          <div class="text-h6">{{ editing ? t('common.edit') : t('common.add') }}</div>
          <q-btn icon="close" flat round dense :aria-label="t('common.close')" v-close-popup />
        </q-card-section>
        <q-card-section class="dialog-content">
          <div class="dialog-form">
            <div v-if="basicFields.length > 0" class="dialog-section">
              <div class="dialog-section__header">
                <q-icon name="edit_note" size="18px" color="primary" />
                <span class="dialog-section__title">{{ t('events.basicInfo') }}</span>
              </div>
              <div class="dialog-section__body">
                <template v-for="field in basicFields" :key="field.name">
                  <q-select
                    v-if="field.options"
                    v-model="form[field.name]"
                    :options="field.options"
                    :label="fieldLabel(field)"
                    outlined dense stack-label
                  />
                  <q-input
                    v-else
                    v-model="form[field.name]"
                    :type="inputType(field)"
                    :label="fieldLabel(field)"
                    :hint="field.hint"
                    :autocomplete="field.type === 'password' ? 'new-password' : 'off'"
                    :step="field.type === 'float' ? 'any' : undefined"
                    outlined dense stack-label
                  />
                </template>
              </div>
            </div>

            <div v-if="detailFields.length > 0" class="dialog-section">
              <div class="dialog-section__header">
                <q-icon name="tune" size="18px" color="primary" />
                <span class="dialog-section__title">{{ t('adminCrud.detailOptions') }}</span>
              </div>
              <div class="dialog-section__body">
                <template v-for="field in detailFields" :key="field.name">
                  <q-toggle
                    v-if="field.type === 'bool'"
                    v-model="form[field.name]"
                    :label="field.label ?? field.name"
                    :toggle-indeterminate="false"
                  />
                  <q-input
                    v-else
                    v-model="form[field.name]"
                    :type="inputType(field)"
                    :label="fieldLabel(field)"
                    :hint="field.hint"
                    :rows="field.type === 'text' ? 6 : undefined"
                    outlined dense stack-label
                  />
                </template>
              </div>
            </div>
          </div>
        </q-card-section>
        <q-card-actions class="dialog-actions">
          <q-btn flat no-caps :label="t('common.cancel')" color="grey-7" @click="dialog = false" />
          <q-btn color="primary" unelevated no-caps :label="t('common.save')" :loading="saving" data-testid="admin-crud-save" @click="save" />
        </q-card-actions>
      </q-card>
    </q-dialog>
  </q-card>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useQuasar } from 'quasar'
import { useI18n } from 'vue-i18n'
import type { AdminCrudApi, AdminField } from '@/api/system/api-admin'
import { formFields, formPayload, initialForm } from './admin-form'

const props = withDefaults(defineProps<{
  api: AdminCrudApi<any>
  fields: AdminField[] | ((row?: any) => AdminField[])
  columns: { name: string; label?: string }[]
  rowKey?: string
  deleteLabel?: string
  canDelete?: (row: any) => boolean
  readOnly?: boolean
}>(), { rowKey: 'id' })

const $q = useQuasar()
const { t } = useI18n()
const rows = ref<any[]>([])
const loading = ref(false)
const saving = ref(false)
const search = ref('')
const dialog = ref(false)
const editing = ref<any>(null)
const form = ref<Record<string, any>>({})

const activeFields = computed(() => (typeof props.fields === 'function' ? props.fields(editing.value ?? undefined) : props.fields))
const visibleFields = computed(() => formFields(activeFields.value, Boolean(editing.value)))
const basicFields = computed(() => visibleFields.value.filter((f) => f.type !== 'bool' && f.type !== 'text'))
const detailFields = computed(() => visibleFields.value.filter((f) => f.type === 'bool' || f.type === 'text'))

const tableColumns = computed(() => [
  ...props.columns.map((col) => ({ name: col.name, label: col.label ?? col.name, field: col.name, align: 'left' as const, sortable: true })),
  ...(props.readOnly ? [] : [{ name: 'actions', label: '', field: 'actions', align: 'right' as const }]),
])

function display(value: unknown) {
  if (Array.isArray(value)) return value.join(', ')
  if (typeof value === 'boolean') return value ? 'Y' : 'N'
  return value ?? ''
}

function fieldLabel(field: AdminField) {
  return `${field.label ?? field.name}${field.required ? ' *' : ''}`
}

function inputType(field: AdminField) {
  return ({ text: 'textarea', int: 'number', float: 'number', date: 'datetime-local', password: 'password' } as const)[field.type as string] ?? 'text'
}

function fail(error: any, fallback: string) {
  const message = error?.response?.data?.message
  $q.notify({ type: 'negative', message: Array.isArray(message) ? message.join(', ') : message || fallback })
}

async function load() {
  loading.value = true
  try {
    rows.value = await props.api.list()
  } catch (error) {
    rows.value = []
    fail(error, t('adminCrud.loadFailed'))
  } finally {
    loading.value = false
  }
}

function open(row?: any) {
  editing.value = row ?? null
  form.value = initialForm(activeFields.value, row)
  dialog.value = true
}

async function save() {
  const missing = visibleFields.value.find((field) => field.required && (form.value[field.name] === '' || form.value[field.name] == null))
  if (missing) {
    $q.notify({ type: 'warning', message: t('adminCrud.requiredField', { field: missing.label ?? missing.name }) })
    return
  }
  saving.value = true
  try {
    const payload = formPayload(activeFields.value, form.value, Boolean(editing.value))
    if (editing.value) await props.api.update(editing.value[props.rowKey], payload)
    else await props.api.create(payload)
    dialog.value = false
    $q.notify({ type: 'positive', message: t('adminCrud.saved') })
    await load()
  } catch (error) {
    fail(error, t('adminCrud.saveFailed'))
  } finally {
    saving.value = false
  }
}

function confirmDelete(row: any) {
  $q.dialog({
    title: t('common.delete'),
    message: t('adminCrud.deleteConfirm', { item: row[props.deleteLabel ?? props.rowKey] ?? row[props.rowKey] }),
    cancel: { flat: true, label: t('common.cancel') },
    ok: { color: 'negative', label: t('common.delete') },
  }).onOk(async () => {
    try {
      await props.api.remove(row[props.rowKey])
      $q.notify({ type: 'positive', message: t('adminCrud.deleted') })
      await load()
    } catch (error) {
      fail(error, t('adminCrud.deleteFailed'))
    }
  })
}

watch(() => props.api, load, { immediate: true })
</script>
