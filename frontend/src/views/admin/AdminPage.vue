<template>
  <q-page class="admin-page" :data-testid="testId">
    <div class="admin-page__inner">
      <header class="admin-page__header">
        <div class="admin-page__heading">
          <h1 class="admin-page__title">{{ title }}</h1>
          <p v-if="subtitle" class="admin-page__subtitle">{{ subtitle }}</p>
        </div>
        <div class="admin-page__actions">
          <slot name="actions" />
          <div id="workschd-page-actions" />
        </div>
        <div class="admin-page__toolbar">
          <slot name="toolbar" />
          <div id="workschd-page-toolbar" />
        </div>
      </header>
      <div class="admin-page__body">
        <slot />
      </div>
    </div>
  </q-page>
</template>

<script setup lang="ts">
defineProps<{
  title: string
  subtitle?: string
  testId?: string
}>()
</script>
