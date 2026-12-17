<script setup lang="ts">
// YALNIZ GELİŞTİRME: bellek içi hakemle yerel oda kurar, iki izole görünümü açar.
useSeoMeta({ title: 'Yerel deneme · Kim Saklı?', robots: 'noindex' })

const baglantilar = ref<{ a: string, b: string } | null>(null)
const hata = ref('')

async function kur() {
  hata.value = ''
  try {
    const r = await $fetch<{ id: string, a: string, b: string }>('/lab-api/odalar', { method: 'POST' })
    const b = `/lab/oyun?oda=${r.id}&oturum=${r.b}`
    baglantilar.value = { a: `/lab/oyun?oda=${r.id}&oturum=${r.a}&davet=${encodeURIComponent(b)}`, b }
  }
  catch (e) {
    hata.value = String(e)
  }
}
</script>

<template>
  <main class="yerel">
    <header class="yerel__ust">
      <h1>Yerel deneme <span>yalnız geliştirme · bellek içi hakem</span></h1>
      <button type="button" class="eylem eylem--ana" @click="kur">{{ baglantilar ? 'Yeni yerel oda' : 'Yerel oda kur' }}</button>
      <p v-if="baglantilar">
        <a :href="baglantilar.a" target="_blank" rel="noopener">A görünümü</a> ·
        <a :href="baglantilar.b" target="_blank" rel="noopener">B görünümü</a>
      </p>
      <p v-if="hata" role="alert">{{ hata }}</p>
    </header>
    <div v-if="baglantilar" class="yerel__ikili">
      <iframe :src="baglantilar.a" title="Oyuncu A" />
      <iframe :src="baglantilar.b" title="Oyuncu B" />
    </div>
  </main>
</template>

<style scoped>
.yerel {
  padding: 1rem;
}

.yerel__ust {
  display: flex;
  flex-wrap: wrap;
  gap: 0.75rem;
  align-items: center;
}

.yerel__ust h1 {
  font-size: 1.2rem;
}

.yerel__ust span {
  color: var(--vurgu);
  font-size: 0.8rem;
}

.yerel__ikili {
  display: flex;
  flex-wrap: wrap;
  gap: 1rem;
  margin-top: 1rem;
}

iframe {
  width: 390px;
  height: 844px;
  border: 2px solid var(--renk-fildisi);
  border-radius: 1rem;
}
</style>
