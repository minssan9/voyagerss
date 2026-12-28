<template>
  <q-page class="q-pa-md q-pa-md-lg user-permission-page" style="max-width: 720px">
    <h1 class="text-h5 q-mt-none">사용자별 모듈 권한</h1>
    <p class="text-body2">슈퍼관리자만 사용자별 모듈 구독과 모듈_권한을 바꿀 수 있습니다.</p>
    <div class="row q-col-gutter-md items-end q-mb-lg">
      <div class="col-12 col-md-6">
        <q-input v-model="email" outlined label="이메일" @keyup.enter="lookup" />
      </div>
      <div class="col-auto">
        <q-btn color="primary" unelevated no-caps label="조회" :loading="loading" @click="lookup" />
      </div>
    </div>
    <div v-if="userId" class="column q-gutter-lg">
      <section>
        <h2 class="text-subtitle1">모듈 구독</h2>
        <div v-for="module in available" :key="module" class="row items-center q-gutter-md">
          <div class="col">{{ module }}</div>
          <q-toggle
            :aria-label="module"
            :model-value="modules.includes(module)"
            @update:model-value="(enabled) => setModule(module, enabled)"
          />
        </div>
      </section>
      <section>
        <h2 class="text-subtitle1">모듈_권한</h2>
        <div v-for="permission in availablePermissions" :key="permission" class="row items-center q-gutter-md">
          <div class="col">{{ permission }}</div>
          <q-toggle
            :disable="permission === 'platform_subscription' || permission === 'platform_user_permission'"
            :aria-label="permission"
            :model-value="permissions.includes(permission)"
            @update:model-value="(enabled) => setPermission(permission, enabled)"
          />
        </div>
      </section>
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
const permissions = ref<string[]>([])
const availablePermissions = ref<string[]>([])

function applyProfile(data: any) {
  userId.value = data.userId
  modules.value = data.modules ?? []
  available.value = data.available ?? []
  permissions.value = data.permissions ?? []
  availablePermissions.value = data.availablePermissions ?? []
}

async function lookup() {
  loading.value = true
  try {
    const res = await service.get('/rbac/user-permissions', { params: { email: email.value } })
    applyProfile(res.data.data)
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
    await service.put(`/rbac/subscriptions/${module}`, { userId: userId.value, enabled })
    await lookup()
  } catch {
    $q.notify({ type: 'negative', message: '구독 변경에 실패했습니다.' })
  }
}

async function setPermission(permission: string, enabled: boolean) {
  if (!userId.value) return
  const next = enabled
    ? [...new Set([...permissions.value, permission])]
    : permissions.value.filter((code) => code !== permission)
  try {
    const res = await service.put('/rbac/user-permissions', { userId: userId.value, permissions: next })
    applyProfile(res.data.data)
  } catch {
    $q.notify({ type: 'negative', message: '권한 변경에 실패했습니다.' })
  }
}
</script>
