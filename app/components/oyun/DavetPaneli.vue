<script setup lang="ts">
import { renderSVG } from 'uqr'
import { davetYenileApi } from '~/oyun/api'
import { davetAl, davetKoy } from '~/oyun/davetBellegi'

const props = defineProps<{ odaId: string }>()

const belirtec = ref<string | null>(davetAl(props.odaId))
const durum = ref('')
const yenileniyor = ref(false)
const paylasilabilir = ref(false)

// Bağlantı fragment'te: sunucuya, günlüklere ve Referer'a gitmez.
const baglanti = computed(() => (belirtec.value ? `${location.origin}/katil#d=${belirtec.value}` : ''))
// QR tarayıcıda yerel üretilir; içerik hiçbir servise gönderilmez.
const qr = computed(() => (baglanti.value ? renderSVG(baglanti.value, { border: 2, ecc: 'M', whiteColor: '#FFF5E1', blackColor: '#122C30' }) : ''))

async function yenile() {
  yenileniyor.value = true
  durum.value = ''
  try {
    const { davet } = await davetYenileApi(props.odaId)
    davetKoy(props.odaId, davet)
    belirtec.value = davet
    durum.value = 'Yeni bağlantı hazır. Eskisi artık çalışmaz.'
  }
  catch {
    durum.value = 'Bağlantı yenilenemedi. Arkadaşın zaten katılmış olabilir.'
  }
  finally {
    yenileniyor.value = false
  }
}

async function kopyala() {
  try {
    await navigator.clipboard.writeText(baglanti.value)
    durum.value = 'Bağlantı kopyalandı.'
  }
  catch {
    durum.value = 'Kopyalanamadı. Bağlantıyı seçip kopyala.'
  }
}

async function paylas() {
  try {
    await navigator.share({ title: 'Kim Saklı?', text: 'Odama katıl:', url: baglanti.value })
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
      <div class="davet__qr" role="img" aria-label="Davet bağlantısının QR kodu" v-html="qr" />
      <label class="davet__etiket">Davet bağlantısı
        <input class="davet__baglanti" :value="baglanti" readonly @focus="($event.target as HTMLInputElement).select()">
      </label>
      <div class="davet__eylem">
        <button v-if="paylasilabilir" type="button" class="eylem eylem--ana" @click="paylas">Paylaş</button>
        <button type="button" class="eylem eylem--ikincil" @click="kopyala">Kopyala</button>
      </div>
      <p class="davet__not">Bağlantı tek kullanımlıktır. Arkadaşın telefonunun kamerasıyla QR'ı da okutabilir.</p>
    </template>
    <p v-else class="davet__not">Davet bağlantısı bu sekmede yok (sayfa yenilenmiş olabilir).</p>
    <button type="button" class="eylem eylem--ikincil" :disabled="yenileniyor" @click="yenile">{{ belirtec ? 'Bağlantıyı yenile' : 'Yeni bağlantı oluştur' }}</button>
    <p class="davet__durum" role="status">{{ durum }}</p>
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
