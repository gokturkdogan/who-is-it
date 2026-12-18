<script setup lang="ts">
import { renderSVG } from 'uqr'
import { davetYenileApi } from '~/oyun/api'
import { davetAl, davetKoy } from '~/oyun/davetBellegi'
import type { Anahtar } from '~/dil/tr'

const props = defineProps<{ odaId: string }>()

const belirtec = ref<string | null>(davetAl(props.odaId))
const { dil, t } = useDil()
const durum = ref<Anahtar | null>(null)
const yenileniyor = ref(false)
const paylasilabilir = ref(false)

// Bağlantı fragment'te: sunucuya, günlüklere ve Referer'a gitmez.
// Davet edenin dili de fragment'te (l=): seçimi olmayan arkadaş aynı dilde açar.
const baglanti = computed(() => (belirtec.value ? `${location.origin}/katil#d=${belirtec.value}&l=${dil.value}` : ''))
// QR tarayıcıda yerel üretilir; içerik hiçbir servise gönderilmez.
const qr = computed(() => (baglanti.value ? renderSVG(baglanti.value, { border: 2, ecc: 'M', whiteColor: '#FFF5E1', blackColor: '#122C30' }) : ''))

async function yenile() {
  yenileniyor.value = true
  durum.value = null
  try {
    const { davet } = await davetYenileApi(props.odaId)
    davetKoy(props.odaId, davet)
    belirtec.value = davet
    durum.value = 'davet.yeniHazir'
  }
  catch {
    durum.value = 'davet.yenilenemedi'
  }
  finally {
    yenileniyor.value = false
  }
}

async function kopyala() {
  try {
    await navigator.clipboard.writeText(baglanti.value)
    durum.value = 'davet.kopyalandi'
  }
  catch {
    durum.value = 'davet.kopyalanamadi'
  }
}

async function paylas() {
  try {
    await navigator.share({ title: t('uygulama.ad'), text: t('davet.paylasMetni'), url: baglanti.value })
  }
  catch {
    // Kullanıcı vazgeçti.
  }
}

onMounted(() => {
  paylasilabilir.value = typeof navigator.share === 'function'
})
</script>

<template>
  <div class="davet">
    <template v-if="belirtec">
      <!-- SVG yerelde, yalnız kendi kökenimiz ve biçimi doğrulanmış belirteçten üretilir. -->
      <!-- eslint-disable-next-line vue/no-v-html -->
      <div class="davet__qr" role="img" :aria-label="t('davet.qr')" v-html="qr" />
      <label class="davet__etiket">{{ t('davet.baglanti') }}
        <input class="davet__baglanti" :value="baglanti" readonly @focus="($event.target as HTMLInputElement).select()">
      </label>
      <div class="davet__eylem">
        <button v-if="paylasilabilir" type="button" class="eylem eylem--ana" @click="paylas">{{ t('davet.paylas') }}</button>
        <button type="button" class="eylem eylem--ikincil" @click="kopyala">{{ t('davet.kopyala') }}</button>
      </div>
      <p class="davet__not">{{ t('davet.not') }}</p>
    </template>
    <p v-else class="davet__not">{{ t('davet.yok') }}</p>
    <button type="button" class="eylem eylem--ikincil" :disabled="yenileniyor" @click="yenile">{{ belirtec ? t('davet.yenile') : t('davet.olustur') }}</button>
    <p class="davet__durum" role="status">{{ durum ? t(durum) : '' }}</p>
  </div>
</template>

<style scoped>
.davet {
  display: grid;
  gap: 0.75rem;
  justify-items: center;
  width: min(100%, 22rem);
}

.davet__qr {
  width: min(60vw, 13rem);
  border-radius: 0.75rem;
  overflow: hidden;
}

.davet__qr :deep(svg) {
  display: block;
  width: 100%;
  height: auto;
}

.davet__etiket {
  display: grid;
  gap: 0.25rem;
  width: 100%;
  font-size: 0.85rem;
  font-weight: 700;
}

.davet__baglanti {
  width: 100%;
  min-height: 44px;
  padding: 0 0.75rem;
  border: 2px solid var(--renk-fildisi);
  border-radius: 0.75rem;
  background: var(--renk-murekkep);
  color: var(--renk-fildisi);
  font: inherit;
  font-size: 0.8rem;
}

.davet__eylem {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
  justify-content: center;
}

.davet__not,
.davet__durum {
  font-size: 0.85rem;
}
</style>
