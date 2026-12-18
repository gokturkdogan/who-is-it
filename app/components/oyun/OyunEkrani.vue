<script setup lang="ts">
import type { OyunIstemcisi } from '~/oyun/istemci'

const props = defineProps<{ istemci: OyunIstemcisi, anahtar: string }>()

const o = useOyun(props.istemci, props.anahtar)
const { t } = useDil()
const { gorunum, el, mod, taslak, siraBende, acikSayisi, hepsiKapali, tahminAdayi, incelenen, uyari, duyuru, gonderiliyor, bitti, bekleyenVar } = o

const webgl2 = ref(true)
const gizliAcik = ref(false)
/** Tabla yüklenirken tahmin kapalı; görseli yüklenemeyen kart onayda belirtilir. */
const tablaDurumu = ref<{ yukleniyor: boolean, eksik: string[] }>({ yukleniyor: true, eksik: [] })
const sonucGosterilen = ref<'rakip' | 'ben'>('rakip')
const onayDugmesi = ref<HTMLButtonElement | null>(null)

const asama = computed(() => gorunum.value?.oda.asama ?? null)
const geciciVar = computed(() => import.meta.dev && Boolean(el.value?.tabla.some(k => !k.model.onayli)))
const kapaliKume = computed<ReadonlySet<string>>(() => taslak.value)
const tahminKarti = computed(() => o.kart(tahminAdayi.value))

const odakKart = computed(() => {
  const e = el.value
  if (!e) return null
  if (asama.value === 'sonuc' && e.sonuc) return sonucGosterilen.value === 'rakip' ? e.sonuc.rakipKarakteri : e.karakterim
  if (gizliAcik.value) return e.karakterim
  return o.kart(incelenen.value)
})
const odakEtiketi = computed(() => {
  const e = el.value
  if (!e || !odakKart.value) return ''
  const ad = odakKart.value.ad
  if (asama.value === 'sonuc') return sonucGosterilen.value === 'rakip' ? t('oyun.rakipKarakteri', { ad }) : t('oyun.seninKarakterin', { ad })
  if (gizliAcik.value) return t('oyun.seninKarakterin', { ad })
  return t('oyun.odakKart', { ad, kapali: taslak.value.has(odakKart.value.id) })
})
const durumMetni = computed(() => (siraBende.value ? t('oyun.siraSende') : t('oyun.dusunuyor')))
const ipucu = computed(() => {
  if (!el.value || asama.value !== 'oynaniyor') return ''
  if (mod.value === 'tahmin') return t('oyun.ipucuTahmin')
  if (mod.value === 'incele') return t('oyun.ipucuIncele')
  if (!siraBende.value) return t('oyun.ipucuSiraKarsida')
  if (hepsiKapali.value) return t('oyun.ipucuHepsiKapali')
  return t('oyun.ipucuEleme')
})

// --- Gizli karakter: basılıyken açık; bırakınca, odak kaybında, sekme değişiminde kapanır ---
function gizliBas(e: PointerEvent) {
  ;(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId)
  gizliAcik.value = true
}
const gizliKapat = () => { gizliAcik.value = false }
function gizliTikla(e: MouseEvent) {
  if (e.detail === 0) gizliAcik.value = !gizliAcik.value // klavye ve ekran okuyucu için aç/kapat
}
function gorunurlukDegisti() {
  if (document.visibilityState !== 'visible') gizliKapat()
}

function modDegistir(yeni: 'incele' | 'tahmin') {
  mod.value = mod.value === yeni ? 'eleme' : yeni
  incelenen.value = null
}
function incele(id: string) {
  incelenen.value = id
}
function incelemeyiKapat() {
  incelenen.value = null
  if (mod.value === 'incele') mod.value = 'eleme'
}
function tusBasildi(e: KeyboardEvent) {
  if (e.key !== 'Escape') return
  if (tahminAdayi.value) o.vazgec()
  else if (incelenen.value) incelemeyiKapat()
  else gizliKapat()
}

watch(tahminAdayi, async (id) => {
  if (!id) return
  await nextTick()
  onayDugmesi.value?.focus()
})
watch(asama, (a) => {
  if (a === 'sonuc') sonucGosterilen.value = 'rakip'
  gizliAcik.value = false
})

onMounted(() => {
  webgl2.value = Boolean(document.createElement('canvas').getContext('webgl2'))
  o.baslat()
  document.addEventListener('visibilitychange', gorunurlukDegisti)
  window.addEventListener('blur', gizliKapat)
  window.addEventListener('pagehide', gizliKapat)
  window.addEventListener('keydown', tusBasildi)
})
onBeforeUnmount(() => {
  o.durdur()
  document.removeEventListener('visibilitychange', gorunurlukDegisti)
  window.removeEventListener('blur', gizliKapat)
  window.removeEventListener('pagehide', gizliKapat)
  window.removeEventListener('keydown', tusBasildi)
})
</script>

