<script setup lang="ts">
import { ref, onMounted } from 'vue'
import { useQuasar } from 'quasar'
import { useI18n } from 'vue-i18n'
import apiUser from '@/api/account/api-user'

const $q = useQuasar()
const { t } = useI18n()
const userProfile = ref(null)

const fetchUserProfile = async () => {
  try {
    const { data } = await apiUser.getCurrentUser()
    userProfile.value = data
  } catch (error) {
    $q.notify({
      type: 'negative',
      message: t('profilePage.notify.loadFailed')
    })
  }
}

onMounted(fetchUserProfile)
</script>
