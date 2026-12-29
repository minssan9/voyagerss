<template>
  <q-dialog v-model="isOpen" :maximized="$q.screen.lt.sm" persistent>
    <q-card class="dialog-card medium">
      <q-card-section class="dialog-title">
        <div class="text-h6">
          {{ mode === 'add' ? t('team.shop.addShop') : t('team.shop.editShop') }}
        </div>
        <q-btn icon="close" flat round dense :aria-label="t('common.close')" v-close-popup />
      </q-card-section>

      <q-card-section class="dialog-content">
        <q-form id="shop-crud-form" @submit.prevent="onSubmit" class="dialog-form">
          <!-- Section 1: Basic Info -->
          <div class="dialog-section">
            <div class="dialog-section__header">
              <q-icon name="store" size="18px" color="primary" />
              <span class="dialog-section__title">{{ t('events.basicInfo') }}</span>
            </div>
            <div class="dialog-section__body q-gutter-y-sm">
              <q-input
                v-model="form.name"
                :label="`${t('team.shop.shopName')} *`"
                outlined
                :rules="[val => !!val?.trim() || t('validation.required')]"
              />
              <div class="row q-col-gutter-sm">
                <div class="col-12 col-sm-6">
                  <q-input
                    v-model="form.district"
                    :label="t('team.shop.district')"
                    outlined
                  />
                </div>
                <div class="col-12 col-sm-6">
                  <q-select
                    v-model="form.status"
                    :options="statusOptions"
                    :label="t('team.shop.status')"
                    outlined
                    emit-value
                    map-options
                  />
                </div>
              </div>
            </div>
          </div>

          <!-- Section 2: Location & Contact -->
          <div class="dialog-section">
            <div class="dialog-section__header">
              <q-icon name="place" size="18px" color="primary" />
              <span class="dialog-section__title">{{ t('team.shop.locationAndContact') }}</span>
            </div>
            <div class="dialog-section__body q-gutter-y-sm">
              <q-input
                v-model="form.address"
                :label="t('team.shop.address')"
                outlined
              />
              <div class="row q-col-gutter-sm">
                <div class="col-12 col-sm-6">
                  <q-input
                    v-model="form.phone"
                    :label="t('team.shop.phone')"
                    type="tel"
                    outlined
                  />
                </div>
                <div class="col-12 col-sm-6">
                  <q-input
                    v-model.number="form.capacity"
                    :label="t('team.shop.capacity')"
                    type="number"
                    inputmode="numeric"
                    min="0"
                    outlined
                  />
                </div>
              </div>
            </div>
          </div>

          <!-- Section 3: Linked Teams (N:N) -->
          <div v-if="teamOptions.length > 0" class="dialog-section">
            <div class="dialog-section__header">
              <q-icon name="groups" size="18px" color="primary" />
              <span class="dialog-section__title">{{ t('team.shop.linkedTeams') }}</span>
            </div>
            <div class="dialog-section__body">
              <q-select
                v-model="form.teamIds"
                :options="teamOptions"
                :label="t('team.shop.selectTeams')"
                :hint="t('team.shop.linkedTeamsHint')"
                outlined
                multiple
                use-chips
                emit-value
                map-options
              />
            </div>
          </div>
        </q-form>
      </q-card-section>

      <q-card-actions class="dialog-actions">
        <q-btn flat no-caps :label="t('common.cancel')" color="grey-7" v-close-popup />
        <q-btn
          type="submit"
          form="shop-crud-form"
          unelevated
          no-caps
          color="primary"
          :label="mode === 'add' ? t('common.submit') : t('common.save')"
          :loading="isSubmitting"
        />
      </q-card-actions>
    </q-card>
  </q-dialog>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useQuasar } from 'quasar'
import { useI18n } from 'vue-i18n'
import type { Shop } from '@/modules/workschd/api/api-team-shop'

const props = defineProps<{
  mode: 'add' | 'edit'
  shop?: Shop | null
  teams?: Array<{ id?: number; name?: string }>
  defaultTeamIds?: number[]
  isSubmitting?: boolean
}>()

const emit = defineEmits<{
  (e: 'submit', payload: Shop): void
}>()

const isOpen = defineModel<boolean>({ default: false })
const $q = useQuasar()
const { t } = useI18n()

const form = ref<Shop>({
  name: '',
  district: '',
  address: '',
  phone: '',
  capacity: null,
  status: 'ACTIVE',
  teamIds: [],
})

const statusOptions = computed(() => [
  { label: t('team.shop.statusActive'), value: 'ACTIVE' },
  { label: t('team.shop.statusInactive'), value: 'INACTIVE' },
])

const teamOptions = computed(() =>
  (props.teams || [])
    .filter((team): team is { id: number; name?: string } => Boolean(team.id))
    .map((team) => ({
      label: team.name || `#${team.id}`,
      value: team.id,
    }))
)

function syncForm() {
  if (props.mode === 'edit' && props.shop) {
    const existingTeamIds = Array.isArray(props.shop.teamIds)
      ? [...props.shop.teamIds]
      : (props.shop.teamId ? [props.shop.teamId] : [])
    form.value = {
      id: props.shop.id,
      name: props.shop.name || '',
      district: props.shop.district || props.shop.region || '',
      address: props.shop.address || '',
      phone: props.shop.phone || '',
      capacity: props.shop.capacity ?? null,
      status: props.shop.status || 'ACTIVE',
      teamIds: existingTeamIds,
    }
  } else {
    form.value = {
      name: '',
      district: '',
      address: '',
      phone: '',
      capacity: null,
      status: 'ACTIVE',
      teamIds: [...(props.defaultTeamIds || [])],
    }
  }
}

watch(isOpen, (open) => {
  if (open) syncForm()
})

watch(() => props.shop, () => {
  if (isOpen.value) syncForm()
})

function onSubmit() {
  if (!form.value.name?.trim()) return
  emit('submit', {
    ...form.value,
    name: form.value.name.trim(),
    district: form.value.district?.trim() || null,
    address: form.value.address?.trim() || null,
    phone: form.value.phone?.trim() || null,
    teamIds: Array.from(new Set((form.value.teamIds || []).map(Number).filter((n) => n > 0))),
  })
}
</script>