<template>
  <div class="oyun" :data-asama="asama ?? 'yukleniyor'">
    <p class="gizli-metin" role="status" aria-live="polite">{{ duyuru }}</p>
    <div v-if="o.sessiz.value && !bitti" class="sessiz" aria-live="polite">
      <span>{{ t('oyun.sessiz') }}</span>
      <button type="button" class="dugme" @click="o.yenile">{{ t('oyun.yenile') }}</button>
    </div>

    <section v-if="!webgl2" class="panel">
      <h1>{{ t('oyun.webglBaslik') }}</h1>
      <p>{{ t('oyun.webglMetin') }}</p>
    </section>

    <section v-else-if="bitti" class="panel">
      <h1>{{ t('oyun.sureBaslik') }}</h1>
      <p>{{ t('oyun.sureMetin') }}</p>
      <NuxtLink to="/" class="eylem eylem--ana">{{ t('oyun.yeniOda') }}</NuxtLink>
    </section>

    <section v-else-if="!o.yuklendi.value" class="panel" role="status">
      <p>{{ t('oyun.yukleniyor') }}</p>
    </section>

    <section v-else-if="!gorunum && o.katilabilir.value" class="panel">
      <h1>{{ t('oyun.cagriBaslik') }}</h1>
      <p>{{ t('oyun.cagriMetin') }}</p>
      <button type="button" class="eylem eylem--ana" :disabled="gonderiliyor" @click="o.katil">{{ t('oyun.katil') }}</button>
    </section>

    <section v-else-if="!gorunum" class="panel">
      <h1>{{ t('oyun.girilemiyor') }}</h1>
      <p>{{ t('oyun.girilemiyorMetin') }}</p>
      <NuxtLink to="/" class="eylem eylem--ana">{{ t('oyun.anaEkran') }}</NuxtLink>
    </section>

    <section v-else-if="asama === 'bekleme'" class="panel">
      <h1>{{ t('oyun.bekliyorsun') }}</h1>
      <p>{{ t('oyun.bekliyorsunMetin') }}</p>
      <slot name="davet" />
    </section>

    <section v-else-if="asama === 'hazirlik'" class="panel">
      <h1>{{ gorunum.ben.hazir ? t('oyun.arkadasBekleniyor') : t('oyun.hazirMisin') }}</h1>
      <p>{{ gorunum.rakip.hazir ? t('oyun.arkadasHazir') : t('oyun.arkadasHazirDegil') }}</p>
      <button v-if="!gorunum.ben.hazir" type="button" class="eylem eylem--ana" :disabled="gonderiliyor" @click="o.hazir">{{ t('oyun.hazirim') }}</button>
    </section>

    <section v-else-if="asama === 'kapali'" class="panel">
      <h1>{{ t('oyun.kapandi') }}</h1>
      <p>{{ gorunum.kapanisNedeni === 'sure' ? t('oyun.kapanisSure') : t('oyun.kapanisAyrildi') }} {{ t('oyun.kaydedilmedi') }}</p>
      <NuxtLink to="/" class="eylem eylem--ana">{{ t('oyun.yeniOda') }}</NuxtLink>
    </section>

    <template v-else-if="el">
      <p v-if="geciciVar" class="oyun__lab">{{ t('oyun.lab') }}</p>
      <header class="oyun__ust">
        <template v-if="asama === 'oynaniyor'">
          <p class="oyun__durum" :class="{ 'oyun__durum--ben': siraBende }">
            <span aria-hidden="true">{{ siraBende ? '●' : '○' }}</span> {{ durumMetni }}
          </p>
          <p class="oyun__sayi">{{ t('oyun.acikSayi', { n: acikSayisi, toplam: el.tabla.length }) }}</p>
          <button type="button" class="dugme dugme--kucuk" :aria-pressed="mod === 'incele'" @click="modDegistir('incele')">{{ t('oyun.incele') }}</button>
        </template>
        <template v-else>
          <p class="oyun__durum oyun__durum--ben">{{ el.sonuc?.kazananBen ? t('oyun.kazandin') : t('oyun.arkadasKazandi') }}</p>
          <p class="oyun__sayi">{{ el.sonuc?.dogru ? t('oyun.dogruTahmin') : t('oyun.yanlisTahmin') }}</p>
        </template>
      </header>

      <OyunTabla
        class="oyun__tabla"
        :kartlar="el.tabla"
        :kapali="kapaliKume"
        :ipucu="ipucu"
        :secili="tahminAdayi"
        :odak-kart="odakKart"
        :odak-etiketi="odakEtiketi"
        :kendi="el.karakterim"
        @dokun="o.dokun"
        @incele="incele"
        @durum="tablaDurumu = $event"
      >
        <template #odak>
          <div v-if="asama === 'sonuc'" class="oyun__odak-eylem">
            <button type="button" class="dugme" :aria-pressed="sonucGosterilen === 'rakip'" @click="sonucGosterilen = 'rakip'">{{ t('oyun.onunki') }}</button>
            <button type="button" class="dugme" :aria-pressed="sonucGosterilen === 'ben'" @click="sonucGosterilen = 'ben'">{{ t('oyun.seninki') }}</button>
          </div>
          <div v-else-if="incelenen && !gizliAcik" class="oyun__odak-eylem">
            <p class="oyun__odak-not">{{ t('oyun.dondur') }}</p>
            <button type="button" class="dugme" @click="incelemeyiKapat">{{ t('oyun.kapat') }}</button>
          </div>
        </template>
      </OyunTabla>

      <p v-if="uyari || ipucu" class="oyun__ipucu" :class="{ 'oyun__ipucu--uyari': uyari }" :role="uyari ? 'alert' : undefined">{{ uyari || ipucu }}</p>

      <footer class="oyun__alt">
        <template v-if="asama === 'oynaniyor'">
          <button
            type="button"
            class="dugme"
            :aria-pressed="gizliAcik"
            @pointerdown="gizliBas"
            @pointerup="gizliKapat"
            @pointercancel="gizliKapat"
            @lostpointercapture="gizliKapat"
            @blur="gizliKapat"
            @click="gizliTikla"
            @contextmenu.prevent
          >
            {{ t('oyun.karakterimeBak') }}
          </button>
          <template v-if="bekleyenVar && !gonderiliyor">
            <button type="button" class="eylem eylem--ana dugme--genis" @click="o.tekrarDene">{{ t('oyun.tekrarDene') }}</button>
          </template>
          <template v-else-if="mod === 'tahmin'">
            <button type="button" class="dugme" @click="o.vazgec">{{ t('oyun.vazgec') }}</button>
          </template>
          <template v-else>
            <button type="button" class="dugme" :disabled="!siraBende || gonderiliyor || !o.geriYigini.value.length" @click="o.geriAl">{{ t('oyun.geriAl') }}</button>
            <button type="button" class="dugme" :disabled="!siraBende || gonderiliyor || hepsiKapali || tablaDurumu.yukleniyor" @click="modDegistir('tahmin')">{{ t('oyun.tahminEt') }}</button>
            <button type="button" class="eylem eylem--ana dugme--genis" :disabled="!siraBende || gonderiliyor" :aria-busy="gonderiliyor" @click="o.siraVer">{{ gonderiliyor ? t('oyun.gonderiliyor') : t('oyun.siraVer') }}</button>
          </template>
        </template>
        <template v-else>
          <button v-if="!gorunum.ben.rovans" type="button" class="eylem eylem--ana dugme--genis" :disabled="gonderiliyor" @click="o.rovans">{{ t('oyun.tekrarOyna') }}</button>
          <p v-else class="oyun__bekle">{{ gorunum.rakip.rovans ? t('oyun.yeniElHazirlaniyor') : t('oyun.arkadasBekleniyor') }}</p>
          <NuxtLink to="/" class="dugme">{{ t('oyun.cik') }}</NuxtLink>
        </template>
      </footer>

      <div v-if="tahminKarti" class="onay" role="alertdialog" aria-modal="true" aria-labelledby="onay-baslik" aria-describedby="onay-aciklama">
        <div class="onay__kutu">
          <h2 id="onay-baslik">{{ t('oyun.onaySoru', { ad: tahminKarti.ad }) }}</h2>
          <p id="onay-aciklama">{{ t('oyun.onayAciklama') }}<template v-if="tablaDurumu.eksik.includes(tahminKarti.id)">{{ t('oyun.onayEksik') }}</template></p>
          <div class="onay__eylem">
            <button ref="onayDugmesi" type="button" class="eylem eylem--ana" :disabled="gonderiliyor" @click="o.tahminOnayla">{{ t('oyun.onayEvet', { ad: tahminKarti.ad }) }}</button>
            <button type="button" class="dugme" @click="o.vazgec">{{ t('oyun.vazgec') }}</button>
          </div>
        </div>
      </div>
    </template>
  </div>
