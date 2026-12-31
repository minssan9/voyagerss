<template>
  <img class="page-vision__thumb" :src="src || undefined" />
</template>

<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue'
import { getJudgeImage } from '@/modules/vision/api/api-vision'

const props = defineProps<{ filename: string }>()
const src = ref('')
let unmounted = false

onMounted(async () => {
  const blob = await getJudgeImage(props.filename)
  if (blob && !unmounted) src.value = URL.createObjectURL(blob)
})
onBeforeUnmount(() => {
  unmounted = true
  if (src.value) URL.revokeObjectURL(src.value)
})
</script>
