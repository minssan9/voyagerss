<template>
  <div class="dialog-overlay dialog-overlay--sheet" @click.self="$emit('close')">
    <div class="dialog-sheet dialog-sheet--bottom">
      <!-- Header -->
      <div class="dialog-title">
        <div class="header-info">
          <span class="region-tag" :class="(funeral.region || '').toLowerCase()">
            {{ regionLabel(funeral.region) }}
          </span>
          <h2 class="funeral-home-name">{{ funeral.funeralHomeName }}</h2>
          <a v-if="funeral.funeralHomeUrl" :href="funeral.funeralHomeUrl" target="_blank" class="home-link">
            {{ t('funeral.detail.website') }}
          </a>
        </div>
        <q-btn icon="close" flat round dense @click="$emit('close')" />
      </div>

      <div class="dialog-content">
        <!-- Deceased Info Section -->
        <section class="dialog-section info-section">
          <div class="dialog-section__header">
            <q-icon name="info" size="18px" color="primary" />
            <span class="dialog-section__title">{{ t('events.basicInfo') }}</span>
          </div>
          <div class="dialog-section__body">
            <div class="deceased-block">
              <div class="deceased-label">{{ t('funeral.detail.deceasedLabel') }}</div>
              <input
                v-if="!funeral.id"
                v-model="deceasedName"
                type="text"
                class="form-input"
                :placeholder="t('funeral.detail.deceasedLabel')"
              />
              <div v-else class="deceased-name">{{ t('funeral.detail.deceasedPrefix', { name: funeral.deceasedName }) }}</div>
            </div>

            <div class="info-grid">
              <div v-if="funeral.roomNumber" class="info-item">
                <span class="info-label">{{ t('funeral.labels.room') }}</span>
                <span class="info-value">{{ funeral.roomNumber }}</span>
              </div>
              <div v-if="funeral.chiefMourner" class="info-item">
                <span class="info-label">{{ t('funeral.labels.chiefMourner') }}</span>
                <span class="info-value">{{ funeral.chiefMourner }}</span>
              </div>
              <div v-if="funeral.funeralDate" class="info-item">
                <span class="info-label">{{ t('funeral.detail.funeralDate') }}</span>
                <span class="info-value">{{ funeral.funeralDate }}</span>
              </div>
              <div v-if="funeral.burialDate" class="info-item">
                <span class="info-label">{{ t('funeral.detail.burialDate') }}</span>
                <span class="info-value">{{ funeral.burialDate }}</span>
              </div>
              <div v-if="funeral.burialPlace" class="info-item">
                <span class="info-label">{{ t('funeral.detail.burialPlace') }}</span>
                <span class="info-value">{{ funeral.burialPlace }}</span>
              </div>
              <div v-if="funeral.religion" class="info-item">
                <span class="info-label">{{ t('funeral.detail.religion') }}</span>
                <span class="info-value">{{ funeral.religion }}</span>
              </div>
            </div>
          </div>
        </section>

        <!-- TEAM LEADER: Task Management Section -->
        <section v-if="isTeamLeader" class="dialog-section management-section">
          <div class="dialog-section__header">
            <q-icon name="assignment" size="18px" color="primary" />
            <span class="dialog-section__title">{{ t('funeral.detail.workManagement') }}</span>
          </div>
          <div class="dialog-section__body">
            <div v-if="funeral.taskId" class="linked-task">
              <div class="linked-icon">✓</div>
              <div class="linked-text">
                <div class="linked-title">{{ t('funeral.detail.linkedTask', { id: funeral.taskId }) }}</div>
                <div class="linked-sub">{{ t('funeral.detail.linkedTaskSub') }}</div>
              </div>
              <button class="btn-secondary" @click="openAdminModal">{{ t('funeral.detail.manage') }}</button>
            </div>

            <div v-if="funeral.taskId && myApplication && myApplication.status === 'APPROVED'" class="application-status q-mt-sm">
              <div class="status-indicator approved"></div>
              <div class="status-text">
                <div class="status-title">{{ statusLabel(myApplication.status) }}</div>
                <div v-if="myApplication.joinedAt" class="status-sub">
                  {{ t('taskList.checkedInAt', { time: formatTime(myApplication.joinedAt) }) }}
                  <span v-if="myApplication.leftAt">
                    · {{ t('taskList.checkedOutAt', { time: formatTime(myApplication.leftAt) }) }}
                  </span>
                </div>
                <div v-else class="status-sub">{{ t('agenda.beforeCheckIn') }}</div>
              </div>
              <q-btn
                v-if="!myApplication.joinedAt"
                unelevated
                no-caps
                color="positive"
                icon="login"
                class="workschd-attendance-btn"
                :label="t('taskList.checkIn')"
                :loading="attendanceBusy"
                :disable="attendanceBusy"
                data-testid="funeral-check-in-btn"
                @click="handleAttendance('in')"
              />
              <q-btn
                v-else-if="!myApplication.leftAt"
                unelevated
                no-caps
                color="negative"
                icon="logout"
                class="workschd-attendance-btn"
                :label="t('taskList.checkOut')"
                :loading="attendanceBusy"
                :disable="attendanceBusy"
                data-testid="funeral-check-out-btn"
                @click="handleAttendance('out')"
              />
            </div>

            <div v-else class="create-task-block">
              <p class="create-description">
                {{ t('funeral.detail.createDescription') }}
              </p>

              <div class="form-group">
                <label class="form-label">{{ t('funeral.detail.workerCount') }}</label>
                <div class="number-input">
                  <button class="num-btn" @click="workerCount = Math.max(1, workerCount - 1)">−</button>
                  <span class="num-value">{{ workerCount }}</span>
                  <button class="num-btn" @click="workerCount++">+</button>
                </div>
              </div>

              <div class="form-group">
                <label class="form-label">{{ t('funeral.detail.taskTitle') }}</label>
                <input
                  v-model="taskTitle"
                  type="text"
                  class="form-input"
                  :placeholder="defaultTaskTitle"
                />
              </div>

              <div class="form-group">
                <label class="form-label">{{ t('task.startDateTime') }}</label>
                <input v-model="taskStartDateTime" type="datetime-local" class="form-input" />
              </div>

              <div class="form-group">
                <label class="form-label">{{ t('task.endDateTime') }}</label>
                <input v-model="taskEndDateTime" type="datetime-local" class="form-input" />
                <p v-if="taskTimeError" class="form-error">{{ taskTimeError }}</p>
              </div>

              <button
                class="btn-primary"
                :disabled="creatingTask"
                @click="createTask"
              >
                {{ creatingTask ? t('funeral.detail.registering') : t('funeral.detail.registerTask') }}
              </button>
            </div>
          </div>
        </section>

        <!-- WORKER: Apply Section -->
        <section v-else class="dialog-section apply-section">
          <div class="dialog-section__header">
            <q-icon name="work" size="18px" color="primary" />
            <span class="dialog-section__title">{{ t('funeral.detail.workApply') }}</span>
          </div>
          <div class="dialog-section__body">
            <div v-if="!funeral.taskId" class="no-task-notice">
              {{ t('funeral.detail.noTaskYet') }}
            </div>

            <div v-else>
              <div v-if="myApplication" class="application-status">
                <div class="status-indicator" :class="myApplication.status.toLowerCase()"></div>
                <div class="status-text">
                  <div class="status-title">{{ statusLabel(myApplication.status) }}</div>
                  <div class="status-sub">{{ t('funeral.detail.appliedAt', { date: formatDate(myApplication.appliedAt) }) }}</div>
                  <div v-if="myApplication.status === 'APPROVED' && myApplication.joinedAt" class="status-sub">
                    {{ t('taskList.checkedInAt', { time: formatTime(myApplication.joinedAt) }) }}
                    <span v-if="myApplication.leftAt">
                      · {{ t('taskList.checkedOutAt', { time: formatTime(myApplication.leftAt) }) }}
                    </span>
                  </div>
                </div>
                <button
                  v-if="myApplication.status === 'PENDING'"
                  class="btn-cancel"
                  @click="cancelApplication"
                >
                  {{ t('common.cancel') }}
                </button>
                <q-btn
                  v-else-if="myApplication.status === 'APPROVED' && !myApplication.joinedAt"
                  unelevated
                  no-caps
                  color="positive"
                  icon="login"
                  class="workschd-attendance-btn"
                  :label="t('taskList.checkIn')"
                  :loading="attendanceBusy"
                  :disable="attendanceBusy"
                  data-testid="funeral-check-in-btn"
                  @click="handleAttendance('in')"
                />
                <q-btn
                  v-else-if="myApplication.status === 'APPROVED' && !myApplication.leftAt"
                  unelevated
                  no-caps
                  color="negative"
                  icon="logout"
                  class="workschd-attendance-btn"
                  :label="t('taskList.checkOut')"
                  :loading="attendanceBusy"
                  :disable="attendanceBusy"
                  data-testid="funeral-check-out-btn"
                  @click="handleAttendance('out')"
                />
              </div>

              <button
                v-else
                class="btn-primary full-width"
                :disabled="applying"
                @click="applyForWork"
              >
                {{ applying ? t('funeral.detail.applying') : t('funeral.detail.applyWork') }}
              </button>
            </div>
          </div>
        </section>
      </div>
    </div>

    <!-- Admin Modal (nested) -->
    <AdminFuneralModal
      v-if="showAdminModal && funeral.taskId"
      :task-id="funeral.taskId"
      @close="showAdminModal = false"
    />
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, onUnmounted, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { useQuasar, date } from 'quasar';
import { useUserStore } from '@/stores/common/store_user';
import { ScrapedFuneral } from '@/modules/workschd/api/api-scraper';
import scraperApi from '@/modules/workschd/api/api-scraper';
import taskApi from '@/modules/workschd/api/api-task';
import apiTeamShop from '@/modules/workschd/api/api-team-shop';
import AdminFuneralModal from './AdminFuneralModal.vue';
import { defaultLocalDateTime, endAfterStartRule } from '@/modules/workschd/utils/task-datetime';

