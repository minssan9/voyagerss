<template>
  <q-dialog
    v-model="isOpen"
    :maximized="dialogMode === 'view' || $q.screen.lt.sm"
    persistent
    :transition-show="transitionShow"
    :transition-hide="transitionHide"
  >
    <q-card
      :class="{
        'dialog-card': true,
        'task-details-dialog': dialogMode === 'view',
        large: dialogMode === 'edit' || dialogMode === 'add',
        small: dialogMode === 'approval' || dialogMode === 'join' || dialogMode === 'cancel'
      }"
    >
      <q-card-section class="dialog-title">
        <div class="text-h6">
          <template v-if="dialogMode === 'view'">{{ task?.title }}</template>
          <template v-else-if="dialogMode === 'edit'">{{ t('task.edit') }}</template>
          <template v-else-if="dialogMode === 'add'">{{ t('task.register') }}</template>
          <template v-else-if="dialogMode === 'approval'">{{ t('task.approvalRequests') }}</template>
          <template v-else-if="dialogMode === 'join'">{{ t('task.joinRequest') }}</template>
          <template v-else-if="dialogMode === 'cancel'">{{ t('task.cancelTask') }}</template>
        </div>
        <q-btn icon="close" flat round dense :aria-label="t('common.close')" v-close-popup />
      </q-card-section>

      <!-- VIEW MODE (Clean Summary Hero + Info Grid + Employee List) -->
      <template v-if="dialogMode === 'view'">
        <q-card-section class="dialog-content">
          <div v-if="task" class="workschd-view-hero">
            <div class="workschd-view-hero__top">
              <h3 class="workschd-view-hero__title">{{ task.title }}</h3>
              <q-chip
                :color="getTaskStatusColor(task.status)"
                text-color="white"
                dense
                size="sm"
              >
                {{ getTaskStatusLabel(task.status) }}
              </q-chip>
            </div>
            <p v-if="task.description" class="workschd-view-hero__desc">{{ task.description }}</p>

            <div class="workschd-info-grid">
              <div class="workschd-info-cell">
                <div class="workschd-info-cell__label">{{ t('task.shop') }}</div>
                <div class="workschd-info-cell__value">{{ resolvedViewShopName }}</div>
              </div>
              <div class="workschd-info-cell">
                <div class="workschd-info-cell__label">{{ t('task.team') }}</div>
                <div class="workschd-info-cell__value">{{ resolvedViewTeamName }}</div>
              </div>
              <div class="workschd-info-cell">
                <div class="workschd-info-cell__label">{{ t('task.startDateTime') }}</div>
                <div class="workschd-info-cell__value">{{ formatDateTime(task.startDateTime) }}</div>
              </div>
              <div class="workschd-info-cell">
                <div class="workschd-info-cell__label">{{ t('task.endDateTime') }}</div>
                <div class="workschd-info-cell__value">{{ formatDateTime(task.endDateTime) }}</div>
              </div>
            </div>

            <div class="workschd-capacity-bar">
              <div class="workschd-dist-item__head">
                <span class="workschd-dist-item__label">{{ t('task.workerCount') }}</span>
                <span class="workschd-dist-item__val">
                  {{ t('task.manage.staffCount', { current: task.currentWorkerCount ?? 0, total: task.workerCount ?? 0 }) }}
                </span>
              </div>
              <q-linear-progress
                :value="capacityRatio"
                :color="capacityRatio >= 1 ? 'teal' : 'primary'"
                size="8px"
                rounded
              />
            </div>

            <!-- Worker's own application / attendance summary -->
            <div v-if="myTaskEmployee" class="workschd-capacity-bar">
              <div class="workschd-dist-item__head q-mb-none">
                <span class="workschd-dist-item__label">{{ t('task.dialog.myStatus') }}</span>
                <q-chip
                  :color="getRequestStatusColor(myTaskEmployee.status)"
                  text-color="white"
                  dense
                  size="sm"
                >
                  {{ getRequestStatusLabel(myTaskEmployee.status) }}
                </q-chip>
              </div>
              <div v-if="myTaskEmployee.joinedAt" class="text-caption q-mt-xs">
                {{ t('taskList.checkedInAt', { time: formatTimeOnly(myTaskEmployee.joinedAt) }) }}
                <span v-if="myTaskEmployee.leftAt">
                  · {{ t('taskList.checkedOutAt', { time: formatTimeOnly(myTaskEmployee.leftAt) }) }}
                </span>
              </div>
            </div>
          </div>

          <!-- Collapsible Map Section -->
          <q-expansion-item
            v-if="currentForm.shopId"
            v-model="mapExpanded"
            icon="place"
            :label="t('task.location')"
            header-class="text-weight-medium"
            class="rounded-borders q-mb-md"
            bordered
          >
            <div class="q-pa-sm">
              <div v-if="resolvedMapQuery" class="workschd-map-links q-mb-sm">
                <q-btn
                  flat
                  no-caps
                  class="workschd-btn-tonal"
                  icon="directions"
                  :label="t('task.map.kakao')"
                  type="a"
                  :href="buildKakaoMapUrl(resolvedMapQuery)"
                  target="_blank"
                  rel="noopener noreferrer"
                />
                <q-btn
                  flat
                  no-caps
                  class="workschd-btn-tonal"
                  icon="map"
                  :label="t('task.map.naver')"
                  type="a"
                  :href="buildNaverMapUrl(resolvedMapQuery)"
                  target="_blank"
                  rel="noopener noreferrer"
                />
              </div>
              <div ref="mapContainerRef" class="task-dialog__map"></div>
            </div>
          </q-expansion-item>

          <!-- Task Employees Grid -->
          <div v-if="task?.id && canManageTask">
            <div class="workschd-detail-header">
              <div class="workschd-section-title q-mb-none">
                <q-icon name="people" size="18px" color="primary" />
                {{ t('events.taskEmployees') }}
              </div>
              <q-btn
                v-if="showAssignBtn"
                flat
                no-caps
                class="workschd-btn-tonal"
                icon="person_add"
                :label="t('task.addEmployee')"
                @click="showAddEmployeeDialog = true"
              />
            </div>
            <TaskEmployeeGrid
              ref="employeeGridRef"
              :task-id="task.id"
              @employee-selected="handleEmployeeSelected"
              @approve="approveRequest"
              @reject="rejectRequest"
            />
          </div>
        </q-card-section>

        <!-- Pinned Action Bar (View Mode) -->
        <q-card-actions class="dialog-actions">
          <q-btn v-if="showCheckInBtn" unelevated no-caps color="positive" class="workschd-attendance-btn" icon="login" :label="t('taskList.checkIn')" :loading="isSubmitting" :disable="isSubmitting" data-testid="task-dialog-check-in-btn" @click="submitCheckIn" />
          <q-btn v-else-if="showCheckOutBtn" unelevated no-caps color="negative" class="workschd-attendance-btn" icon="logout" :label="t('taskList.checkOut')" :loading="isSubmitting" :disable="isSubmitting" data-testid="task-dialog-check-out-btn" @click="submitCheckOut" />
          <q-btn v-else-if="showCancelRequestBtn" outline no-caps color="negative" :label="t('taskList.cancelRequest')" :loading="isSubmitting" @click="submitCancelMyRequest" />
          <q-btn v-else-if="showJoinBtn" unelevated no-caps color="primary" :label="t('task.joinRequest')" @click="showJoinRequestDialog" />
          <q-btn v-if="showApprovalBtn" unelevated no-caps color="orange" icon="how_to_reg" :label="`${t('task.approveRequests')} (${requests.length})`" @click="dialogMode = 'approval'" />
          <q-btn v-if="showAssignBtn" flat no-caps class="workschd-btn-tonal" icon="person_add" :label="t('task.addEmployee')" @click="showAddEmployeeDialog = true" />
          <q-btn v-if="showEditBtn" unelevated no-caps color="primary" icon="edit" :label="t('task.edit')" @click="dialogMode = 'edit'" />

          <template v-if="!$q.screen.lt.sm">
            <q-btn v-if="showCompleteBtn" unelevated no-caps color="positive" icon="check_circle" :label="t('task.complete')" @click="submitComplete" />
            <q-btn v-if="showCancelBtn" outline no-caps color="negative" :label="t('task.cancel')" @click="showCancelDialog" />
            <q-btn v-if="showDeleteBtn" flat no-caps color="negative" icon="delete" :label="t('task.delete')" @click="confirmDeleteTask" />
          </template>

          <q-btn
            v-else-if="showCompleteBtn || showCancelBtn || showDeleteBtn"
            outline
            round
            color="grey-7"
            icon="more_vert"
            :aria-label="t('team.manage.grid.actions')"
          >
            <q-menu anchor="top right" self="bottom right">
              <q-list style="min-width: 160px">
                <q-item v-if="showCompleteBtn" clickable v-close-popup @click="submitComplete">
                  <q-item-section avatar><q-icon name="check_circle" color="positive" /></q-item-section>
                  <q-item-section>{{ t('task.complete') }}</q-item-section>
                </q-item>
                <q-item v-if="showCancelBtn" clickable v-close-popup @click="showCancelDialog">
                  <q-item-section avatar><q-icon name="cancel" color="warning" /></q-item-section>
                  <q-item-section>{{ t('task.cancel') }}</q-item-section>
                </q-item>
                <q-separator v-if="showDeleteBtn && (showCompleteBtn || showCancelBtn)" />
                <q-item v-if="showDeleteBtn" clickable v-close-popup class="text-negative" @click="confirmDeleteTask">
                  <q-item-section avatar><q-icon name="delete" color="negative" /></q-item-section>
                  <q-item-section>{{ t('task.delete') }}</q-item-section>
                </q-item>
              </q-list>
            </q-menu>
          </q-btn>
        </q-card-actions>
      </template>

      <!-- ADD / EDIT FORM MODE (Flat, Spacious Sections without Double Cards) -->
      <template v-else-if="dialogMode === 'edit' || dialogMode === 'add'">
        <q-card-section class="dialog-content">
          <q-form id="task-crud-form" @submit.prevent="handleFormSubmit">
            <div class="row q-col-gutter-md">
              <!-- Basic Info -->
              <div class="col-12 col-md-4">
                <div class="dialog-section">
                  <div class="dialog-section__header">
                    <q-icon name="info" size="18px" color="primary" />
                    <span class="dialog-section__title">{{ t('events.basicInfo') }}</span>
                  </div>
                  <div class="dialog-section__body">
                    <q-input
                      v-model="currentForm.title"
                      :label="`${t('task.title')} *`"
                      outlined
                      :rules="[val => !!val?.trim() || t('validation.required')]"
                    />
                    <q-select
                      v-if="teamOptions.length > 0"
                      v-model="currentForm.teamId"
                      :options="teamOptions"
                      :label="`${t('task.team')} *`"
                      outlined
                      :disable="dialogMode !== 'add'"
                      emit-value
                      map-options
                      :rules="[val => !!val || t('validation.required')]"
                      @update:model-value="onTeamChanged"
                    />
                    <q-select
                      v-model="currentForm.shopId"
                      :options="shopOptions"
                      :label="`${t('task.shop')} *`"
                      outlined
                      emit-value
                      map-options
                      :rules="[val => val !== null && val !== undefined || t('validation.required')]"
                    />
                    <q-banner
                      v-if="shopOptions.length === 0"
                      dense
                      rounded
                      class="bg-orange-1 text-orange-10"
                    >
                      <div class="text-caption">{{ t('task.dialog.noShopsHint') }}</div>
                      <template #action>
                        <q-btn
                          flat
                          dense
                          no-caps
                          color="primary"
                          :label="t('task.dialog.goToTeamShops')"
                          :to="{ name: 'ShopManage' }"
                          v-close-popup
                        />
                      </template>
                    </q-banner>
                    <q-select
                      v-model="currentForm.status"
                      :options="statusOptions"
                      :label="`${t('task.status')} *`"
                      outlined
                      emit-value
                      map-options
                      :rules="[val => !!val || t('validation.required')]"
                    />
                    <q-toggle
                      v-model="currentForm.active"
                      :label="t('task.active')"
                    />
                  </div>
                </div>
              </div>

              <!-- Time & Assignment -->
              <div class="col-12 col-md-4">
                <div class="dialog-section">
                  <div class="dialog-section__header">
                    <q-icon name="schedule" size="18px" color="primary" />
                    <span class="dialog-section__title">{{ t('events.timeAndAssignment') }}</span>
                  </div>
                  <div class="dialog-section__body">
                    <div>
                      <div class="text-caption q-mb-xs">{{ t('task.dialog.shiftPresets') }}</div>
                      <div class="workschd-shift-presets" role="group" :aria-label="t('task.dialog.shiftPresets')">
                        <button
                          v-for="preset in shiftPresets"
                          :key="preset.key"
                          type="button"
                          class="workschd-crud-chip workschd-crud-chip--subtle"
                          @click="applyShiftPreset(preset.key)"
                        >
                          {{ preset.label }}
                        </button>
                      </div>
                    </div>
                    <q-input
                      v-model="currentForm.startDateTime"
                      type="datetime-local"
                      :label="`${t('task.startDateTime')} *`"
                      outlined
                      stack-label
                      :rules="[val => !!val || t('validation.required'), () => endDateTimeRule]"
                    />
                    <q-input
                      v-model="currentForm.endDateTime"
                      type="datetime-local"
                      :label="`${t('task.endDateTime')} *`"
                      outlined
                      stack-label
                      :rules="[
                        val => !!val || t('validation.required'),
                        () => endDateTimeRule
                      ]"
                    />
                    <div
                      v-if="sameShopConflicts.length > 0"
                      class="workschd-conflict-banner"
                      role="alert"
                    >
                      <q-icon name="warning_amber" size="20px" aria-hidden="true" />
                      <div>
                        <div class="workschd-conflict-banner__title">{{ t('task.dialog.overlapWarningTitle') }}</div>
                        <div>{{ t('task.dialog.overlapWarningBody', { titles: conflictTitles }) }}</div>
                      </div>
                    </div>
                    <q-input
                      v-model.number="currentForm.workerCount"
                      type="number"
                      inputmode="numeric"
                      min="1"
                      :label="`${t('task.workerCount')} *`"
                      outlined
                      :rules="[
                        val => !!val || t('validation.required'),
                        val => Number(val) > 0 || t('validation.min')
                      ]"
                    />
                    <div v-if="showReopenHint" class="workschd-conflict-banner" role="status">
                      <q-icon name="info" size="18px" aria-hidden="true" />
                      <div>{{ t('task.dialog.reopenHint') }}</div>
                    </div>
                  </div>
                </div>
              </div>

              <!-- Description -->
              <div class="col-12 col-md-4">
                <div class="dialog-section">
                  <div class="dialog-section__header">
                    <q-icon name="notes" size="18px" color="primary" />
                    <span class="dialog-section__title">{{ t('events.description') }}</span>
                  </div>
                  <div class="dialog-section__body">
                    <q-input
                      v-model="currentForm.description"
                      type="textarea"
                      outlined
                      :label="t('task.description')"
                      rows="4"
                      autogrow
                    />
                  </div>
                </div>
              </div>
            </div>
          </q-form>
        </q-card-section>

        <!-- Pinned Action Bar (Add/Edit Mode) -->
        <q-card-actions class="dialog-actions">
          <q-btn v-if="dialogMode === 'edit' && task?.id && canManageTask" flat no-caps color="negative" icon="delete" :label="t('task.delete')" @click="confirmDeleteTask" />
          <q-space v-if="dialogMode === 'edit'" />
          <q-btn flat no-caps :label="t('common.cancel')" color="grey-7" @click="handleCancel" />
          <q-btn
            unelevated
            no-caps
            color="primary"
            type="submit"
            form="task-crud-form"
            :label="dialogMode === 'edit' ? t('common.save') : t('common.submit')"
            :loading="isSubmitting"
          />
        </q-card-actions>
      </template>

      <!-- APPROVAL MODE -->
      <template v-else-if="dialogMode === 'approval'">
        <q-card-section class="dialog-content">
          <div v-if="!requests || requests.length === 0" class="workschd-empty">
            <q-icon name="how_to_reg" size="36px" />
            <div>{{ t('task.dialog.noPendingRequests') }}</div>
          </div>
          <div v-else class="workschd-mobile-list">
            <div v-for="request in requests" :key="request.id" class="workschd-mobile-card">
              <div class="workschd-mobile-card__header">
                <div>
                  <h4 class="workschd-mobile-card__title">{{ request.workerName }}</h4>
                  <p class="workschd-mobile-card__subtitle">
                    {{ t('task.dialog.requestDate', { date: formatDateTime(request.requestDate) }) }}
                  </p>
                </div>
              </div>
              <div class="workschd-mobile-card__actions">
                <q-btn unelevated no-caps color="positive" icon="check" :label="t('task.dialog.approve')" @click="approveRequest(request)" />
                <q-btn outline no-caps color="negative" icon="close" :label="t('task.dialog.reject')" @click="rejectRequest(request)" />
              </div>
            </div>
          </div>
        </q-card-section>
        <q-card-actions class="dialog-actions">
          <q-btn flat no-caps :label="t('task.dialog.back')" @click="dialogMode = 'view'" />
        </q-card-actions>
      </template>

      <!-- JOIN REQUEST MODE -->
      <template v-else-if="dialogMode === 'join'">
        <q-card-section class="dialog-content">
          <p>{{ t('task.dialog.joinConfirm') }}</p>
          <p class="text-weight-bold">{{ task?.title }}</p>
          <p>{{ formatDateRange(task?.startDateTime, task?.endDateTime) }} {{ formatTimeRange(task?.startDateTime, task?.endDateTime) }}</p>
        </q-card-section>
        <q-card-actions class="dialog-actions">
          <q-btn flat no-caps :label="t('common.cancel')" @click="dialogMode = 'view'" />
          <q-btn unelevated no-caps color="primary" :label="t('task.dialog.apply')" :loading="isSubmitting" @click="submitJoinRequest" />
        </q-card-actions>
      </template>

      <!-- CANCEL TASK MODE -->
      <template v-else-if="dialogMode === 'cancel'">
        <q-card-section class="dialog-content">
          <p>{{ t('task.dialog.cancelConfirm') }}</p>
          <p class="text-weight-bold">{{ task?.title }}</p>
          <p>{{ formatDateRange(task?.startDateTime, task?.endDateTime) }} {{ formatTimeRange(task?.startDateTime, task?.endDateTime) }}</p>
        </q-card-section>
        <q-card-actions class="dialog-actions">
          <q-btn flat no-caps :label="t('common.cancel')" @click="dialogMode = 'view'" />
          <q-btn unelevated no-caps color="negative" :label="t('task.dialog.confirmCancel')" :loading="isSubmitting" @click="submitCancelTask" />
        </q-card-actions>
      </template>
    </q-card>
  </q-dialog>

  <!-- Direct Assign Employee Dialog -->
  <q-dialog v-model="showAddEmployeeDialog" :maximized="$q.screen.lt.sm">
    <q-card class="dialog-card small">
      <q-card-section class="dialog-title">
        <div class="text-h6">{{ t('task.addEmployee') }}</div>
        <q-btn icon="close" flat round dense :aria-label="t('common.close')" v-close-popup />
      </q-card-section>
      <q-card-section class="dialog-content">
        <div class="dialog-section">
          <div class="dialog-section__header">
            <q-icon name="person_add" size="18px" color="primary" />
            <span class="dialog-section__title">{{ t('task.dialog.selectMember') }}</span>
          </div>
          <div class="dialog-section__body">
            <div v-if="remainingSlots > 0" class="text-caption">
              {{ t('task.dialog.remainingSlots', { count: remainingSlots }) }}
            </div>
            <div v-if="memberOptions.length === 0" class="workschd-empty q-py-md">
              <q-icon name="person_off" size="30px" />
              <div>{{ t('task.dialog.noAvailableMembers') }}</div>
            </div>
            <q-select
              v-else
              v-model="selectedMemberId"
              :options="memberOptions"
              :label="t('task.dialog.selectMember')"
              emit-value
              map-options
              outlined
            />
          </div>
        </div>
      </q-card-section>
      <q-card-actions class="dialog-actions">
        <q-btn flat no-caps :label="t('common.cancel')" v-close-popup />
        <q-btn unelevated no-caps color="primary" :label="t('task.dialog.assign')" :disable="!selectedMemberId" @click="submitAssign" />
      </q-card-actions>
    </q-card>
  </q-dialog>
