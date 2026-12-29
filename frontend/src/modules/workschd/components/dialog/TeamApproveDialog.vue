<template>
  <q-dialog v-model="isOpen" :maximized="$q.screen.lt.sm" data-testid="team-approve-dialog">
    <q-card class="dialog-card medium">
      <q-card-section class="dialog-title">
        <div class="text-h6">{{ t('team.manage.approveTitle') }}</div>
        <q-btn icon="close" flat round dense :aria-label="t('common.close')" v-close-popup />
      </q-card-section>

      <q-card-section class="dialog-content">
        <div class="dialog-section">
          <div class="dialog-section__header">
            <q-icon name="how_to_reg" size="18px" color="primary" />
            <span class="dialog-section__title">{{ t('team.manage.grid.pendingRequests') }}</span>
          </div>
          <div class="dialog-section__body">
            <div v-if="!selectedTeam?.joinRequests?.length" class="workschd-empty" data-testid="no-pending-requests">
              <q-icon name="how_to_reg" size="36px" />
              <div>{{ t('team.manage.noPendingRequests') }}</div>
            </div>

            <div v-else class="workschd-mobile-list">
              <div
                v-for="request in selectedTeam.joinRequests"
                :key="request.id"
                class="workschd-mobile-card"
                :data-testid="`join-request-${request.id}`"
              >
                <div class="workschd-mobile-card__header">
                  <div>
                    <h4 class="workschd-mobile-card__title">{{ request.userName || `#${request.userId}` }}</h4>
                    <p class="workschd-mobile-card__subtitle">{{ request.email || '-' }}</p>
                  </div>
                </div>
                <div class="workschd-mobile-card__actions">
                  <q-btn
                    :label="t('team.manage.approve')"
                    color="positive"
                    unelevated
                    no-caps
                    icon="check"
                    :loading="processingId === request.id"
                    data-testid="approve-join-request"
                    @click="handleApprove(request)"
                  />
                  <q-btn
                    :label="t('team.manage.reject')"
                    color="negative"
                    outline
                    no-caps
                    icon="close"
                    :loading="processingId === request.id"
                    data-testid="reject-join-request"
                    @click="handleReject(request)"
                  />
                </div>
              </div>
            </div>
          </div>
        </div>
      </q-card-section>

      <q-card-actions class="dialog-actions">
        <q-btn flat no-caps :label="t('common.close')" color="primary" v-close-popup />
      </q-card-actions>
    </q-card>
  </q-dialog>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import { useQuasar } from 'quasar'
import { useI18n } from 'vue-i18n'
import apiTeam, { TeamDTO as Team, JoinRequest } from '@/modules/workschd/api/api-team'

const $q = useQuasar()
const { t } = useI18n()
const emit = defineEmits(['request-approved', 'request-rejected'])
const isOpen = defineModel<boolean>({ default: false })
const processingId = ref<number | null>(null)

const props = defineProps<{
  selectedTeam: Team | null
}>()

async function handleApprove(request: JoinRequest) {
  if (!props.selectedTeam?.id || !request.id) return
  processingId.value = request.id
  try {
    await apiTeam.approveJoinRequest(props.selectedTeam.id, request.id)
    emit('request-approved', { teamId: props.selectedTeam.id, request })
    $q.notify({ type: 'positive', message: t('team.manage.approveSuccess') })
  } catch {
    $q.notify({ type: 'negative', message: t('team.manage.approveFailed') })
  } finally {
    processingId.value = null
  }
}

async function handleReject(request: JoinRequest) {
  if (!props.selectedTeam?.id || !request.id) return
  processingId.value = request.id
  try {
    await apiTeam.rejectJoinRequest(props.selectedTeam.id, request.id)
    emit('request-rejected', { teamId: props.selectedTeam.id, request })
    $q.notify({ type: 'info', message: t('team.manage.rejectSuccess') })
  } catch {
    $q.notify({ type: 'negative', message: t('team.manage.rejectFailed') })
  } finally {
    processingId.value = null
  }
}
</script>