</template>

<style scoped>
.sessiz {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 10px;
  padding: 6px 12px;
  background: #FFCA64;
  color: #122C30;
  font-weight: 700;
}

.oyun {
  display: flex;
  flex-direction: column;
  height: 100vh;
  height: 100dvh;
  padding: var(--guvenli-ust) var(--guvenli-sag) 0 var(--guvenli-sol);
  overflow: hidden;
}

.panel {
  display: grid;
  gap: 1rem;
  align-content: center;
  justify-items: center;
  max-width: 28rem;
  min-height: 100%;
  margin-inline: auto;
  padding: 1.5rem 1rem calc(1.5rem + var(--guvenli-alt));
  text-align: center;
}

.panel h1 {
  font-size: 1.6rem;
  font-weight: 900;
  line-height: 1.2;
}

.oyun__lab {
  padding: 0.1rem 0.75rem;
  background: var(--renk-kayisi);
  color: var(--yazi);
  font-size: 0.7rem;
  font-weight: 800;
  text-align: center;
}

.oyun__ust {
  display: flex;
  flex-wrap: wrap;
  gap: 0.25rem 0.75rem;
  align-items: center;
  justify-content: space-between;
  /* Sağda sabit dil seçici (DilSecici, ~100 px) için yer. */
  padding: 0.4rem 6.75rem 0.4rem 0.75rem;
}

