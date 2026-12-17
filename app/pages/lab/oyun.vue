<script setup lang="ts">
import { labIstemcisi } from '~/oyun/istemci'

// YALNIZ GELİŞTİRME: tek oyuncunun görünümü. Oturum yerel deneme için sorgudan gelir; gerçek oturum Faz 06'da.
useSeoMeta({ title: 'Yerel oyun · Kim Saklı?', robots: 'noindex' })
const route = useRoute()
const oda = String(route.query.oda ?? '')
const oturum = String(route.query.oturum ?? '')
const davet = String(route.query.davet ?? '')
const istemci = labIstemcisi(oda, oturum)
</script>

<template>
  <ClientOnly>
    <OyunEkrani :istemci="istemci" :anahtar="`lab-${oda}`">
      <template #davet>
        <p v-if="davet" class="lab-not">Yerel deneme: ikinci görünümü <a :href="davet" target="_blank" rel="noopener">yeni sekmede aç</a>.</p>
      </template>
    </OyunEkrani>
  </ClientOnly>
</template>

<style scoped>
.lab-not {
  padding: 0.5rem 0.75rem;
  border-radius: 0.5rem;
  background: var(--renk-kayisi);
  color: var(--yazi);
  font-weight: 700;
}
</style>