</template>

<script setup lang="ts">
import { ref, computed, watch, nextTick, onBeforeUnmount } from 'vue'
import { useI18n } from 'vue-i18n'
import { useQuasar, date } from 'quasar'
import { useUserStore } from '@/stores/common/store_user'
import { Task, TaskEmployee, JoinRequest } from '@/types/workschd/task'
import { Shop } from '@/types/workschd/shop'
import {
  TaskStatus,
  RequestStatus,
  getTaskStatusLabel,
  getTaskStatusColor,
  getRequestStatusLabel,
  getRequestStatusColor,
} from '@/types/workschd/status'
import TaskEmployeeGrid from '@/modules/workschd/components/grid/TaskEmployeeGrid.vue'
import { buildKakaoMapUrl, buildNaverMapUrl } from '@/modules/workschd/utils/map-links'
import { endAfterStartRule } from '@/modules/workschd/utils/task-datetime'
import {
  buildShiftPresetRange,
  findSameShopConflicts,
  type ShiftPresetKey,
} from '@/modules/workschd/utils/task-workflow'

type DialogMode = 'view' | 'edit' | 'add' | 'approval' | 'join' | 'cancel'

const props = defineProps<{
  modelValue: boolean
  task: Task | null
  initialMode?: 'view' | 'edit' | 'add'
  teams?: Array<{ id?: number; name?: string }>
  shops?: Shop[]
  requests?: JoinRequest[]
  teamMembers?: Array<{ accountId: number; username?: string }>
  existingTasks?: Task[]
  myTaskEmployee?: TaskEmployee | null
  isSubmitting?: boolean
}>()