interface Props {
  funeral: ScrapedFuneral;
  isTeamLeader: boolean;
}

const props = defineProps<Props>();
const emit = defineEmits<{
  close: [];
  'task-created': [taskId: number];
}>();

const { t } = useI18n();
const $q = useQuasar();
const userStore = useUserStore();
const showAdminModal = ref(false);
const workerCount = ref(1);
const deceasedName = ref(props.funeral.deceasedName || '');
const defaultTaskTitle = computed(() =>
  t('funeral.detail.taskTitlePlaceholder', { name: deceasedName.value || props.funeral.deceasedName })
);
const taskTitle = ref('');
const taskStartDateTime = ref(defaultLocalDateTime(8, 0));
const taskEndDateTime = ref(defaultLocalDateTime(17, 0));
const taskTimeError = ref('');
const creatingTask = ref(false);
const applying = ref(false);
const attendanceBusy = ref(false);
const myApplication = ref<any | null>(null);

watch(deceasedName, () => {
  taskTitle.value = defaultTaskTitle.value;
});

function extractEmployeeList(payload: any): any[] {
  if (Array.isArray(payload)) return payload;
  if (Array.isArray(payload?.content)) return payload.content;
  return [];
}

function onKeydown(event: KeyboardEvent) {
  if (event.key === 'Escape' && !showAdminModal.value) {
    emit('close');
  }
}

