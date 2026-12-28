<template>
  <WorkschdPage
    :title="t('systemConfig.title')"
    :subtitle="t('systemConfig.subtitle')"
    test-id="admin-system-config"
  >
    <template #actions>
      <q-btn
        class="workschd-btn q-mr-sm"
        unelevated
        no-caps
        dense
        icon="refresh"
        :label="t('systemConfig.reloadCache')"
        :loading="reloading"
        @click="reloadCache"
      />
    </template>
    <template #toolbar>
      <q-tabs v-model="tab" dense no-caps align="left" indicator-color="primary" class="text-primary">
        <q-tab name="integrations" :label="t('systemConfig.tabs.integrations')" data-testid="admin-config-tab-integrations" />
        <q-tab name="collection" :label="t('systemConfig.tabs.collection')" data-testid="admin-config-tab-collection" />
        <q-tab name="site" :label="t('systemConfig.tabs.site')" data-testid="admin-config-tab-site" />
        <q-tab name="payment" :label="t('systemConfig.tabs.payment')" data-testid="admin-config-tab-payment" />
        <q-tab name="security" :label="t('systemConfig.tabs.security')" data-testid="admin-config-tab-security" />
      </q-tabs>
    </template>

    <q-banner v-if="loadError" class="bg-negative text-white q-mb-md" rounded>
      {{ loadError }}
    </q-banner>

    <div v-if="tab === 'integrations'">
      <q-card flat bordered class="q-mb-lg">
        <q-card-section>
          <div class="text-subtitle1">{{ t('systemConfig.smtpSection') }}</div>
          <div class="text-caption text-grey-7">{{ t('systemConfig.smtpHint') }}</div>
        </q-card-section>
        <q-separator />
        <q-card-section class="q-gutter-md">
          <q-input v-model="smtp.SMTP_HOST" label="SMTP_HOST" outlined dense stack-label />
          <q-input v-model="smtp.SMTP_PORT" label="SMTP_PORT" outlined dense stack-label />
          <q-input v-model="smtp.SMTP_USER" label="SMTP_USER" outlined dense stack-label />
          <q-input v-model="smtp.SMTP_PASS" label="SMTP_PASS" type="password" outlined dense stack-label autocomplete="off" />
          <q-input v-model="smtp.SMTP_FROM" label="SMTP_FROM" outlined dense stack-label />
          <div class="row q-gutter-sm">
            <q-btn unelevated no-caps color="primary" :label="t('systemConfig.saveSmtp')" :loading="savingSmtp" data-testid="admin-smtp-save" @click="saveSmtp" />
            <q-btn outline no-caps :label="t('systemConfig.test')" :loading="testingId === 'smtp'" data-testid="admin-integration-test-smtp" @click="runTest('smtp')" />
          </div>
        </q-card-section>
      </q-card>

      <q-card flat bordered class="q-mb-lg">
        <q-card-section>
          <div class="text-subtitle1">{{ t('systemConfig.kakaoSection') }}</div>
          <div class="text-caption text-grey-7">{{ t('systemConfig.kakaoHint') }}</div>
        </q-card-section>
        <q-separator />
        <q-card-section>
          <q-toggle
            v-model="kakaoEnabled"
            :label="t('systemConfig.kakaoEnabled')"
            color="primary"
            data-testid="config-kakao-notifications"
          />
          <q-btn
            class="q-mt-md"
            unelevated
            no-caps
            color="primary"
            :label="t('systemConfig.saveAll')"
            :loading="savingKakao"
            data-testid="config-kakao-save"
            @click="saveKakao"
          />
        </q-card-section>
      </q-card>

      <q-card flat bordered>
        <q-card-section>
          <div class="text-subtitle1">{{ t('systemConfig.integrationsSection') }}</div>
          <div class="text-caption text-grey-7">{{ t('systemConfig.integrationsHint') }}</div>
        </q-card-section>
        <q-separator />
        <q-list>
          <q-item v-for="item in integrations" :key="item.id">
            <q-item-section>
              <q-item-label>{{ t(`systemConfig.integration.${item.id}`) }}</q-item-label>
              <q-item-label caption>
                {{ item.configured ? t('systemConfig.configured') : t('systemConfig.notConfigured') }}
                · {{ item.source === 'db' ? t('systemConfig.sourceDb') : t('systemConfig.sourceEnv') }}
              </q-item-label>
            </q-item-section>
            <q-item-section side>
              <q-btn
                outline
                dense
                no-caps
                :label="t('systemConfig.test')"
                :loading="testingId === item.id"
                :data-testid="`admin-integration-test-${item.id}`"
                @click="runTest(item.id)"
              />
            </q-item-section>
          </q-item>
        </q-list>
      </q-card>
    </div>

    <div v-else>
      <q-card flat bordered>
        <q-list>
          <q-item v-for="item in tabCatalog" :key="item.key">
            <q-item-section>
              <q-item-label>{{ item.key }}</q-item-label>
              <q-item-label caption>{{ item.description }}</q-item-label>
            </q-item-section>
            <q-item-section side>
              <span>{{ displayValue(item) }}</span>
            </q-item-section>
          </q-item>
        </q-list>
      </q-card>
    </div>
  </WorkschdPage>
</template>

<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { useQuasar } from 'quasar';
import WorkschdPage from '@/modules/workschd/components/WorkschdPage.vue';
import {
  ensureConfigCatalog,
  fetchConfigCatalog,
  fetchConfigValue,
  fetchIntegrations,
  reloadSystemConfig,
  saveConfigValue,
  testIntegration,
  type ConfigCatalogItem,
  type IntegrationStatus,
} from '@/modules/workschd/api/api-system-config';

