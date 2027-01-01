<script setup lang="ts">
import { ref, reactive, onMounted, onUnmounted } from 'vue';
import { useI18n } from 'vue-i18n';
import { loadLanaguageAsync } from '@/locales/i18n';
import { useRoute } from 'vue-router';
import { z } from 'zod';
import api from '../api/api-aipr';

const route = useRoute();
const { t } = useI18n();

const queryLocale = route.query.locale as string;
if (queryLocale === 'ko' || queryLocale === 'en' || queryLocale === 'ja') {
  void loadLanaguageAsync(queryLocale);
}

// ── Schema ────────────────────────────────────────────────────────────────────
const Schema = z.object({
  title:         z.string().min(1),
  body:          z.string().min(10),
  reporterEmail: z.string().email().optional().or(z.literal('')),
});

// ── State ─────────────────────────────────────────────────────────────────────
const form = reactive({ title: '', body: '', reporterEmail: (route.query.email as string) || '' });
const errors = reactive<Record<string, string>>({ title: '', body: '', reporterEmail: '', file: '' });
const file = ref<File | null>(null);
const isSubmitting = ref(false);
const isSubmitted = ref(false);

// ── PostMessage helper ────────────────────────────────────────────────────────
function sendToParent(msg: { type: string; payload?: any }) {
  window.parent.postMessage(msg, '*');
}

// ── Lifecycle ─────────────────────────────────────────────────────────────────
let resizeObserver: ResizeObserver | null = null;

onMounted(() => {
  sendToParent({ type: 'ready' });

  // Keyboard Esc to close
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') sendToParent({ type: 'close' });
  });

  // Notify parent of height updates
  resizeObserver = new ResizeObserver(() => {
    sendToParent({
      type: 'resize',
      payload: { height: document.body.scrollHeight }
    });
  });
  resizeObserver.observe(document.body);
});

onUnmounted(() => {
  if (resizeObserver) {
    resizeObserver.disconnect();
  }
});

// ── File handling ─────────────────────────────────────────────────────────────
function onFileChange(e: Event) {
  const f = (e.target as HTMLInputElement).files?.[0] ?? null;
  errors.file = '';
  if (f) {
    if (!f.type.startsWith('image/')) {
      errors.file = t('aipr.widget.errorFile');
      file.value = null;
      return;
    }
    if (f.size > 10 * 1024 * 1024) {
      errors.file = t('aipr.widget.errorFile');
      file.value = null;
      return;
    }
  }
  file.value = f;
}

// ── Submit ────────────────────────────────────────────────────────────────────
async function handleFormSubmit() {
  errors.title = '';
  errors.body = '';
  errors.reporterEmail = '';
  errors.file = '';

  const parsed = Schema.safeParse(form);
  if (!parsed.success) {
    const fieldErrors = z.flattenError(parsed.error).fieldErrors;
    if (fieldErrors.title?.[0]) errors.title = fieldErrors.title[0];
    if (fieldErrors.body?.[0]) errors.body = fieldErrors.body[0];
    if (fieldErrors.reporterEmail?.[0]) errors.reporterEmail = fieldErrors.reporterEmail[0];
    return;
  }

  isSubmitting.value = true;
  try {
    let attachmentS3Keys: { s3Key: string; mime: string; size: number }[] = [];

    // 1. Get S3 presigned URL and upload file if present
    if (file.value) {
      const presignRes = await api.post<{ uploadUrl: string; s3Key: string; mime: string }>(
        '/feedback/presign',
        { filename: file.value.name, mime: file.value.type, size: file.value.size }
      );
      await fetch(presignRes.uploadUrl, { method: 'PUT', body: file.value });
      attachmentS3Keys = [{ s3Key: presignRes.s3Key, mime: presignRes.mime, size: file.value.size }];
    }

    // 2. Submit issue to API
    const res = await api.post<{ id: string; status: string }>('/feedback', {
      ...parsed.data,
      reporterEmail: parsed.data.reporterEmail || undefined,
      attachmentS3Keys,
    });

    isSubmitted.value = true;
    sendToParent({ type: 'submitted', payload: { issueId: res.id } });
    setTimeout(() => sendToParent({ type: 'close' }), 2000);
  } catch (err: any) {
    errors.body = err.message || t('aipr.widget.submitFailed');
  } finally {
    isSubmitting.value = false;
  }
}
</script>