onMounted(async () => {
  window.addEventListener('keydown', onKeydown);
  taskTitle.value = defaultTaskTitle.value;

  if (props.funeral.taskId && userStore.accountId) {
    try {
      const res = await taskApi.getTaskEmployees(props.funeral.taskId);
      const apps = extractEmployeeList(res.data);
      myApplication.value = apps.find((e: any) => Number(e.accountId) === Number(userStore.accountId)) || null;
    } catch {
      myApplication.value = null;
    }
  }
});

onUnmounted(() => {
  window.removeEventListener('keydown', onKeydown);
});

async function createTask() {
  if (creatingTask.value) return;
  taskTimeError.value = '';
  const rangeCheck = endAfterStartRule(taskStartDateTime.value, taskEndDateTime.value);
  if (rangeCheck !== true) {
    taskTimeError.value = t('task.validation.endAfterStart');
    return;
  }
  if (!props.funeral.id && (!deceasedName.value.trim() || !props.funeral.funeralHomeId)) {
    $q.notify({ type: 'negative', message: t('funeral.detail.missingDeceasedAndHome') });
    return;
  }
  creatingTask.value = true;
  try {
    const teamId = userStore.user.teamId ?? userStore.teams[0]?.id;
    if (!teamId) throw new Error('No team to create the task under');

    const shopsRes = await apiTeamShop.getShopsByTeamId(teamId);
    const shops = Array.isArray(shopsRes.data) ? shopsRes.data : (shopsRes.data as any)?.content ?? [];
    const home = (props.funeral.funeralHomeName || '').trim();
    const shop =
      shops.find((s: { name?: string }) => (s.name || '').trim() === home) ||
      shops.find((s: { name?: string }) => {
        const n = (s.name || '').trim();
        return n && home && (n.includes(home) || home.includes(n));
      });
    if (!shop?.id) {
      $q.notify({
        type: 'negative',
        message: t('funeral.detail.noMatchingShop', { name: home || t('funeral.detail.funeralHomeFallback') }),
      });
      return;
    }

    const taskData = {
      title: taskTitle.value || defaultTaskTitle.value,
      description: t('funeral.detail.taskDescription', {
        funeralHome: props.funeral.funeralHomeName,
        room: props.funeral.roomNumber || '-',
        date: props.funeral.funeralDate || '-',
      }),
      workerCount: workerCount.value,
      startDateTime: taskStartDateTime.value,
      endDateTime: taskEndDateTime.value,
      status: 'OPEN',
      teamId,
      shopId: shop.id,
      active: true
    } as any;

    const res = await taskApi.createTask(taskData);
    const taskId = res.data.id!;

    let funeralId = props.funeral.id;
    if (!funeralId && props.funeral.funeralHomeId) {
      const created = await scraperApi.createManualFuneral({
        funeralHomeId: props.funeral.funeralHomeId,
        deceasedName: deceasedName.value.trim(),
        roomNumber: props.funeral.roomNumber,
      });
      funeralId = created.data.id;
    }
    if (funeralId) {
      await scraperApi.linkFuneralToTask(funeralId, taskId);
    }

    emit('task-created', taskId);
  } catch (e) {
    console.error('Create task failed:', e);
    $q.notify({ type: 'negative', message: t('funeral.detail.createTaskFailed') });
  } finally {
    creatingTask.value = false;
  }
}

