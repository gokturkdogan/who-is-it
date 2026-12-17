<script setup lang="ts">
import { davetKabulApi, istekKimligi } from '~/oyun/api'
import { OyunHatasi } from '~/oyun/istemci'

// Davet fragment'te gelir (/katil#d=...). Sunucuya hiç gitmez; okunur, adres çubuğundan silinir,
// yalnız bellekte tutulur ve açık "Odaya katıl" eylemiyle POST gövdesinde gönderilir.
useSeoMeta({ title: 'Odaya katıl · Kim Saklı?', robots: 'noindex, nofollow', referrer: 'no-referrer' })

const davet = ref<string | null>(null)
const hazir = ref(false)
const gonderiliyor = ref(false)
const hata = ref('')
let requestId = ''

const HATA: Record<string, string> = {
  'davet-kullanildi': 'Bu davet kullanılmış. Arkadaşından yeni bağlantı iste.',
  'davet-suresi-doldu': 'Davetin süresi dolmuş. Arkadaşından yeni bağlantı iste.',
  'gecersiz-davet': 'Bu davet geçersiz veya yenilenmiş. Arkadaşından yeni bağlantı iste.',
  'oda-dolu': 'Oda dolu.',
  'cok-fazla-istek': 'Çok sık denendi. Biraz bekleyip tekrar dene.'
}

onMounted(() => {
  const eslesme = /(?:^|&)d=([A-Za-z0-9_-]{22,64})(?:&|$)/.exec(location.hash.slice(1))
  davet.value = eslesme?.[1] ?? null
  if (location.hash) history.replaceState(history.state, '', location.pathname)
  hazir.value = true
})

async function katil() {
  if (!davet.value) return
  gonderiliyor.value = true
  hata.value = ''
  requestId ||= istekKimligi() // kayıp yanıtta aynı kimlikle tekrar
  try {
    const { odaId } = await davetKabulApi(davet.value, requestId)
    davet.value = null
    await navigateTo(`/oda/${odaId}`, { replace: true })
  }
  catch (e) {
    const kod = e instanceof OyunHatasi ? e.kod : ''
    if (kod === 'kendi-davetin') {
      hata.value = 'Bu senin kendi davetin. Kendi odana dönmek için ana ekranı kullan.'
    }
    else {
      hata.value = HATA[kod] ?? 'Katılınamadı. Bağlantını kontrol edip tekrar dene.'
    }
  }
  finally {
    gonderiliyor.value = false
  }
}
</script>

<template>
  <main class="sayfa katil">
    <h1>Kim Saklı?</h1>
    <template v-if="!hazir">
      <p>Davet okunuyor…</p>
    </template>
    <template v-else-if="davet">
      <p class="katil__metin">Arkadaşın seni yüz yüze oynanan bir tahmin oyununa çağırdı. İkiniz de kendi telefonunuzdan bakarsınız; sorular sesli sorulur.</p>
      <button type="button" class="eylem eylem--ana" :disabled="gonderiliyor" @click="katil">Odaya katıl</button>
    </template>
    <template v-else>
      <p class="katil__metin">Bu sayfa yalnız davet bağlantısıyla açılır. Arkadaşından bağlantıyı tekrar iste.</p>
      <NuxtLink to="/" class="eylem eylem--ikincil">Ana ekran</NuxtLink>
    </template>
    <p v-if="hata" class="katil__hata" role="alert">{{ hata }}</p>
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
