<script setup lang="ts">
import type { CizimTanimi } from '#shared/katalog'
import type { OyunSahnesi, Yerlesim, YuvaKutusu } from '~/game3d/OyunSahnesi'

const props = defineProps<{
  kartlar: CizimTanimi[]
  kapali: ReadonlySet<string>
  /** Kural kilidi veya mod bilgisi için düğme ipucu. */
  ipucu: string
  secili: string | null
  odakKart: CizimTanimi | null
  odakEtiketi: string
  /** Oyuncunun kendi gizli kişisi: tabla yüklendikten sonra yakın modeli düşük öncelikle hazırlanır. */
  kendi?: CizimTanimi | null
}>()
const emit = defineEmits<{ dokun: [id: string], incele: [id: string], hazir: [], durum: [d: { yukleniyor: boolean, eksik: string[] }] }>()

const dev = import.meta.dev
const UZUN_BASIS_MS = 450
const HAREKET_ESIGI = 10

const kap = ref<HTMLDivElement | null>(null)
const tuval = ref<HTMLCanvasElement | null>(null)
const kutular = ref<YuvaKutusu[]>([])
const yerlesim = ref<Yerlesim>('dikey')
const hazir = ref(false)
const baglamKayip = ref(false)
const yeniden = ref(false)
const eksikler = computed(() => kutular.value.filter(k => k.eksik).map(k => k.id))
watch([hazir, eksikler], () => emit('durum', { yukleniyor: !hazir.value, eksik: eksikler.value }), { immediate: true })
let sahne: OyunSahnesi | null = null
let gozlemci: ResizeObserver | null = null
let hareketSorgusu: MediaQueryList | null = null

const { t, ad: adCevir } = useDil()
/** Kartın adı seçili dilde (Rusçada Kiril); kimlik ve oyun durumu dilden bağımsız. */
const ad = (id: string) => adCevir(props.kartlar.find(k => k.id === id)?.ad ?? '')
const hamAd = (id: string) => props.kartlar.find(k => k.id === id)?.ad ?? ''
const gecici = (id: string) => import.meta.dev && props.kartlar.find(k => k.id === id)?.model.onayli === false

// --- Dokunma: kısa dokunuş, uzun basış (inceleme), hareket eşiği, iptal ---
let basis: { id: string, x: number, y: number, zaman: ReturnType<typeof setTimeout>, tuketildi: boolean } | null = null

function basildi(e: PointerEvent, id: string) {
  if (e.button !== 0) return
  iptal()
  basis = {
    id, x: e.clientX, y: e.clientY, tuketildi: false,
    zaman: setTimeout(() => {
      if (!basis) return
      basis.tuketildi = true
      emit('incele', id)
    }, UZUN_BASIS_MS)
  }
}
function hareket(e: PointerEvent) {
  if (basis && Math.hypot(e.clientX - basis.x, e.clientY - basis.y) > HAREKET_ESIGI) iptal()
}
function birakildi(id: string) {
  if (!basis || basis.id !== id) return
  const tuketildi = basis.tuketildi
  iptal()
  if (!tuketildi) emit('dokun', id)
}
function iptal() {
  if (basis) clearTimeout(basis.zaman)
  basis = null
}
/** Klavye ve ekran okuyucu: Enter/Space tıklaması (detail 0). İşaretçi tıklamaları pointerup ile işlendi. */
function tiklandi(e: MouseEvent, id: string) {
  if (e.detail === 0) emit('dokun', id)
}

// --- İnceleme sürükleme ---
let surukle: number | null = null
function odakBasildi(e: PointerEvent) {
  if ((e.target as HTMLElement).closest('button, a')) return // düğme tıklamaları yakalanmaz
  surukle = e.clientX
  ;(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId)
}
function odakSurukle(e: PointerEvent) {
  if (surukle === null || !sahne || !tuval.value) return
  sahne.odakDondur((e.clientX - surukle) / tuval.value.clientWidth)
  surukle = e.clientX
}
const odakBirak = () => { surukle = null }