const emit = defineEmits<{
  (e: 'update:modelValue', value: boolean): void
  (e: 'submit', task: Task): void
  (e: 'add', task: Task): void
  (e: 'delete', task: Task): void
  (e: 'team-change', teamId: number): void
  (e: 'join-request', task: Task): void
  (e: 'cancel', task: Task): void
  (e: 'cancel-request', task: Task): void
  (e: 'check-in', task: Task): void
  (e: 'check-out', task: Task): void
  (e: 'approve', request: JoinRequest): void
  (e: 'reject', request: JoinRequest): void
  (e: 'complete', task: Task): void
  (e: 'assign', accountId: number): void
}>()

const $q = useQuasar()
const { t } = useI18n()
const userStore = useUserStore()

// Map management state (declared before watchers that run immediately)
const mapExpanded = ref(false)
const mapContainerRef = ref<HTMLElement | null>(null)
const map = ref<any>(null)
const marker = ref<any>(null)

function cleanupMap() {
  if (map.value) {
    map.value.remove()
    map.value = null
    marker.value = null
  }
}

const dialogMode = ref<DialogMode>('view')
const isOpen = computed({
  get: () => props.modelValue,
  set: (value) => emit('update:modelValue', value)
})
const isSubmitting = computed(() => props.isSubmitting || false)

