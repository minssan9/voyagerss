<template>
  <q-dialog
    v-model="isOpen"
    :maximized="$q.screen.lt.sm"
    persistent
    @hide="resetForm"
  >
    <q-card class="dialog-card medium">
      <q-card-section class="dialog-title">
        <div class="text-h6">
          {{ isEditMode ? t('team.manage.editTeam') : t('team.manage.registerNewTeam') }}
        </div>
        <q-btn icon="close" flat round dense :aria-label="t('common.close')" v-close-popup />
      </q-card-section>

      <q-card-section class="dialog-content">
        <q-form id="team-registration-form" @submit.prevent="onSubmit" class="dialog-form">
          <div class="dialog-section">
            <div class="dialog-section__header">
              <q-icon name="groups" size="18px" color="primary" />
              <span class="dialog-section__title">{{ t('events.basicInfo') }}</span>
            </div>
            <div class="dialog-section__body q-gutter-y-sm">
              <q-input
                v-model="teamForm.name"
                :label="`${t('team.manage.grid.teamName')} *`"
                outlined
                :rules="[val => !!val?.trim() || t('validation.required')]"
              />
              <q-input
                v-model="teamForm.region"
                :label="`${t('team.manage.grid.region')} *`"
                outlined
                :rules="[val => !!val?.trim() || t('validation.required')]"
              />
            </div>
          </div>

          <div class="dialog-section">
            <div class="dialog-section__header">
              <q-icon name="event_repeat" size="18px" color="primary" />
              <span class="dialog-section__title">{{ t('team.manage.grid.scheduleType') }}</span>
            </div>
            <div class="dialog-section__body">
              <q-select
                v-model="teamForm.scheduleType"
                :options="scheduleTypeOptions"
                :label="`${t('team.manage.grid.scheduleType')} *`"
                outlined
                emit-value
                map-options
                :rules="[val => !!val || t('validation.required')]"
              />
            </div>
          </div>
        </q-form>
      </q-card-section>

      <q-card-actions class="dialog-actions">
        <q-btn flat no-caps color="grey-7" :label="t('common.cancel')" v-close-popup />
        <q-btn
          type="submit"
          form="team-registration-form"
          unelevated
          no-caps
          color="primary"
          :label="isEditMode ? t('common.save') : t('team.manage.registerNewTeam')"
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
import apiTeam, { TeamDTO } from '@/modules/workschd/api/api-team'

const props = defineProps<{
  team?: TeamDTO | null
}>()

const emit = defineEmits<{
  (e: 'team-registered', team: TeamDTO): void
  (e: 'team-updated', team: TeamDTO): void
}>()

const isOpen = defineModel<boolean>({ default: false })
const $q = useQuasar()
const { t } = useI18n()
const isSubmitting = ref(false)

const isEditMode = computed(() => Boolean(props.team?.id))

const scheduleTypeOptions = computed(() => [
  { label: t('team.manage.scheduleTypes.weekly'), value: 'Weekly' },
  { label: t('team.manage.scheduleTypes.biweekly'), value: 'Bi-weekly' },
  { label: t('team.manage.scheduleTypes.monthly'), value: 'Monthly' },
  { label: t('team.manage.scheduleTypes.custom'), value: 'Custom' },
])

const teamForm = ref<Partial<TeamDTO>>({
  name: '',
  region: '',
  scheduleType: 'Weekly',
  preferredPlaces: []
})

function syncFormFromProps() {
  if (props.team?.id) {
    teamForm.value = {
      name: props.team.name || '',
      region: props.team.region || '',
      scheduleType: props.team.scheduleType || 'Weekly',
      preferredPlaces: props.team.preferredPlaces || []
    }
  } else {
    resetForm()
  }
}

function resetForm() {
  teamForm.value = {
    name: '',
    region: '',
    scheduleType: 'Weekly',
    preferredPlaces: []
  }
}

watch(isOpen, (open) => {
  if (open) syncFormFromProps()
})

watch(() => props.team, () => {
  if (isOpen.value) syncFormFromProps()
})

async function onSubmit() {
  if (!teamForm.value.name?.trim() || !teamForm.value.region?.trim()) return
  isSubmitting.value = true
  try {
    if (isEditMode.value && props.team?.id) {
      const response = await apiTeam.updateTeam(props.team.id, {
        name: teamForm.value.name.trim(),
        region: teamForm.value.region.trim(),
        scheduleType: teamForm.value.scheduleType,
      })
      emit('team-updated', response.data)
      $q.notify({ type: 'positive', message: t('team.manage.teamUpdated') })
      isOpen.value = false
    } else {
      const response = await apiTeam.registerTeam({
        name: teamForm.value.name.trim(),
        region: teamForm.value.region.trim(),
        scheduleType: teamForm.value.scheduleType,
      })
      emit('team-registered', response.data)
      $q.notify({ type: 'positive', message: t('team.manage.teamRegistered') })
      isOpen.value = false
    }
  } catch (error: any) {
    console.error('Failed to save team:', error)
    $q.notify({
      type: 'negative',
      message: error?.response?.data?.message || (isEditMode.value ? t('team.manage.updateFailed') : t('team.manage.registerFailed'))
    })
  } finally {
    isSubmitting.value = false
  }
}
</script>