const sahneKarti = (c: CizimTanimi) => ({ id: c.id, tabla: c.model.tabla, yakin: c.model.yakin })
async function tablayiKur(k: CizimTanimi[]) {
  if (!sahne || !k.length) return
  hazir.value = false
  const kurulum = sahne.tablaKur(k.map(sahneKarti))
  sahne.kapaliAyarla(props.kapali, false) // yuvalar eşzamanlı kurulur; kapalılar yükleme sırasında da kapalı
  await kurulum
  if (!sahne || k !== props.kartlar) return
  sahne.kapaliAyarla(props.kapali, false)
  hazir.value = true
  emit('hazir')
  // Önce 20 tabla büstü, ardından yalnız kendi gizli yüzün.
  sahne.onYukle(props.kendi?.model.yakin ?? null)
}
async function tekrarYukle() {
  if (!sahne || yeniden.value) return
  yeniden.value = true
  try {
    await sahne.tekrarYukle()
    sahne?.kapaliAyarla(props.kapali, false)
  }
  finally {
    yeniden.value = false
  }
}
watch(() => props.kartlar, k => void tablayiKur(k))
watch(() => props.kendi?.id, () => { if (hazir.value) sahne?.onYukle(props.kendi?.model.yakin ?? null) })
watch(() => props.kapali, k => sahne?.kapaliAyarla(k))
watch(() => props.odakKart, k => void sahne?.odakGoster(k ? sahneKarti(k) : null))

onMounted(async () => {
  const { OyunSahnesi } = await import('~/game3d/OyunSahnesi')
  if (!tuval.value || !kap.value) return
  sahne = new OyunSahnesi(tuval.value)
  hareketSorgusu = matchMedia('(prefers-reduced-motion: reduce)')
  sahne.azaltilmisHareket = hareketSorgusu.matches
  sahne.onKutular = (k, y) => {
    kutular.value = k
    yerlesim.value = y
  }
  sahne.onBaglam = (d) => { baglamKayip.value = d === 'kayip' }
  gozlemci = new ResizeObserver(() => sahne?.boyutla())
  gozlemci.observe(kap.value)
  if (import.meta.dev) {
    Object.assign(window, { __oyunTabla: {
      bilgi: () => sahne?.bilgi, hareketli: () => sahne?.hareketli, odakDerece: (d: number) => sahne?.odakDereceAyarla(d),
      baglamKaybi: () => sahne?.baglamKaybiDene()
    } })
  }
  if (props.odakKart) void sahne.odakGoster(sahneKarti(props.odakKart))
  await tablayiKur(props.kartlar)
})

onBeforeUnmount(() => {
  iptal()
  gozlemci?.disconnect()
  sahne?.dispose()
  sahne = null
})
</script>

<template>
  <div ref="kap" class="tabla" :data-hazir="hazir" :data-yerlesim="yerlesim">
    <canvas ref="tuval" class="tabla__tuval" aria-hidden="true" />
    <p v-if="baglamKayip" class="tabla__bildirim" aria-live="polite">{{ t('tabla.yenidenKuruluyor') }}</p>
    <div v-else-if="hazir && eksikler.length && !odakKart" class="tabla__bildirim" aria-live="polite">
      <span>{{ t('tabla.eksik', { n: eksikler.length }) }}</span>
      <button type="button" class="tabla__dugme" :disabled="yeniden" :aria-busy="yeniden" @click="tekrarYukle">{{ yeniden ? t('tabla.yukleniyor') : t('tabla.tekrarYukle') }}</button>
    </div>
    <div v-show="!odakKart" class="tabla__katman" role="group" :aria-label="ipucu">
      <button
        v-for="k in kutular"
        :key="k.id"
        type="button"
        class="yuva"
        :class="{ 'yuva--kapali': kapali.has(k.id), 'yuva--secili': secili === k.id }"
        :style="{ left: `${k.x}px`, top: `${k.y}px`, width: `${k.w}px`, height: `${k.h}px` }"
        :aria-pressed="kapali.has(k.id)"
        :aria-label="t('tabla.kartEtiketi', { ad: hamAd(k.id), kapali: kapali.has(k.id) })"
        :data-id="k.id"
        @pointerdown="basildi($event, k.id)"
        @pointermove="hareket"
        @pointerup="birakildi(k.id)"
        @pointercancel="iptal"
        @pointerleave="iptal"
        @click="tiklandi($event, k.id)"
        @contextmenu.prevent
      >
        <span class="yuva__ad">
          <span v-if="kapali.has(k.id)" class="yuva__isaret" aria-hidden="true">✕</span>
          {{ ad(k.id) }}
        </span>
        <span v-if="gecici(k.id)" class="yuva__gecici" aria-hidden="true" :title="t('tabla.onayBekliyor')">{{ t('tabla.onayHarf') }}</span>
        <span v-if="k.eksik && !kapali.has(k.id)" class="yuva__eksik" aria-hidden="true">{{ t('tabla.gorselYok') }}</span>
      </button>
    </div>
    <div
      v-if="odakKart"
      class="tabla__odak"
      @pointerdown="odakBasildi"
      @pointermove="odakSurukle"
      @pointerup="odakBirak"
      @pointercancel="odakBirak"
    >
      <div class="tabla__odak-ust">
        <p class="tabla__odak-ad">{{ odakEtiketi }}</p>
        <p v-if="dev && odakKart.model.onayli === false" class="tabla__odak-gecici">{{ t('tabla.onayBekliyorLab') }}</p>
      </div>
      <slot name="odak" />
    </div>
  </div>