const transitionShow = computed(() => (dialogMode.value === 'view' || $q.screen.lt.sm) ? 'slide-up' : 'fade')
const transitionHide = computed(() => (dialogMode.value === 'view' || $q.screen.lt.sm) ? 'slide-down' : 'fade')

function toDateTimeLocal(value?: string): string {
  if (!value) return ''
  const parsed = new Date(value)
  if (Number.isNaN(parsed.getTime())) return value.slice(0, 16)
  return date.formatDate(parsed, 'YYYY-MM-DDTHH:mm')
}

function makeDefaultAddForm(): Task {
  const now = new Date()
  const start = date.formatDate(now, 'YYYY-MM-DD') + 'T09:00'
  const end = date.formatDate(now, 'YYYY-MM-DD') + 'T18:00'
  return {
    title: '',
    description: '',
    workerCount: 1,
    startDateTime: start,
    endDateTime: end,
    status: TaskStatus.OPEN,
    teamId: userStore.user?.teamId || 0,
    shopId: props.shops?.[0]?.id ?? null,
    active: true,
    taskEmployees: []
  }
}

const form = ref<Task>(makeDefaultAddForm())
const addForm = ref<Task>(makeDefaultAddForm())

const statusOptions = computed(() => [
  { label: getTaskStatusLabel(TaskStatus.OPEN), value: TaskStatus.OPEN },
  { label: getTaskStatusLabel(TaskStatus.SCHEDULED), value: TaskStatus.SCHEDULED },
  { label: getTaskStatusLabel(TaskStatus.IN_PROGRESS), value: TaskStatus.IN_PROGRESS },
  { label: getTaskStatusLabel(TaskStatus.CLOSED), value: TaskStatus.CLOSED },
  { label: getTaskStatusLabel(TaskStatus.COMPLETED), value: TaskStatus.COMPLETED },
  { label: getTaskStatusLabel(TaskStatus.CANCELLED), value: TaskStatus.CANCELLED }
])