.oyun__durum {
  font-size: 1.05rem;
  font-weight: 900;
}

.oyun__durum--ben {
  color: var(--renk-kayisi);
}

.oyun__sayi {
  font-weight: 700;
}

.oyun__tabla {
  flex: 1 1 auto;
}

.oyun__ipucu {
  padding: 0.25rem 0.75rem;
  font-size: 0.85rem;
  text-align: center;
}

.oyun__ipucu--uyari {
  color: var(--renk-kayisi);
  font-weight: 800;
}

.oyun__alt {
  display: flex;
  flex-wrap: wrap;
  gap: 0.4rem;
  align-items: center;
  justify-content: center;
  padding: 0.4rem 0.5rem calc(0.5rem + var(--guvenli-alt));
}

.dugme {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 44px;
  min-height: 44px;
  padding: 0 0.85rem;
  border: 2px solid var(--yazi-acik);
  border-radius: 999px;
  background: transparent;
  color: var(--yazi-acik);
  font: inherit;
  font-weight: 800;
  text-decoration: none;
  touch-action: manipulation;
  -webkit-touch-callout: none;
  user-select: none;
  cursor: pointer;
}

.dugme[aria-pressed='true'] {
  border-color: var(--renk-kayisi);
  background: var(--renk-kayisi);
  color: var(--yazi);
}

.dugme:disabled,
.eylem:disabled {
  opacity: 0.45;
  cursor: not-allowed;
}

.dugme--kucuk {
  min-height: 44px;
  padding: 0 0.7rem;
  font-size: 0.9rem;
}

.dugme--genis {
  flex: 1 1 8rem;
  max-width: 14rem;
}

.oyun__odak-eylem {
  display: flex;
  gap: 0.5rem;
  align-items: center;
  justify-content: center;
}

.oyun__odak-not {
  font-size: 0.85rem;
}

.oyun__bekle {
  font-weight: 800;
}

.onay {
  position: fixed;
  inset: 0;
  z-index: 10;
  display: grid;
  place-items: end center;
  padding: 1rem 1rem calc(1rem + var(--guvenli-alt));
  background: rgb(18 44 48 / 0.6);
}

.onay__kutu {
  display: grid;
  gap: 0.75rem;
  width: min(100%, 26rem);
  padding: 1.25rem;
  border-radius: var(--yaricap);
  background: var(--renk-fildisi);
  color: var(--yazi);
}

.onay__kutu h2 {
  font-size: 1.4rem;
  font-weight: 900;
}

.onay__eylem {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
}

.onay__eylem .eylem {
  flex: 1 1 10rem;
}

.onay__eylem .dugme {
  border-color: var(--yazi);
  color: var(--yazi);
}

/* Yatay telefon: eylemler sağda sütun. */
@media (orientation: landscape) and (max-height: 540px) {
  .oyun {
    display: grid;
    grid-template: 'lab lab' auto 'ust ust' auto 'tabla alt' 1fr 'ipucu alt' auto / 1fr auto;
  }

  .oyun__lab { grid-area: lab; }
  .oyun__ust { grid-area: ust; padding-block: 0.2rem; }
  .oyun__tabla { grid-area: tabla; }
  .oyun__ipucu { grid-area: ipucu; padding-block: 0.1rem; }

  .oyun__alt {
    grid-area: alt;
    flex-direction: column;
    flex-wrap: nowrap;
    justify-content: center;
    width: 10.5rem;
    padding-right: calc(0.5rem + var(--guvenli-sag));
  }

  .oyun__alt > * {
    width: 100%;
  }

  .dugme--genis {
    flex: 0 0 auto;
  }
}
</style>