</template>

<style scoped>
.tabla {
  position: relative;
  min-height: 0;
  overflow: hidden;
}

.tabla__tuval {
  display: block;
  width: 100%;
  height: 100%;
}

.tabla__katman,
.tabla__odak {
  position: absolute;
  inset: 0;
}

.yuva {
  position: absolute;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: flex-end;
  min-width: 44px;
  min-height: 44px;
  padding: 0 0 3px;
  border: 0;
  border-radius: 8px;
  background: transparent;
  color: var(--yazi);
  font: inherit;
  container-type: inline-size;
  touch-action: manipulation;
  -webkit-touch-callout: none;
  user-select: none;
  cursor: pointer;
}

.yuva:focus-visible {
  outline: 3px solid var(--odak);
  outline-offset: 2px;
}

.yuva--secili {
  outline: 3px solid var(--renk-mercan);
  outline-offset: 2px;
}

.yuva__ad {
  display: inline-flex;
  gap: 0.2em;
  align-items: center;
  max-width: 100%;
  padding: 0.05rem 0.4rem;
  border-radius: 999px;
  background: var(--renk-fildisi);
  box-shadow: 0 1px 2px rgb(0 0 0 / 0.25);
  /* Ad tek satırda ve kesilmeden kalır: yazı boyu kart genişliğine göre küçülür. */
  font-size: clamp(0.6rem, 15cqi, 0.9rem);
  font-weight: 800;
  line-height: 1.25;
  white-space: nowrap;
  text-align: center;
}

.yuva--kapali .yuva__ad {
  background: var(--renk-murekkep);
  color: var(--renk-fildisi);
  text-decoration: line-through;
}

.yuva__isaret {
  color: var(--renk-kayisi);
  text-decoration: none;
}

.yuva__gecici {
  position: absolute;
  top: 0;
  right: 0;
  width: 0.9rem;
  height: 0.9rem;
  border-radius: 0 6px 0 6px;
  background: var(--renk-kayisi);
  color: var(--yazi);
  font-size: 0.55rem;
  font-weight: 900;
  line-height: 0.9rem;
}

.tabla__bildirim {
  position: absolute;
  z-index: 3;
  left: 50%;
  bottom: 8px;
  transform: translateX(-50%);
  display: flex;
  align-items: center;
  gap: 10px;
  max-width: calc(100% - 16px);
  margin: 0;
  padding: 6px 8px 6px 12px;
  border-radius: 12px;
  background: #122C30;
  color: #FFF5E1;
  font-size: 0.85rem;
  font-weight: 700;
}

.tabla__dugme {
  min-height: 44px;
  min-width: 44px;
  padding: 0 14px;
  border: 0;
  border-radius: 10px;
  background: #F16C50;
  color: #122C30;
  font: inherit;
  font-weight: 800;
}

.tabla__dugme:focus-visible {
  outline: 3px solid #FFCA64;
  outline-offset: 2px;
}

.tabla__dugme:disabled {
  opacity: 0.6;
}

.yuva__eksik {
  position: absolute;
  top: 40%;
  left: 0;
  right: 0;
  color: var(--yazi);
  font-size: 0.6rem;
  font-weight: 700;
  text-align: center;
  white-space: normal;
}

.tabla__odak {
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  padding: 0.75rem;
  touch-action: none;
}

.tabla__odak-ust {
  display: grid;
  justify-items: center;
}

.tabla__odak-ad {
  padding: 0.25rem 0.9rem;
  border-radius: 999px;
  background: var(--renk-fildisi);
  color: var(--yazi);
  font-size: 1.15rem;
  font-weight: 900;
}

.tabla__odak-gecici {
  margin-top: 0.25rem;
  padding: 0 0.5rem;
  border-radius: 4px;
  background: var(--renk-kayisi);
  color: var(--yazi);
  font-size: 0.75rem;
  font-weight: 800;
}
</style>