const teamOptions = computed(() =>
  (props.teams || [])
    .filter((team): team is { id: number; name?: string } => Boolean(team.id))
    .map((team) => ({
      label: team.name || `#${team.id}`,
      value: team.id,
    }))
)

const shopOptions = computed(() => {
  const list = (props.shops || []).map((shop) => ({
    label: shop.name,
    value: shop.id
  }))
  const currentShopId = currentForm.value?.shopId
  if (currentShopId && !list.some((opt) => opt.value === currentShopId)) {
    const taskAny = props.task as any
    const fallbackLabel = taskAny?.shop?.name || taskAny?.shopName || `#${currentShopId}`
    list.unshift({ label: fallbackLabel, value: currentShopId })
  }
  return list
})

function onTeamChanged(teamId: number | null) {
  if (!teamId) return
  currentForm.value.shopId = null
  emit('team-change', teamId)
}

const canRequestToJoin = computed(() => {
  if (!props.task) return false
  if (props.myTaskEmployee?.status) return false
  const filled = props.task.currentWorkerCount ?? props.task.taskEmployees?.length ?? 0
  return (
    (props.task.status === TaskStatus.SCHEDULED
      || props.task.status === TaskStatus.IN_PROGRESS
      || props.task.status === TaskStatus.OPEN)
    && Boolean(userStore.user?.accountId)
    && filled < props.task.workerCount
  )
})

