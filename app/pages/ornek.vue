<script setup lang="ts">
const { t } = useDil()
useSeoMeta({ title: () => t('baslik.ornek') })

const adimlar = computed(() => (['ornek.adim1', 'ornek.adim2', 'ornek.adim3', 'ornek.adim4', 'ornek.adim5'] as const).map(k => t(k)))
</script>

<template>
  <main class="sayfa ornek">
    <h1 class="ornek__baslik">{{ t('ornek.baslik') }}</h1>

    <section class="ornek__kart" aria-labelledby="nasil">
      <h2 id="nasil">{{ t('ornek.el') }}</h2>
      <ol class="ornek__adimlar">
        <li v-for="adim in adimlar" :key="adim">{{ adim }}</li>
      </ol>
    </section>

    <NuxtLink to="/" class="eylem eylem--ikincil ornek__geri">{{ t('ornek.geri') }}</NuxtLink>
  </main>
</template>

<style scoped>
.ornek {
  gap: 1rem;
  max-width: 32rem;
  margin-inline: auto;
}

.ornek__baslik {
  font-size: 2rem;
  font-weight: 900;
}

.ornek__kart {
  padding: 1.25rem;
  border-radius: var(--yaricap);
  background: var(--yuzey);
  color: var(--yazi);
}

.ornek__kart h2 {
  font-size: 1.25rem;
}

.ornek__adimlar {
  display: grid;
  gap: 0.5rem;
  margin: 0.75rem 0 0;
  padding-left: 1.25rem;
}

.ornek__geri {
  margin-top: auto;
}
</style>
