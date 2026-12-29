import { ref, onMounted, onUnmounted } from 'vue';
import { io, Socket } from 'socket.io-client';
import Cookies from 'js-cookie';
import { i18n } from '@/locales/i18n';
import { useUserStore } from '@/stores/common/store_user';

interface Notification {
  id: number;
  type: string;
  message: string;
  taskId: number;
  createdAt: string;
  isRead: boolean;
  metadata: any;
}

const LEADER_TYPES = ['JOIN_REQUEST', 'CHECKED_IN', 'CHECKED_OUT']

async function showLocalNotification(
  title: string,
  body: string,
  tag: string,
  url?: string,
) {
  if (!('Notification' in window) || Notification.permission !== 'granted') return
  try {
    const reg = await navigator.serviceWorker?.ready
    if (reg?.showNotification) {
      await reg.showNotification(title, {
        body,
        tag,
        icon: '/icon-192x192.png',
        data: { url },
      })
      return
    }
  } catch {
    /* fall through to the constructor */
  }
  try {
    new Notification(title, { body, icon: '/icon-192x192.png', tag })
  } catch {
    /* Android Chrome may throw on new Notification() */
  }
}

export function useWebSocket() {
  const socket = ref<Socket | null>(null);
  const connected = ref(false);
  const userStore = useUserStore();

  const notifications = ref<Notification[]>([]);
  const unreadCount = ref(0);
  let authFailureWarned = false;

  /**
   * Connect to WebSocket server
   */
  const connect = () => {
    if (socket.value?.connected) {
      console.log('[WebSocket] Already connected');
      return;
    }

    const socketUrl = import.meta.env.VITE_API_URL || window.location.origin;

    socket.value = io(socketUrl, {
      path: '/socket.io',
      transports: ['websocket', 'polling'],
      reconnection: true,
      reconnectionDelay: 1000,
      reconnectionAttempts: 5
    });

    socket.value.on('connect', () => {
      console.log('[WebSocket] Connected:', socket.value?.id);
      connected.value = true;

      const token = userStore.accessToken || Cookies.get('accessToken');
      if (token) {
        socket.value?.emit('authenticate', token);
      }
    });

    socket.value.on('authenticated', (data: { success?: boolean }) => {
      if (data?.success === false && !authFailureWarned) {
        authFailureWarned = true;
        console.warn('[WebSocket] Authentication failed');
      }
    });

    socket.value.on('disconnect', () => {
      console.log('[WebSocket] Disconnected');
      connected.value = false;
    });

    socket.value.on('notification', (notification: Notification) => {
      console.log('[WebSocket] Received notification:', notification);

      // Add to notifications list
      notifications.value.unshift(notification);

      // Update unread count
      if (!notification.isRead) {
        unreadCount.value++;
      }

      void showLocalNotification(
        i18n.global.t('notification.newTitle'),
        notification.message,
        `workschd-${notification.id}`,
        notification.taskId
          ? `/workschd/${LEADER_TYPES.includes(notification.type) ? 'admin/tasks/mobile' : 'm/tasks'}?taskId=${notification.taskId}`
          : undefined,
      )
    });

    socket.value.on('connect_error', (error: Error) => {
      console.error('[WebSocket] Connection error:', error);
    });
  };

  /**
   * Disconnect from WebSocket server
   */
  const disconnect = () => {
    if (socket.value) {
      socket.value.disconnect();
      socket.value = null;
      connected.value = false;
      console.log('[WebSocket] Manually disconnected');
    }
  };

  /**
   * Mark notification as read (local only)
   */
  const markAsRead = (notificationId: number) => {
    const notification = notifications.value.find(n => n.id === notificationId);
    if (notification && !notification.isRead) {
      notification.isRead = true;
      unreadCount.value = Math.max(0, unreadCount.value - 1);
    }
  };

  /**
   * Clear all notifications
   */
  const clearNotifications = () => {
    notifications.value = [];
    unreadCount.value = 0;
  };

  // Auto-connect when composable is used
  onMounted(() => {
    connect();
  });

  // Auto-disconnect on unmount
  onUnmounted(() => {
    disconnect();
  });

  return {
    socket,
    connected,
    notifications,
    unreadCount,
    connect,
    disconnect,
    markAsRead,
    clearNotifications
  };
}
