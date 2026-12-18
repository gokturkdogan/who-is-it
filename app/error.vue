<script setup lang="ts">
import type { NuxtError } from '#app'

// Bulunamayan adres ve beklenmeyen hata için iki dilli sayfa (ayrıntı veya sır gösterilmez).
const props = defineProps<{ error: NuxtError }>()
const { dil, t } = useDil()
const yok = computed(() => props.error.statusCode === 404)
useHead({ htmlAttrs: { lang: dil } })
useSeoMeta({ title: () => t('baslik.hata') })
</script>

<template>
  <main class="sayfa hata">
    <h1>{{ yok ? t('hata.bulunamadi') : t('hata.genel') }}</h1>
    <p>{{ yok ? t('hata.bulunamadiMetin') : t('hata.genelMetin') }}</p>
    <button type="button" class="eylem eylem--ana" @click="clearError({ redirect: '/' })">{{ t('hata.anaEkran') }}</button>
  </main>
  <DilSecici />
</template>

<style scoped>
.hata {
  justify-content: center;
  align-items: center;
  gap: 1rem;
  text-align: center;
}
</style>
