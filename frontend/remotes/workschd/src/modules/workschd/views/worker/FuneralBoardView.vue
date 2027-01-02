<template>
  <WorkschdPage
    :title="t('funeral.title')"
    :subtitle="t('funeral.subtitle')"
    test-id="funeral-board"
    body-class="funeral-board"
  >
    <template #actions>
      <span v-if="lastScrapedAt" class="workschd-page__meta">
        {{ t('funeral.lastUpdated', { date: formatDate(lastScrapedAt) }) }}
      </span>
      <q-btn
        v-if="isTeamLeader"
        class="workschd-btn"
        unelevated
        no-caps
        dense
        :loading="scraping"
        :label="t('funeral.refresh')"
        @click="handleScrape"
      />
    </template>
    <template #toolbar>
      <div class="workschd-segmented" role="group" :aria-label="t('funeral.title')" style="max-width: 320px">
        <button
          v-for="reg in regions"
          :key="reg.value"
          type="button"
          class="workschd-segmented__btn"
          :class="{ 'workschd-segmented__btn--active': selectedRegion === reg.value }"
          :aria-pressed="selectedRegion === reg.value"
          @click="selectRegion(reg.value)"
        >
          {{ reg.label }}
        </button>
      </div>
      <q-input
        v-model="searchQuery"
        dense
        outlined
        clearable
        :placeholder="t('funeral.searchPlaceholder')"
      >
        <template #prepend>
          <q-icon name="search" size="16px" />
        </template>
      </q-input>
    </template>

    <q-banner v-if="scrapeReport" class="funeral-board__toast bg-grey-10 text-white" rounded>
      {{ t('funeral.scrapeComplete', { total: scrapeReport.totalScraped, sites: scrapeReport.bySource.length }) }}
      <span v-if="scrapeReport.errors.length">{{ t('funeral.scrapeErrors', { count: scrapeReport.errors.length }) }}</span>
      <template #action>
        <q-btn flat dense :label="t('common.close')" @click="scrapeReport = null" />
      </template>
    </q-banner>

    <div class="funeral-board__split">
      <aside class="funeral-board__homes">
        <div v-if="filteredHomes.length === 0" class="workschd-page__meta">{{ t('funeral.noHomes') }}</div>
        <button
          v-for="home in filteredHomes"
          :key="home.id"
          type="button"
          class="funeral-home-item"
          :class="{ 'funeral-home-item--active': selectedHome?.id === home.id }"
          @click="selectHome(home)"
        >
          <span class="funeral-home-item__name">{{ home.name }}</span>
          <span v-if="home.district" class="region-badge" :class="(home.region || '').toLowerCase()">{{ home.district }}</span>
        </button>
      </aside>

      <section class="funeral-board__rooms">
        <div v-if="loading" class="funeral-board__empty">
          <q-spinner size="36px" color="grey-8" />
          <p>{{ t('funeral.loading') }}</p>
        </div>
        <div v-else-if="!selectedHome" class="funeral-board__empty">
          <p>{{ t('funeral.selectHomePrompt') }}</p>
        </div>
        <div v-else>
          <div class="funeral-board__rooms-title">{{ t('funeral.roomsTitle', { name: selectedHome.name }) }}</div>
          <div class="funeral-room-grid">
            <button
              v-for="room in roomsForSelectedHome"
              :key="room.key"
              type="button"
              class="funeral-room"
              :class="{ 'funeral-room--busy': Boolean(room.funeral), 'funeral-room--empty': !room.funeral }"
              @click="openRoom(room)"
            >
              <div class="funeral-room__head">
                <div class="funeral-room__label">{{ room.label }}</div>
                <span v-if="room.funeral?.taskId" class="linked-badge">{{ t('funeral.linked') }}</span>
              </div>
              <div v-if="room.funeral" class="funeral-room__name">{{ t('funeral.detail.deceasedPrefix', { name: room.funeral.deceasedName }) }}</div>
              <div v-else class="funeral-room__empty">{{ t('funeral.roomEmpty') }}</div>
              <div v-if="isTeamLeader && !room.funeral" class="funeral-room__action">{{ t('funeral.registerEvent') }}</div>
            </button>
          </div>
        </div>
      </section>
    </div>

    <FuneralDetailModal
      v-if="selectedFuneral"
      :funeral="selectedFuneral"
      :is-team-leader="isTeamLeader"
      @close="selectedFuneral = null"
      @task-created="onTaskCreated"
    />
  </WorkschdPage>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from 'vue';
import { useI18n } from 'vue-i18n';
import { useQuasar } from 'quasar';
import { useUserStore } from '@/stores/common/store_user';
import scraperApi, { FuneralHome, ScrapedFuneral, ScrapeReport } from '@/modules/workschd/api/api-scraper';
import FuneralDetailModal from '@/modules/workschd/components/dialog/FuneralDetailModal.vue';
import WorkschdPage from '@/modules/workschd/components/WorkschdPage.vue';
import { matchesRoomNumber } from '@/modules/workschd/utils/task-workflow';

const { t } = useI18n();
const $q = useQuasar();
const userStore = useUserStore();

