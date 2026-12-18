<script setup lang="ts">
import { davetKabulApi, istekKimligi } from '~/oyun/api'
import { OyunHatasi } from '~/oyun/istemci'
import type { Anahtar } from '~/dil/tr'

// Davet fragment'te gelir (/katil#d=...). Sunucuya hiç gitmez; okunur, adres çubuğundan silinir,
// yalnız bellekte tutulur ve açık "Odaya katıl" eylemiyle POST gövdesinde gönderilir.
const { t, oner } = useDil()
useSeoMeta({ title: () => t('baslik.katil'), robots: 'noindex, nofollow', referrer: 'no-referrer' })

const davet = ref<string | null>(null)
const hazir = ref(false)
const gonderiliyor = ref(false)
const hata = ref<Anahtar | null>(null)
let requestId = ''

const HATA: Record<string, Anahtar> = {
  'davet-kullanildi': 'katil.davetKullanildi',
  'davet-suresi-doldu': 'katil.davetSuresi',
  'gecersiz-davet': 'katil.gecersizDavet',
  'oda-dolu': 'katil.odaDolu',
  'cok-fazla-istek': 'katil.cokFazla'
}

onMounted(() => {
  const eslesme = /(?:^|&)d=([A-Za-z0-9_-]{22,64})(?:&|$)/.exec(location.hash.slice(1))
  davet.value = eslesme?.[1] ?? null
  // Davet edenin dili: kişi henüz dil seçmediyse aynı dilde açılır.
  oner(/(?:^|&)l=(tr|ru)(?:&|$)/.exec(location.hash.slice(1))?.[1])
  if (location.hash) history.replaceState(history.state, '', location.pathname)
  hazir.value = true
})

async function katil() {
  if (!davet.value) return
  gonderiliyor.value = true
  hata.value = null
  requestId ||= istekKimligi() // kayıp yanıtta aynı kimlikle tekrar
  try {
    const { odaId } = await davetKabulApi(davet.value, requestId)
    davet.value = null
    await navigateTo(`/oda/${odaId}`, { replace: true })
  }
  catch (e) {
    const kod = e instanceof OyunHatasi ? e.kod : ''
    if (kod === 'kendi-davetin') {
      hata.value = 'katil.kendiDavetin'
    }
    else {
      hata.value = HATA[kod] ?? 'katil.genel'
    }
  }
  finally {
    gonderiliyor.value = false
  }
}
</script>

<template>
  <main class="sayfa katil">
    <h1>{{ t('uygulama.ad') }}</h1>
    <template v-if="!hazir">
      <p>{{ t('katil.okunuyor') }}</p>
    </template>
    <template v-else-if="davet">
      <p class="katil__metin">{{ t('katil.metin') }}</p>
      <button type="button" class="eylem eylem--ana" :disabled="gonderiliyor" @click="katil">{{ t('katil.katil') }}</button>
    </template>
    <template v-else>
      <p class="katil__metin">{{ t('katil.yalnizDavet') }}</p>
      <NuxtLink to="/" class="eylem eylem--ikincil">{{ t('katil.anaEkran') }}</NuxtLink>
    </template>
    <p v-if="hata" class="katil__hata" role="alert">{{ t(hata) }}</p>
  </main>
</template>

<style scoped>
.katil {
  justify-content: center;
  gap: 1.25rem;
  max-width: 28rem;
  margin-inline: auto;
  text-align: center;
}

.katil h1 {
  font-size: 2rem;
  font-weight: 900;
}

.katil__hata {
  padding: 0.75rem;
  border-radius: 0.75rem;
  background: var(--renk-kayisi);
  color: var(--yazi);
  font-weight: 700;
}
</style>
