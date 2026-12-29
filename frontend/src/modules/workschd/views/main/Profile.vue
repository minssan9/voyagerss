<template>
  <q-page padding data-testid="profile-page">
    <div class="row justify-center">
      <div class="col-12 col-md-8 col-lg-6">
        <!-- Page Header -->
        <div class="q-mb-lg">
          <h4 class="q-my-none">{{ t('profilePage.title') }}</h4>
          <p class="text-grey-7 q-mb-none">{{ t('profilePage.subtitle') }}</p>
        </div>

        <!-- Profile Information Card -->
        <q-card class="q-mb-md">
          <q-card-section>
            <div class="text-h6 q-mb-md">{{ t('profilePage.profileInfo') }}</div>

            <q-form @submit="updateProfile" class="q-gutter-y-md">
              <q-input
                v-model="profileForm.name"
                :label="t('profilePage.fullName')"
                filled
                :rules="[val => !!val || t('profilePage.validation.nameRequired')]"
              >
                <template v-slot:prepend>
                  <q-icon name="person" />
                </template>
              </q-input>

              <q-input
                v-model="profileForm.phone"
                :label="t('profilePage.phone')"
                filled
                mask="###-####-####"
                :hint="t('profilePage.phoneHint')"
              >
                <template v-slot:prepend>
                  <q-icon name="phone" />
                </template>
              </q-input>

              <q-input
                v-model="user.email"
                :label="t('profilePage.email')"
                filled
                readonly
                disable
                :hint="t('profilePage.emailImmutable')"
              >
                <template v-slot:prepend>
                  <q-icon name="email" />
                </template>
              </q-input>

              <q-input
                v-model="user.role"
                :label="t('profilePage.role')"
                filled
                readonly
                disable
              >
                <template v-slot:prepend>
                  <q-icon name="badge" />
                </template>
              </q-input>

              <div class="row justify-end q-gutter-sm">
                <q-btn
                  :label="t('common.cancel')"
                  color="grey"
                  flat
                  @click="resetProfileForm"
                />
                <q-btn
                  type="submit"
                  :label="t('profilePage.saveChanges')"
                  color="primary"
                  :loading="savingProfile"
                />
              </div>
            </q-form>
          </q-card-section>
        </q-card>

        <!-- Change Password Card -->
        <q-card>
          <q-card-section>
            <div class="text-h6 q-mb-md">{{ t('profilePage.changePassword') }}</div>

            <q-form @submit="changePassword" class="q-gutter-y-md">
              <q-input
                v-model="passwordForm.oldPassword"
                :label="t('profilePage.currentPassword')"
                type="password"
                filled
                :rules="[val => !!val || t('profilePage.validation.currentPasswordRequired')]"
              >
                <template v-slot:prepend>
                  <q-icon name="lock" />
                </template>
              </q-input>

              <q-input
                v-model="passwordForm.newPassword"
                :label="t('profilePage.newPassword')"
                type="password"
                filled
                :rules="[
                  val => !!val || t('profilePage.validation.newPasswordRequired'),
                  val => val.length >= 6 || t('profilePage.validation.passwordMinLength')
                ]"
              >
                <template v-slot:prepend>
                  <q-icon name="lock_reset" />
                </template>
              </q-input>

              <q-input
                v-model="passwordForm.confirmPassword"
                :label="t('profilePage.confirmPassword')"
                type="password"
                filled
                :rules="[
                  val => !!val || t('profilePage.validation.confirmPasswordRequired'),
                  val => val === passwordForm.newPassword || t('profilePage.validation.passwordMismatch')
                ]"
              >
                <template v-slot:prepend>
                  <q-icon name="lock_reset" />
                </template>
              </q-input>

              <div class="row justify-end q-gutter-sm">
                <q-btn
                  :label="t('common.cancel')"
                  color="grey"
                  flat
                  @click="resetPasswordForm"
                />
                <q-btn
                  type="submit"
                  :label="t('profilePage.changePassword')"
                  color="primary"
                  :loading="changingPassword"
                />
              </div>
            </q-form>
          </q-card-section>
        </q-card>

        <!-- Account Statistics Card -->
        <q-card class="q-mt-md">
          <q-card-section>
            <div class="text-h6 q-mb-md">{{ t('profilePage.accountStats') }}</div>

            <div class="row q-col-gutter-md">
              <div class="col-6">
                <q-card flat bordered>
                  <q-card-section class="text-center">
                    <div class="text-h4 text-primary">{{ statistics.totalTasks }}</div>
                    <div class="text-grey-7">{{ t('profilePage.totalTasks') }}</div>
                  </q-card-section>
                </q-card>
              </div>

              <div class="col-6">
                <q-card flat bordered>
                  <q-card-section class="text-center">
                    <div class="text-h4 text-green">{{ statistics.completedTasks }}</div>
                    <div class="text-grey-7">{{ t('profilePage.completed') }}</div>
                  </q-card-section>
                </q-card>
              </div>
            </div>

            <div class="q-mt-sm text-caption text-grey-7">
              {{ t('profilePage.memberSince', { date: formatDate(user.createdAt) }) }}
            </div>
          </q-card-section>
        </q-card>
      </div>
    </div>
  </q-page>
