<template>
  <div v-if="userStore.user.accountId" class="workschd-scope">
    <q-select
      v-model="selectedTeam"
      :options="teamOptions"
      dense
      outlined
      emit-value
      map-options
      :label="t('common.drawer.selectTeam')"
      class="workschd-scope__team"
    />
    <q-btn
      flat
      dense
      no-caps
      :label="t('common.drawer.accountSchedule')"
      :to="{ name: 'AccountSchedule' }"
    />
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { storeToRefs } from 'pinia'
import { useI18n } from 'vue-i18n'
import { useUserStore } from '@/stores/common/store_user'
import { useTeamStore } from '@/modules/workschd/store/store_team'

const { t } = useI18n()
const userStore = useUserStore()
const teamStore = useTeamStore()
const { teamOptions } = storeToRefs(userStore)

const selectedTeam = computed({
  get: () => userStore.user.teamId,
  set: (teamId: number | null) => {
    userStore.setTeam(teamId)
    void teamStore.setTeam(teamId)
  }
})
</script>