const showCheckInBtn = computed(() =>
  dialogMode.value === 'view'
  && props.task?.status !== TaskStatus.CANCELLED
  && Boolean(props.myTaskEmployee && props.myTaskEmployee.status === RequestStatus.APPROVED && !props.myTaskEmployee.joinedAt)
)

const showCheckOutBtn = computed(() =>
  dialogMode.value === 'view'
  && Boolean(props.myTaskEmployee && props.myTaskEmployee.status === RequestStatus.APPROVED && props.myTaskEmployee.joinedAt && !props.myTaskEmployee.leftAt)
)

const showCancelRequestBtn = computed(() =>
  dialogMode.value === 'view'
  && Boolean(props.myTaskEmployee && props.myTaskEmployee.status === RequestStatus.PENDING)
)

function formatTimeOnly(value?: string | null): string {
  if (!value) return '-'
  return date.formatDate(value, 'HH:mm')
}

const shiftPresets = computed<Array<{ key: ShiftPresetKey; label: string }>>(() => [
  { key: 'day', label: t('task.dialog.presetDay') },
  { key: 'night', label: t('task.dialog.presetNight') },
  { key: 'morning', label: t('task.dialog.presetMorning') },
  { key: 'afternoon', label: t('task.dialog.presetAfternoon') },
])

function applyShiftPreset(preset: ShiftPresetKey) {
  const { startDateTime, endDateTime } = buildShiftPresetRange(currentForm.value.startDateTime, preset)
  currentForm.value.startDateTime = startDateTime
  currentForm.value.endDateTime = endDateTime
}

const sameShopConflicts = computed(() => {
  if (dialogMode.value !== 'add' && dialogMode.value !== 'edit') return []
  return findSameShopConflicts(currentForm.value, props.existingTasks || [])
})

const conflictTitles = computed(() =>
  sameShopConflicts.value.map((item) => item.title).slice(0, 3).join(', ')
)

const showReopenHint = computed(() =>
  dialogMode.value === 'edit'
  && currentForm.value.status === TaskStatus.CLOSED
  && Number(currentForm.value.workerCount || 0) > (props.task?.currentWorkerCount ?? 0)
)

const canManageTask = computed(() => {
  return Boolean(
    userStore.isTeamLeader
    || userStore.isManager
    || userStore.rbacProfile?.permissions?.includes('workschd_tasks_admin')
    || userStore.rbacProfile?.isSuperAdmin
  )
})

const canCancelTask = computed(() => {
  if (!props.task || !canManageTask.value) return false
  return props.task.status !== TaskStatus.COMPLETED && props.task.status !== TaskStatus.CANCELLED
})

const requests = computed(() => props.requests || [])
const hasApprovalRequests = computed(() => requests.value.length > 0)

const resolvedViewShopName = computed(() => {
  const tAny = props.task as any
  const byProp = props.shops?.find((s) => s.id === props.task?.shopId)?.name
  return tAny?.shop?.name || tAny?.shopName || byProp || t('task.mobileManage.noShop')
})

