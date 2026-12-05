<template>
  <figure class="pf-shot" :class="`pf-shot--${variant}`">
    <div class="pf-shot__bar" aria-hidden="true">
      <span /><span /><span />
      <em class="pf-shot__url">{{ url }}</em>
    </div>

    <!-- 실제 화면이 아닌 익명 목업: 데이터·로고 없음 -->
    <div class="pf-shot__body" aria-hidden="true">
      <template v-if="variant === 'crm'">
        <aside class="pf-mock__side"><i v-for="n in 6" :key="n" /></aside>
        <div class="pf-mock__main">
          <div class="pf-mock__kpis"><b v-for="n in 4" :key="n" /></div>
          <div class="pf-mock__table"><i v-for="n in 6" :key="n" /></div>
        </div>
        <div class="pf-mock__chat">
          <p class="pf-mock__bubble">Q · summary?</p>
          <p class="pf-mock__bubble pf-mock__bubble--ai">RAG · 3 sources</p>
          <p class="pf-mock__bubble pf-mock__bubble--ai pf-mock__bubble--short" />
        </div>
      </template>

      <template v-else-if="variant === 'ops'">
        <div class="pf-mock__panels">
          <div v-for="n in 3" :key="n" class="pf-mock__panel">
            <svg viewBox="0 0 120 40" preserveAspectRatio="none"><polyline :points="spark(n)" /></svg>
          </div>
          <div class="pf-mock__status">
            <span v-for="s in statuses" :key="s.k" :class="`is-${s.v}`">{{ s.k }}</span>
          </div>
        </div>
      </template>

      <template v-else-if="variant === 'tutor'">
        <div class="pf-mock__video">
          <div class="pf-mock__cam" />
          <div class="pf-mock__cam pf-mock__cam--self" />
        </div>
        <div class="pf-mock__cal">
          <i v-for="n in 21" :key="n" :class="{ 'is-on': [3, 8, 9, 15, 17].includes(n) }" />
        </div>
      </template>

      <template v-else>
        <div class="pf-mock__feed">
          <span class="pf-mock__box" style="--x: 18%; --y: 30%; --w: 22%; --h: 28%">drone 0.94</span>
          <span class="pf-mock__box pf-mock__box--warn" style="--x: 58%; --y: 18%; --w: 16%; --h: 20%">bird 0.71</span>
          <span class="pf-mock__reticle" />
        </div>
        <div class="pf-mock__log"><i v-for="n in 5" :key="n" /></div>
      </template>
    </div>
    <figcaption class="pf-shot__cap">{{ caption }}</figcaption>
  </figure>
</template>

<script setup lang="ts">
/**
 * 브라우저 프레임 + 익명 UI 목업
 * 예) <PortfolioShot variant="crm" url="crm.example" caption="..." />
 */
defineProps<{ variant: 'crm' | 'ops' | 'tutor' | 'vision'; url: string; caption: string }>()

const statuses = [
  { k: 'api', v: 'up' }, { k: 'web', v: 'up' }, { k: 'batch', v: 'up' },
  { k: 'db', v: 'up' }, { k: 'legacy', v: 'warn' }, { k: 'mq', v: 'up' }
]

function spark(seed: number) {
  return Array.from({ length: 13 }, (_, i) => `${i * 10},${(20 + Math.sin(i * 0.9 + seed * 2) * 12 + ((i * seed) % 5)).toFixed(1)}`).join(' ')
}
</script>