<template>
  <div class="widget-root" role="dialog" aria-modal="true" :aria-label="t('aipr.widget.title')">
    <header class="widget-header">
      <h1 class="widget-title">{{ t('aipr.widget.title') }}</h1>
      <button
        class="btn-close"
        :aria-label="t('aipr.widget.close')"
        @click="sendToParent({ type: 'close' })"
      >
        <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
          <path d="M1 1l14 14M15 1L1 15" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>
        </svg>
      </button>
    </header>

    <!-- Success -->
    <div v-if="isSubmitted" class="success-state" role="status" aria-live="polite">
      <svg class="success-icon" viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <circle cx="12" cy="12" r="11" stroke="#30d158" stroke-width="1.5"/>
        <path d="M7 12l3.5 3.5L17 8" stroke="#30d158" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>
      </svg>
      <p class="success-msg">{{ t('aipr.widget.success') }}</p>
    </div>

    <!-- Form -->
    <form v-else class="widget-form" novalidate @submit.prevent="handleFormSubmit">
      <div class="field">
        <label for="fb-title" class="label">{{ t('aipr.widget.labelTitle') }} <span aria-hidden="true">*</span></label>
        <input
          id="fb-title"
          v-model="form.title"
          type="text"
          :class="['input', { 'error-input': errors.title }]"
          maxlength="200"
          autocomplete="off"
          :aria-describedby="errors.title ? 'err-title' : undefined"
          :aria-invalid="!!errors.title"
        />
        <span id="err-title" class="error-msg" role="alert" v-if="errors.title">{{ errors.title }}</span>
      </div>

      <div class="field">
        <label for="fb-body" class="label">{{ t('aipr.widget.labelBody') }} <span aria-hidden="true">*</span></label>
        <textarea
          id="fb-body"
          v-model="form.body"
          rows="5"
          :class="['textarea', { 'error-input': errors.body }]"
          maxlength="10000"
          :aria-describedby="errors.body ? 'err-body' : undefined"
          :aria-invalid="!!errors.body"
        />
        <span id="err-body" class="error-msg" role="alert" v-if="errors.body">{{ errors.body }}</span>
      </div>

      <div class="field">
        <label for="fb-email" class="label">{{ t('aipr.widget.labelEmail') }}</label>
        <input
          id="fb-email"
          v-model="form.reporterEmail"
          type="email"
          :class="['input', { 'error-input': errors.reporterEmail }]"
          autocomplete="email"
          :aria-describedby="errors.reporterEmail ? 'err-email' : undefined"
          :aria-invalid="!!errors.reporterEmail"
        />
        <span id="err-email" class="error-msg" role="alert" v-if="errors.reporterEmail">{{ errors.reporterEmail }}</span>
      </div>

      <div class="field">
        <label for="fb-file" class="label">{{ t('aipr.widget.labelFile') }}</label>
        <input
          id="fb-file"
          type="file"
          accept="image/*"
          class="file-input"
          :aria-describedby="errors.file ? 'err-file' : undefined"
          @change="onFileChange"
        />
        <span v-if="file" class="file-name">📎 {{ file.name }}</span>
        <span id="err-file" class="error-msg" role="alert" v-if="errors.file">{{ errors.file }}</span>
      </div>

      <button
        type="submit"
        class="btn-submit"
        :disabled="isSubmitting"
        :aria-busy="isSubmitting"
      >
        {{ isSubmitting ? t('aipr.widget.submitting') : t('aipr.widget.submit') }}
      </button>
    </form>
  </div>
</template>

<style scoped>
.widget-root {
  display: flex;
  flex-direction: column;
  min-height: 100vh;
  padding: 20px;
  background: var(--voy-surface);
  font-family: var(--voy-font);
  color: var(--voy-text);
}

.widget-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 20px;
}

.widget-title {
  margin: 0;
  font-size: 18px;
  font-weight: 600;
  letter-spacing: -0.02em;
  color: var(--voy-text);
}

.btn-close {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 28px;
  border: none;
  border-radius: 50%;
  background: var(--voy-bg);
  color: var(--voy-text-muted);
  cursor: pointer;
  transition: background 0.15s, color 0.15s;
}

.btn-close:hover {
  background: var(--voy-surface-raised);
  color: var(--voy-text);
}

.widget-form {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.field {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.label {
  font-size: 13px;
  font-weight: 500;
  color: var(--voy-text-secondary);
}

.input, .textarea {
  width: 100%;
  padding: 10px 12px;
  border: 1px solid var(--voy-border-strong);
  border-radius: 8px;
  font-size: 14px;
  transition: border-color 0.15s, box-shadow 0.15s;
  outline: none;
  background-color: var(--voy-surface);
  color: var(--voy-text);
}

.input:focus, .textarea:focus {
  border-color: var(--voy-primary);
  box-shadow: 0 0 0 3px var(--voy-primary-muted);
}

.error-input {
  border-color: var(--voy-error);
}

.error-input:focus {
  border-color: var(--voy-error);
  box-shadow: 0 0 0 3px rgba(255, 59, 48, 0.15);
}

.error-msg {
  font-size: 12px;
  color: var(--voy-error);
}

.file-input {
  padding: 4px 0;
  cursor: pointer;
  font: inherit;
  font-size: 13px;
  color: var(--voy-text-muted);
}

.file-name {
  font-size: 12px;
  color: var(--voy-text-muted);
  margin-top: -4px;
}

.btn-submit {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 100%;
  height: 44px;
  border: none;
  border-radius: 8px;
  background-color: var(--voy-primary);
  color: var(--voy-text-inverse);
  font-size: 15px;
  font-weight: 600;
  cursor: pointer;
  transition: background-color 0.15s;
}

.btn-submit:hover:not(:disabled) {
  background-color: var(--voy-primary-dark);
}

.btn-submit:disabled {
  background-color: var(--voy-text-muted);
  cursor: not-allowed;
}

.success-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 16px;
  flex: 1;
  text-align: center;
  padding: 40px 0;
}

.success-icon {
  width: 48px;
  height: 48px;
}

.success-msg {
  margin: 0;
  font-size: 15px;
  font-weight: 500;
  color: var(--voy-text);
}
</style>
