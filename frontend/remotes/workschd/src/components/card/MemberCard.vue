<template>
  <q-card flat bordered class="q-pa-md">
    <div class="row items-center q-col-gutter-md">
      <div class="col-auto">
        <q-avatar size="56px" color="primary" text-color="white">
          <img v-if="member.avatarUrl" :src="member.avatarUrl" :alt="member.name" />
          <span v-else>{{ member.name?.charAt(0) || '?' }}</span>
        </q-avatar>
      </div>
      <div class="col min-width-0">
        <div class="text-h6 q-mb-xs">{{ member.name }}</div>
        <div class="text-subtitle2 q-mb-xs">{{ member.role }}</div>
        <div class="text-caption text-grey-7">{{ member.email || '-' }}</div>
        <div class="q-mt-sm row q-gutter-xs">
          <q-badge v-if="member.team" color="primary">{{ member.team }}</q-badge>
          <q-badge :color="member.status === 'active' ? 'positive' : 'negative'">
            {{ member.status === 'active' ? t('common.active') : t('common.inactive') }}
          </q-badge>
        </div>
        <div class="q-mt-sm text-caption text-grey-6">
          {{ t('team.member.joinedAt') }}: {{ member.joinedAt }}
        </div>
      </div>
    </div>
  </q-card>
</template>

<script setup lang="ts">
import { useI18n } from 'vue-i18n'

const { t } = useI18n()

defineProps<{
  member: {
    id: number
    name: string
    email: string
    role: string
    team: string
    joinedAt: string
    status: string
    avatarUrl?: string
  }
}>()
</script>