async function applyForWork() {
  if (applying.value || !props.funeral.taskId || !userStore.accountId) return;
  applying.value = true;
  try {
    await taskApi.createTaskEmployeeRequest({
      taskId: props.funeral.taskId,
      accountId: Number(userStore.accountId),
    });
    const res = await taskApi.getTaskEmployees(props.funeral.taskId);
    const apps = extractEmployeeList(res.data);
    myApplication.value = apps.find((e: any) => Number(e.accountId) === Number(userStore.accountId)) || null;
    $q.notify({ type: 'positive', message: t('funeral.detail.applySuccess') });
  } catch (e: any) {
    console.error('Apply failed:', e);
    $q.notify({
      type: 'negative',
      message: e?.response?.data?.message || t('funeral.detail.applyFailed'),
    });
  } finally {
    applying.value = false;
  }
}

async function cancelApplication() {
  if (!myApplication.value?.id) return;
  try {
    await taskApi.cancelJoinRequest(myApplication.value.id);
    myApplication.value = null;
    $q.notify({ type: 'positive', message: t('funeral.detail.cancelSuccess') });
  } catch (e: any) {
    console.error('Cancel failed:', e);
    $q.notify({
      type: 'negative',
      message: e?.response?.data?.message || t('funeral.detail.cancelFailed'),
    });
  }
}

async function handleAttendance(action: 'in' | 'out') {
  if (!myApplication.value?.id || attendanceBusy.value) return;
  attendanceBusy.value = true;
  try {
    const res = action === 'in'
      ? await taskApi.checkIn(myApplication.value.id)
      : await taskApi.checkOut(myApplication.value.id);
    if (action === 'in') {
      myApplication.value = {
        ...myApplication.value,
        joinedAt: (res?.data as any)?.joinedAt || new Date().toISOString(),
      };
      $q.notify({ type: 'positive', message: t('taskList.notify.checkInSuccess') });
    } else {
      myApplication.value = {
        ...myApplication.value,
        leftAt: (res?.data as any)?.leftAt || new Date().toISOString(),
      };
      $q.notify({ type: 'positive', message: t('taskList.notify.checkOutSuccess') });
    }
  } catch (e: any) {
    console.error('Attendance action failed:', e);
    $q.notify({
      type: 'negative',
      message: e?.response?.data?.message
        || (action === 'in' ? t('taskList.notify.checkInFailed') : t('taskList.notify.checkOutFailed')),
    });
  } finally {
    attendanceBusy.value = false;
  }
}

function openAdminModal() {
  showAdminModal.value = true;
}

function formatTime(iso?: string | null): string {
  if (!iso) return '-';
  return date.formatDate(iso, 'HH:mm');
}

function regionLabel(region: string): string {
  if (region === 'INCHEON') return t('funeral.region.incheon');
  if (region === 'BUCHEON') return t('funeral.region.bucheon');
  return region;
}

function statusLabel(status: string): string {
  return t('funeral.applicationStatus.' + status);
}

function formatDate(iso: string): string {
  if (!iso) return '';
  return new Date(iso).toLocaleDateString(undefined, { month: 'long', day: 'numeric' });
}
</script>