const resolvedMapQuery = computed(() => {
  const tAny = props.task as any
  const shop = props.shops?.find((s) => s.id === currentForm.value?.shopId) as any
  return tAny?.shop?.address || shop?.address || tAny?.shop?.name || shop?.name || ''
})

const resolvedViewTeamName = computed(() => {
  const tAny = props.task as any
  const byProp = props.teams?.find((tm) => tm.id === props.task?.teamId)?.name
  return tAny?.team?.name || tAny?.teamName || byProp || '-'
})

const capacityRatio = computed(() => {
  const total = props.task?.workerCount ?? 0
  if (!total) return 0
  return Math.min(1, Math.max(0, (props.task?.currentWorkerCount ?? 0) / total))
})

function formatDateRange(start?: string, end?: string): string {
  if (!start || !end) return '-'
  const startDate = date.formatDate(start, 'YYYY.MM.DD')
  const endDate = date.formatDate(end, 'YYYY.MM.DD')
  return startDate === endDate ? startDate : `${startDate} - ${endDate}`
}

function formatTimeRange(start?: string, end?: string): string {
  if (!start || !end) return '-'
  return `${date.formatDate(start, 'HH:mm')} - ${date.formatDate(end, 'HH:mm')}`
}

function formatDateTime(dateTimeString?: string): string {
  if (!dateTimeString) return '-'
  return date.formatDate(dateTimeString, 'YYYY-MM-DD HH:mm')
}

function syncEditForm(newTask: Task | null) {
  if (!newTask) return
  form.value = {
    ...newTask,
    startDateTime: toDateTimeLocal(newTask.startDateTime),
    endDateTime: toDateTimeLocal(newTask.endDateTime),
    active: newTask.active ?? true
  }
}

watch(() => props.task, (newTask) => {
  if (newTask?.id) {
    syncEditForm(newTask)
  } else if (newTask) {
    addForm.value = {
      ...makeDefaultAddForm(),
      ...newTask,
      startDateTime: toDateTimeLocal(newTask.startDateTime) || makeDefaultAddForm().startDateTime,
      endDateTime: toDateTimeLocal(newTask.endDateTime) || makeDefaultAddForm().endDateTime,
      shopId: newTask.shopId ?? props.shops?.[0]?.id ?? null,
    }
  }
}, { immediate: true })

watch(() => props.modelValue, (open) => {
  if (open) {
    if (!props.task?.id) {
      dialogMode.value = 'add'
      addForm.value = props.task
        ? {
            ...makeDefaultAddForm(),
            ...props.task,
            startDateTime: toDateTimeLocal(props.task.startDateTime) || makeDefaultAddForm().startDateTime,
            endDateTime: toDateTimeLocal(props.task.endDateTime) || makeDefaultAddForm().endDateTime,
            shopId: props.task.shopId ?? props.shops?.[0]?.id ?? null,
          }
        : makeDefaultAddForm()
    } else {
      syncEditForm(props.task)
      dialogMode.value = props.initialMode || 'view'
    }
  } else {
    cleanupMap()
    mapExpanded.value = false
    dialogMode.value = 'view'
  }
}, { immediate: true })

const showJoinBtn = computed(() => dialogMode.value === 'view' && canRequestToJoin.value && !canManageTask.value)
const showEditBtn = computed(() => dialogMode.value === 'view' && canManageTask.value)
const showApprovalBtn = computed(() => dialogMode.value === 'view' && canManageTask.value && hasApprovalRequests.value)
const showCompleteBtn = computed(() =>
  dialogMode.value === 'view'
  && canManageTask.value
  && props.task?.status !== TaskStatus.COMPLETED
  && props.task?.status !== TaskStatus.CANCELLED
)
const showCancelBtn = computed(() => dialogMode.value === 'view' && canCancelTask.value)
const showDeleteBtn = computed(() => dialogMode.value === 'view' && canManageTask.value && Boolean(props.task?.id))
const showAssignBtn = computed(() =>
  dialogMode.value === 'view'
  && canManageTask.value
  && Boolean(props.task?.id)
  && props.task?.status !== TaskStatus.COMPLETED
  && props.task?.status !== TaskStatus.CANCELLED
  && props.task?.status !== TaskStatus.CLOSED
  && (props.task?.currentWorkerCount ?? 0) < (props.task?.workerCount ?? 0)
)

const remainingSlots = computed(() =>
  Math.max(0, (props.task?.workerCount ?? 0) - (props.task?.currentWorkerCount ?? 0))
)

const approvedAccountIds = computed(() => {
  const ids = new Set<number>()
  for (const emp of props.task?.taskEmployees || []) {
    if (emp.status === RequestStatus.APPROVED && emp.accountId) {
      ids.add(Number(emp.accountId))
    }
  }
  return ids
})

const memberOptions = computed(() =>
  (props.teamMembers || [])
    .filter((member) => !approvedAccountIds.value.has(Number(member.accountId)))
    .map((member) => ({
      label: member.username || String(member.accountId),
      value: member.accountId,
    }))
)

