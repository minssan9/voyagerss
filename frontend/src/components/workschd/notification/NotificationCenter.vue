<template>
  <q-btn-dropdown
    flat
    dense
    icon="notifications"
    :label="unreadCount > 0 ? unreadCount.toString() : ''"
    :color="unreadCount > 0 ? 'red' : 'grey'"
    content-class="notification-dropdown"
  >
    <template v-slot:label>
      <q-badge
        v-if="unreadCount > 0"
        color="red"
        floating
        :label="unreadCount > 99 ? '99+' : unreadCount"
      />
    </template>

    <q-card style="min-width: 350px; max-width: 450px; max-height: 500px">
      <!-- Header -->
      <q-card-section class="row items-center q-pb-none">
        <div class="text-h6">{{ t('notification.title') }}</div>
        <q-space />
        <q-btn
          v-if="unreadCount > 0"
          flat
          dense
          size="sm"
          :label="t('notification.markAllRead')"
          color="primary"
          @click="markAllAsRead"
        />
      </q-card-section>

      <q-separator />

      <!-- Notification List -->
      <q-scroll-area style="max-height: 400px">
        <q-list separator>
          <q-item
            v-if="notifications.length === 0"
            class="text-center text-grey"
          >
            <q-item-section>{{ t('notification.empty') }}</q-item-section>
          </q-item>

          <notification-item
            v-for="notification in notifications"
            :key="notification.id"
            :notification="notification"
            @read="handleMarkAsRead"
            @delete="handleDelete"
            @click="handleNotificationClick"
          />
        </q-list>
      </q-scroll-area>

      <!-- Footer -->
      <q-separator />
      <q-card-actions align="center">
        <q-btn
          flat
          dense
          :label="t('notification.viewAll')"
          color="primary"
          @click="viewAllNotifications"
        />
      </q-card-actions>
    </q-card>
  </q-btn-dropdown>
</template>

<script setup lang="ts">
import { ref, onMounted, watch } from 'vue'
import { useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import { useQuasar } from 'quasar'
import notificationApi, { Notification } from '@/modules/workschd/api/api-notification'
import NotificationItem from './NotificationItem.vue'
import { useWebSocket } from '@/composables/useWebSocket'
import { useUserStore } from '@/stores/common/store_user'

const router = useRouter()
const { t } = useI18n()
const $q = useQuasar()
const userStore = useUserStore()

function taskListRouteName() {
  return userStore.isTeamLeader ? 'TaskManage' : 'TaskListMobile'
}

// Use WebSocket composable for real-time notifications
const {
  connected: wsConnected,
  notifications: wsNotifications,
  unreadCount: wsUnreadCount,
  markAsRead: wsMarkAsRead
} = useWebSocket()

const notifications = ref<Notification[]>([])
const unreadCount = ref(0)

// Sync WebSocket notifications with local state
watch(wsNotifications, (newNotifications) => {
  notifications.value = newNotifications
}, { deep: true })

watch(wsUnreadCount, (newCount) => {
  unreadCount.value = newCount
})

// Initial fetch from API
const fetchNotifications = async () => {
  try {
    const response = await notificationApi.getNotifications({
      page: 0,
      size: 10,
      isRead: false
    })
    notifications.value = response.data.content || []

    // 읽지 않은 알림 개수 업데이트
    const countResponse = await notificationApi.getUnreadCount()
    unreadCount.value = countResponse.data.count
  } catch (error) {
    console.error('Failed to fetch notifications:', error)
  }
}

// 읽음 처리
const handleMarkAsRead = async (notificationId: number) => {
  try {
    await notificationApi.markAsRead(notificationId)
    // Update WebSocket local state
    wsMarkAsRead(notificationId)
    $q.notify({
      type: 'positive',
      message: t('notification.notify.markedRead'),
      position: 'top'
    })
  } catch (error) {
    console.error('Failed to mark as read:', error)
    $q.notify({
      type: 'negative',
      message: t('notification.notify.markReadFailed'),
      position: 'top'
    })
  }
}

// 모두 읽음 처리
const markAllAsRead = async () => {
  try {
    await notificationApi.markAllAsRead()
    await fetchNotifications()
    $q.notify({
      type: 'positive',
      message: t('notification.notify.markedAllRead'),
      position: 'top'
    })
  } catch (error) {
    console.error('Failed to mark all as read:', error)
    $q.notify({
      type: 'negative',
      message: t('notification.notify.markAllReadFailed'),
      position: 'top'
    })
  }
}

// 삭제
const handleDelete = async (notificationId: number) => {
  try {
    await notificationApi.deleteNotification(notificationId)
    await fetchNotifications()
    $q.notify({
      type: 'positive',
      message: t('notification.notify.deleted'),
      position: 'top'
    })
  } catch (error) {
    console.error('Failed to delete notification:', error)
    $q.notify({
      type: 'negative',
      message: t('notification.notify.deleteFailed'),
      position: 'top'
    })
  }
}

// 알림 클릭 처리
const handleNotificationClick = (notification: Notification) => {
  // 읽음 처리
  if (!notification.isRead) {
    handleMarkAsRead(notification.id)
  }

  // 관련 페이지로 이동
  if (notification.taskId) {
    router.push({ name: taskListRouteName(), query: { taskId: String(notification.taskId) } })
  }
}

const viewAllNotifications = () => {
  router.push({ name: taskListRouteName() })
}

// Initial load on mount
onMounted(() => {
  fetchNotifications()
})
</script>

<style scoped>
.notification-dropdown {
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.15);
}
</style>
