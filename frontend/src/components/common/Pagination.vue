<template>
  <div class="pagination-bar">
    <q-pagination
      v-model="currentPage"
      :max="Math.max(1, totalPages)"
      :max-pages="5"
      boundary-links
      direction-links
      @update:model-value="onPageChange"
    />

    <q-select
      v-model="pageSize"
      :options="pageSizeOptions"
      :label="t('common.itemsPerPage', 'Items / page')"
      dense
      outlined
      options-dense
      class="pagination-bar__size"
      @update:model-value="onPageSizeChange"
    />
  </div>
</template>

<script setup lang="ts">
import { onMounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'

const { t } = useI18n()

const props = defineProps({
  totalItems: {
    type: Number,
    required: true
  },
  initialPage: {
    type: Number,
    default: 1
  },
  initialPageSize: {
    type: Number,
    default: 10
  },
  pageSizeOptions: {
    type: Array,
    default: () => [5, 10, 20, 50, 100]
  },
  emitOnMount: {
    type: Boolean,
    default: true
  }
})

const emit = defineEmits(['page-change'])

const currentPage = ref(props.initialPage)
const pageSize = ref(props.initialPageSize)
const totalPages = ref(Math.max(1, Math.ceil(props.totalItems / pageSize.value)))

watch(() => props.totalItems, (newValue) => {
  totalPages.value = Math.max(1, Math.ceil(newValue / pageSize.value))

  if (currentPage.value > totalPages.value && totalPages.value > 0) {
    currentPage.value = totalPages.value
    onPageChange(currentPage.value)
  }
})

watch(() => props.initialPage, (newPage) => {
  if (newPage >= 1 && newPage !== currentPage.value) {
    currentPage.value = newPage
  }
})

watch(pageSize, (newValue) => {
  totalPages.value = Math.max(1, Math.ceil(props.totalItems / newValue))

  if (currentPage.value > totalPages.value && totalPages.value > 0) {
    currentPage.value = totalPages.value
  }
})

function onPageChange(page: number) {
  emit('page-change', {
    page: page - 1,
    size: pageSize.value
  })
}

function onPageSizeChange(size: number) {
  currentPage.value = 1
  emit('page-change', {
    page: 0,
    size
  })
}

onMounted(() => {
  if (props.emitOnMount) {
    emit('page-change', {
      page: currentPage.value - 1,
      size: pageSize.value
    })
  }
})
</script>
