<script setup lang="ts">
import { apiIstemcisi } from '~/oyun/api'

// Oda içeriği yalnız istemcide, oturum çereziyle çekilir: SSR HTML'e ve Nuxt yüküne oda verisi girmez.
const { t } = useDil()
useSeoMeta({ title: () => t('baslik.oda'), robots: 'noindex, nofollow', referrer: 'no-referrer' })
const route = useRoute()
const odaId = String(route.params.id ?? '')
const istemci = import.meta.client ? apiIstemcisi(odaId) : null
</script>

<template>
  <ClientOnly>
    <OyunEkrani v-if="istemci" :istemci="istemci" :anahtar="odaId">
      <template #davet>
        <OyunDavetPaneli :oda-id="odaId" />
      </template>
    </OyunEkrani>
  </ClientOnly>
</template>