const funerals = ref<ScrapedFuneral[]>([]);
const homes = ref<FuneralHome[]>([]);
const loading = ref(false);
const scraping = ref(false);
const scrapeReport = ref<ScrapeReport | null>(null);
const selectedFuneral = ref<ScrapedFuneral | null>(null);
const selectedHome = ref<FuneralHome | null>(null);
const selectedRegion = ref<'ALL' | 'INCHEON' | 'BUCHEON'>('ALL');
const searchQuery = ref('');
const lastScrapedAt = ref<string | null>(null);

const regions = computed(() => [
  { label: t('funeral.region.all'), value: 'ALL' as const },
  { label: t('funeral.region.incheon'), value: 'INCHEON' as const },
  { label: t('funeral.region.bucheon'), value: 'BUCHEON' as const }
]);

const isTeamLeader = computed(() => userStore.isTeamLeader);

const filteredHomes = computed(() => {
  const q = searchQuery.value.trim().toLowerCase();
  if (!q) return homes.value;
  return homes.value.filter((home) =>
    (home.name || '').toLowerCase().includes(q)
    || (home.district || '').toLowerCase().includes(q)
    || (home.address || '').toLowerCase().includes(q)
  );
});

const roomsForSelectedHome = computed(() => {
  const home = selectedHome.value;
  if (!home) return [];
  const homeFunerals = funerals.value.filter((funeral) => funeral.funeralHomeName === home.name);
  const labels = new Set<string>();
  const count = home.roomCount && home.roomCount > 0 ? home.roomCount : 0;
  for (let i = 1; i <= count; i++) labels.add(String(i));
  for (const funeral of homeFunerals) {
    if (funeral.roomNumber) labels.add(funeral.roomNumber);
  }
  if (labels.size === 0) {
    return homeFunerals.map((funeral) => ({
      key: `f-${funeral.id}`,
      rawRoom: funeral.roomNumber || '',
      label: funeral.roomNumber || t('funeral.labels.room'),
      funeral,
    }));
  }
  return [...labels].map((label) => ({
    key: label,
    rawRoom: label,
    label: t('funeral.roomNumberLabel', { num: label }),
    funeral: homeFunerals.find((funeral) => matchesRoomNumber(funeral.roomNumber, label)) ?? null,
  }));
});

async function fetchHomes() {
  try {
    const res = await scraperApi.getFuneralHomes({
      region: selectedRegion.value === 'ALL' ? undefined : selectedRegion.value,
      page: 0,
      size: 100,
    });
    homes.value = res.data.content ?? [];
    if (!selectedHome.value && homes.value.length) selectedHome.value = homes.value[0];
    if (selectedHome.value && !homes.value.some((home) => home.id === selectedHome.value?.id)) {
      selectedHome.value = homes.value[0] ?? null;
    }
  } catch (e) {
    console.error('Failed to fetch funeral homes:', e);
  }
}

async function fetchFunerals() {
  loading.value = true;
  try {
    const res = await scraperApi.getScrapedFunerals({
      region: selectedRegion.value === 'ALL' ? undefined : selectedRegion.value,
      funeralHomeName: selectedHome.value?.name,
      page: 0,
      size: 100
    });
    funerals.value = res.data.content;
    if (funerals.value.length > 0) {
      lastScrapedAt.value = funerals.value[0].scrapedAt;
    }
  } catch (e) {
    console.error('Failed to fetch funerals:', e);
  } finally {
    loading.value = false;
  }
}

async function handleScrape() {
  if (scraping.value) return;
  scraping.value = true;
  scrapeReport.value = null;
  try {
    const res = await scraperApi.triggerScrape();
    scrapeReport.value = res.data.report;
    await fetchFunerals();
    setTimeout(() => { scrapeReport.value = null; }, 6000);
  } catch (e: any) {
    console.error('Scrape failed:', e);
    $q.notify({
      type: 'negative',
      message: e?.response?.data?.message || t('funeral.detail.scrapeFailed'),
    });
  } finally {
    scraping.value = false;
  }
}

function selectRegion(region: 'ALL' | 'INCHEON' | 'BUCHEON') {
  if (selectedRegion.value === region) return;
  selectedRegion.value = region;
  onRegionChange();
}

function onRegionChange() {
  selectedHome.value = null;
  fetchHomes().then(() => fetchFunerals());
}

function selectHome(home: FuneralHome) {
  selectedHome.value = home;
  fetchFunerals();
}

function openRoom(room: { label: string; rawRoom?: string; funeral: ScrapedFuneral | null }) {
  if (room.funeral) {
    selectedFuneral.value = room.funeral;
    return;
  }
  if (!isTeamLeader.value || !selectedHome.value) return;
  selectedFuneral.value = {
    id: 0,
    funeralHomeId: selectedHome.value.id,
    funeralHomeName: selectedHome.value.name,
    funeralHomeUrl: selectedHome.value.homeUrl,
    region: selectedHome.value.region,
    deceasedName: '',
    roomNumber: room.rawRoom ?? room.label,
    scrapedAt: new Date().toISOString(),
  };
}

function onTaskCreated(taskId: number) {
  if (selectedFuneral.value) {
    selectedFuneral.value = { ...selectedFuneral.value, taskId };
  }
  fetchFunerals();
}

function formatDate(iso: string): string {
  return new Date(iso).toLocaleString(undefined, {
    month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit'
  });
}

onMounted(async () => {
  await fetchHomes();
  await fetchFunerals();
});
</script>