</template>

<script setup lang="ts">
import { ref, onMounted } from 'vue'
import { useQuasar } from 'quasar'
import { useI18n } from 'vue-i18n'
import { useUserStore } from '@/stores/common/store_user'
import apiAccount, { ProfileUpdateData } from '@/modules/workschd/api/api-account'
import apiStatistics from '@/modules/workschd/api/api-statistics'
import { format } from 'date-fns'

const $q = useQuasar()
const { t } = useI18n()
const userStore = useUserStore()

const user = ref({
  accountId: 0,
  username: '',
  email: '',
  name: '',
  phone: '',
  role: '',
  createdAt: new Date()
})

const profileForm = ref<ProfileUpdateData>({
  name: '',
  phone: ''
})

const passwordForm = ref({
  oldPassword: '',
  newPassword: '',
  confirmPassword: ''
})

const statistics = ref({
  totalTasks: 0,
  completedTasks: 0
})

const savingProfile = ref(false)
const changingPassword = ref(false)

const loadProfile = async () => {
  try {
    const accountId = userStore.user.id
    if (!accountId) {
      $q.notify({
        type: 'negative',
        message: t('profilePage.notify.notLoggedIn'),
        position: 'top'
      })
      return
    }

    const response = await apiAccount.getAccount(accountId)
    user.value = {
      ...response.data,
      createdAt: new Date(response.data.createdAt || Date.now())
    }

    profileForm.value = {
      name: user.value.name || '',
      phone: user.value.phone || ''
    }

    if (user.value.role === 'HELPER') {
      const statsResponse = await apiStatistics.getWorkerStatistics(accountId)
      statistics.value = {
        totalTasks: statsResponse.data.totalTasksAssigned,
        completedTasks: statsResponse.data.completedTasks
      }
    }
  } catch (error: any) {
    console.error('Failed to load profile:', error)
    $q.notify({
      type: 'negative',
      message: t('profilePage.notify.loadFailed'),
      caption: error.response?.data?.message || error.message,
      position: 'top'
    })
  }
}

const updateProfile = async () => {
  savingProfile.value = true
  try {
    const response = await apiAccount.updateProfile(profileForm.value)
    user.value = {
      ...user.value,
      ...response.data
    }

    userStore.updateUser({
      name: response.data.name,
      phone: response.data.phone
    })

    $q.notify({
      type: 'positive',
      message: t('profilePage.notify.updateSuccess'),
      position: 'top'
    })
  } catch (error: any) {
    console.error('Failed to update profile:', error)
    $q.notify({
      type: 'negative',
      message: t('profilePage.notify.updateFailed'),
      caption: error.response?.data?.message || error.message,
      position: 'top'
    })
  } finally {
    savingProfile.value = false
  }
}

const changePassword = async () => {
  changingPassword.value = true
  try {
    await apiAccount.changePassword({
      oldPassword: passwordForm.value.oldPassword,
      newPassword: passwordForm.value.newPassword
    })

    $q.notify({
      type: 'positive',
      message: t('profilePage.notify.passwordSuccess'),
      position: 'top'
    })

    resetPasswordForm()
  } catch (error: any) {
    console.error('Failed to change password:', error)
    $q.notify({
      type: 'negative',
      message: t('profilePage.notify.passwordFailed'),
      caption: error.response?.data?.message || error.message,
      position: 'top'
    })
  } finally {
    changingPassword.value = false
  }
}

const resetProfileForm = () => {
  profileForm.value = {
    name: user.value.name || '',
    phone: user.value.phone || ''
  }
}

const resetPasswordForm = () => {
  passwordForm.value = {
    oldPassword: '',
    newPassword: '',
    confirmPassword: ''
  }
}

const formatDate = (date: Date): string => {
  return format(date, 'yyyy-MM-dd')
}

onMounted(() => {
  loadProfile()
})
</script>