const showAddEmployeeDialog = ref(false)
const selectedMemberId = ref<number | null>(null)
const employeeGridRef = ref<InstanceType<typeof TaskEmployeeGrid> | null>(null)

function handleEmployeeSelected(_employee: any) {
  // Handled inline in TaskEmployeeGrid
}

function submitAssign() {
  if (!selectedMemberId.value) return
  emit('assign', selectedMemberId.value)
  showAddEmployeeDialog.value = false
  selectedMemberId.value = null
  setTimeout(() => employeeGridRef.value?.reload?.(), 300)
}

function showJoinRequestDialog() {
  dialogMode.value = 'join'
}

function showCancelDialog() {
  dialogMode.value = 'cancel'
}

function submitJoinRequest() {
  if (props.task) {
    emit('join-request', props.task)
    dialogMode.value = 'view'
  }
}

function submitCancelTask() {
  if (props.task) {
    emit('cancel', props.task)
    dialogMode.value = 'view'
  }
}

function submitCancelMyRequest() {
  if (props.task) emit('cancel-request', props.task)
}

function submitCheckIn() {
  if (props.task) emit('check-in', props.task)
}

function submitCheckOut() {
  if (props.task) emit('check-out', props.task)
}

function approveRequest(request: JoinRequest) {
  emit('approve', request)
  setTimeout(() => employeeGridRef.value?.reload?.(), 300)
}

function rejectRequest(request: JoinRequest) {
  emit('reject', request)
  setTimeout(() => employeeGridRef.value?.reload?.(), 300)
}

function submitComplete() {
  if (props.task) emit('complete', props.task)
}

function confirmDeleteTask() {
  if (!props.task?.id) return
  $q.dialog({
    title: t('task.deleteConfirmTitle'),
    message: t('task.deleteConfirmMessage', { title: props.task.title }),
    cancel: true,
    persistent: true,
    ok: { color: 'negative', label: t('common.delete') }
  }).onOk(() => {
    if (props.task) emit('delete', props.task)
  })
}

const currentForm = computed<Task>({
  get() {
    return dialogMode.value === 'add' ? addForm.value : form.value
  },
  set(val: Task) {
    if (dialogMode.value === 'add') addForm.value = val
    else form.value = val
  }
})

watch(() => props.shops, (newShops) => {
  if (dialogMode.value === 'add' && !addForm.value.shopId && newShops && newShops.length > 0) {
    addForm.value.shopId = newShops[0].id ?? null
  }
})

const endDateTimeRule = computed(() => {
  const check = endAfterStartRule(
    currentForm.value.startDateTime,
    currentForm.value.endDateTime,
  )
  if (check === true) return true
  return t('task.validation.endAfterStart')
})

function normalizePayload(raw: Task): Task {
  const statusVal = typeof raw.status === 'object' && raw.status !== null
    ? (raw.status as any).value
    : raw.status
  return {
    ...raw,
    title: raw.title.trim(),
    status: statusVal || TaskStatus.OPEN,
    workerCount: Math.max(1, Number(raw.workerCount) || 1),
    teamId: raw.teamId || props.teams?.[0]?.id || userStore.user?.teamId || 0,
  }
}

function handleFormSubmit() {
  if (endDateTimeRule.value !== true) return
  if (dialogMode.value === 'add') {
    emit('add', normalizePayload(addForm.value))
  } else if (dialogMode.value === 'edit') {
    emit('submit', normalizePayload(form.value))
  }
}

function handleCancel() {
  if (dialogMode.value === 'edit' && props.initialMode !== 'edit') {
    dialogMode.value = 'view'
  } else {
    isOpen.value = false
  }
}

// Map rendering (safe ref-based, lazily imports Leaflet only when expanded)
async function renderShopMap() {
  if (!mapExpanded.value || !currentForm.value.shopId) {
    cleanupMap()
    return
  }

  const shop = props.shops?.find((s) => s.id === currentForm.value.shopId)
  if (!shop) return

  const lat = shop.latitude ?? 37.5665
  const lng = shop.longitude ?? 126.9780

  await nextTick()
  if (!mapContainerRef.value) return

  const [{ default: L }] = await Promise.all([
    import('leaflet'),
    import('leaflet/dist/leaflet.css'),
  ])

  if (!mapContainerRef.value) return

  if (!map.value) {
    map.value = L.map(mapContainerRef.value).setView([lat, lng], 15)
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '© OpenStreetMap contributors'
    }).addTo(map.value)
  } else {
    map.value.setView([lat, lng], 15)
    map.value.invalidateSize()
  }

  if (marker.value) {
    marker.value.setLatLng([lat, lng])
  } else {
    marker.value = L.marker([lat, lng]).addTo(map.value)
  }

  marker.value.bindPopup(`<b>${shop.name}</b><br>${shop.region || ''}`).openPopup()
}

watch([mapExpanded, () => currentForm.value.shopId], () => {
  void renderShopMap()
})

onBeforeUnmount(() => {
  cleanupMap()
})
</script>