const { t } = useI18n();
const $q = useQuasar();

const tab = ref('integrations');
const catalog = ref<ConfigCatalogItem[]>([]);
const values = reactive<Record<string, string>>({});
const integrations = ref<IntegrationStatus[]>([]);
const reloading = ref(false);
const savingSmtp = ref(false);
const testingId = ref('');
const loadError = ref('');

const smtp = reactive({
  SMTP_HOST: '',
  SMTP_PORT: '',
  SMTP_USER: '',
  SMTP_PASS: '',
  SMTP_FROM: '',
});
const savingKakao = ref(false);

const TAB_CATEGORIES: Record<string, string[]> = {
  collection: ['finance', 'primary_data', 'scraper', 'scheduler', 'dart_alert', 'workschd'],
  site: ['app', 'frontend', 'docs', 'oauth2'],
  payment: ['payment', 'frontend'],
  security: ['security', 'jwt', 'logging', 'cache', 'sms', 'telegram', 'notifications', 'ai'],
};

const tabCatalog = computed(() => {
  const cats = TAB_CATEGORIES[tab.value] ?? [];
  return catalog.value.filter((item) => {
    if (!cats.includes(item.category)) return false;
    if (tab.value === 'payment') {
      return item.category === 'payment' || item.key.startsWith('PADDLE_');
    }
    if (tab.value === 'site') {
      return item.category !== 'frontend' || !item.key.startsWith('PADDLE_');
    }
    return item.key !== 'MFA_ENCRYPTION_KEY' && !item.key.startsWith('JWT_');
  });
});

const kakaoEnabled = computed({
  get: () => values.WORKSCHD_KAKAO_NOTIFICATIONS_ENABLED === 'true',
  set: (v: boolean) => {
    values.WORKSCHD_KAKAO_NOTIFICATIONS_ENABLED = v ? 'true' : 'false';
  },
});

function displayValue(item: ConfigCatalogItem): string {
  if (item.isSecret) return values[item.key] ? t('systemConfig.configured') : t('systemConfig.notConfigured');
  return values[item.key] || '—';
}

async function saveKakao(): Promise<void> {
  savingKakao.value = true;
  try {
    await saveConfigValue('WORKSCHD_KAKAO_NOTIFICATIONS_ENABLED', {
      value: kakaoEnabled.value ? 'true' : 'false',
      category: 'workschd',
    });
    await reloadSystemConfig();
    $q.notify({ type: 'positive', message: t('systemConfig.saveSuccess') });
    await loadPage();
  } catch (e: unknown) {
    $q.notify({ type: 'negative', message: e instanceof Error ? e.message : t('systemConfig.saveError') });
  } finally {
    savingKakao.value = false;
  }
}


async function loadPage(): Promise<void> {
  loadError.value = '';
  try {
    await ensureConfigCatalog([]);
    catalog.value = await fetchConfigCatalog([]);
    for (const item of catalog.value) {
      const detail = await fetchConfigValue(item.key);
      values[item.key] = detail?.value || (item.key === 'WORKSCHD_KAKAO_NOTIFICATIONS_ENABLED' ? 'false' : '');
    }
    smtp.SMTP_HOST = values.SMTP_HOST ?? '';
    smtp.SMTP_PORT = values.SMTP_PORT ?? '';
    smtp.SMTP_USER = values.SMTP_USER ?? '';
    smtp.SMTP_PASS = '';
    smtp.SMTP_FROM = values.SMTP_FROM ?? '';
    integrations.value = (await fetchIntegrations()).filter((item) => item.id !== 'smtp');
  } catch (e: unknown) {
    loadError.value = e instanceof Error ? e.message : String(e);
  }
}

async function saveSmtp(): Promise<void> {
  savingSmtp.value = true;
  try {
    for (const key of Object.keys(smtp) as (keyof typeof smtp)[]) {
      if (key === 'SMTP_PASS' && !smtp.SMTP_PASS.trim()) continue;
      await saveConfigValue(key, {
        value: smtp[key],
        category: 'smtp',
        isEncrypted: key === 'SMTP_USER' || key === 'SMTP_PASS',
      });
    }
    await reloadSystemConfig();
    $q.notify({ type: 'positive', message: t('systemConfig.saveSuccess') });
    await loadPage();
  } catch (e: unknown) {
    $q.notify({ type: 'negative', message: e instanceof Error ? e.message : t('systemConfig.saveError') });
  } finally {
    savingSmtp.value = false;
  }
}

async function runTest(id: string): Promise<void> {
  testingId.value = id;
  try {
    const result = await testIntegration(id);
    $q.notify({ type: result.ok ? 'positive' : 'negative', message: result.message });
  } catch (e: unknown) {
    $q.notify({ type: 'negative', message: e instanceof Error ? e.message : t('systemConfig.testError') });
  } finally {
    testingId.value = '';
  }
}

async function reloadCache(): Promise<void> {
  reloading.value = true;
  try {
    await reloadSystemConfig();
    $q.notify({ type: 'positive', message: t('systemConfig.reloadSuccess') });
    await loadPage();
  } catch (e: unknown) {
    $q.notify({
      type: 'negative',
      message: e instanceof Error ? e.message : t('systemConfig.reloadError'),
    });
  } finally {
    reloading.value = false;
  }
}

onMounted(() => {
  void loadPage();
});
</script>
