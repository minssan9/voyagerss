<template>
  <q-page class="q-pa-lg">
    <h1 class="text-h5 q-mt-none">모듈 구독</h1>
    <p class="text-body2">슈퍼관리자만 모듈 구독을 켜거나 끌 수 있습니다.</p>
    <div class="row q-col-gutter-md items-end q-mb-lg">
      <div class="col-12 col-md-6">
        <q-input v-model="email" outlined label="이메일" />
      </div>
      <div class="col-auto">
        <q-btn color="primary" unelevated no-caps label="조회" :loading="loading" @click="lookup" />
      </div>
    </div>
    <div v-if="userId" class="column q-gutter-sm">
      <div v-for="module in available" :key="module" class="row items-center q-gutter-md">
        <div class="col">{{ module }}</div>
        <q-toggle
          :model-value="modules.includes(module)"
          @update:model-value="(enabled) => setModule(module, enabled)"
        />
      </div>
    </div>
  </q-page>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import { useQuasar } from 'quasar'
import service from '@/api/common/axios-voyagerss'

const $q = useQuasar()
const email = ref('')
const loading = ref(false)
const userId = ref<string | null>(null)
const modules = ref<string[]>([])
const available = ref<string[]>([])

async function lookup() {
  loading.value = true
  try {
    const res = await service.get('/rbac/subscriptions', { params: { email: email.value } })
    userId.value = res.data.data.userId
    modules.value = res.data.data.modules ?? []
    available.value = res.data.data.available ?? []
    if (!userId.value) $q.notify({ type: 'warning', message: '계정을 찾을 수 없습니다.' })
  } catch {
    $q.notify({ type: 'negative', message: '조회에 실패했습니다.' })
  } finally {
    loading.value = false
  }
}

async function setModule(module: string, enabled: boolean) {
  if (!userId.value) return
  try {
    const res = await service.put(`/rbac/subscriptions/${module}`, { userId: userId.value, enabled })
    modules.value = res.data.data.modules ?? []
  } catch {
    $q.notify({ type: 'negative', message: '구독 변경에 실패했습니다.' })
  }
}
</script>
