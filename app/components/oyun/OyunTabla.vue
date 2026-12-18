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
}>()
const emit = defineEmits<{ dokun: [id: string], incele: [id: string], hazir: [] }>()

const dev = import.meta.dev
const UZUN_BASIS_MS = 450
const HAREKET_ESIGI = 10

const kap = ref<HTMLDivElement | null>(null)
const tuval = ref<HTMLCanvasElement | null>(null)
const kutular = ref<YuvaKutusu[]>([])
const yerlesim = ref<Yerlesim>('dikey')
const hazir = ref(false)
let sahne: OyunSahnesi | null = null
let gozlemci: ResizeObserver | null = null
let hareketSorgusu: MediaQueryList | null = null

const ad = (id: string) => props.kartlar.find(k => k.id === id)?.ad ?? ''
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

watch(() => props.kartlar, async (k) => {
  if (!sahne || !k.length) return
  hazir.value = false
  await sahne.tablaKur(k.map(c => ({ id: c.id, tabla: c.model.tabla, yakin: c.model.yakin })))
  sahne.kapaliAyarla(props.kapali, false)
  hazir.value = true
  emit('hazir')
})
watch(() => props.kapali, k => sahne?.kapaliAyarla(k))
watch(() => props.odakKart, k => void sahne?.odakGoster(k ? { id: k.id, tabla: k.model.tabla, yakin: k.model.yakin } : null))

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
  gozlemci = new ResizeObserver(() => sahne?.boyutla())
  gozlemci.observe(kap.value)
  if (import.meta.dev) Object.assign(window, { __oyunTabla: { bilgi: () => sahne?.bilgi, hareketli: () => sahne?.hareketli, odakDerece: (d: number) => sahne?.odakDereceAyarla(d) } })
  if (props.kartlar.length) {
    await sahne.tablaKur(props.kartlar.map(c => ({ id: c.id, tabla: c.model.tabla, yakin: c.model.yakin })))
    sahne.kapaliAyarla(props.kapali, false)
    hazir.value = true
    emit('hazir')
  }
  if (props.odakKart) void sahne.odakGoster({ id: props.odakKart.id, tabla: props.odakKart.model.tabla, yakin: props.odakKart.model.yakin })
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
    <div v-show="!odakKart" class="tabla__katman" role="group" :aria-label="ipucu">
      <button
        v-for="k in kutular"
        :key="k.id"
        type="button"
        class="yuva"
        :class="{ 'yuva--kapali': kapali.has(k.id), 'yuva--secili': secili === k.id }"
        :style="{ left: `${k.x}px`, top: `${k.y}px`, width: `${k.w}px`, height: `${k.h}px` }"
        :aria-pressed="kapali.has(k.id)"
        :aria-label="`${ad(k.id)}, ${kapali.has(k.id) ? 'kapalı' : 'açık'}`"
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
        <span v-if="gecici(k.id)" class="yuva__gecici" aria-hidden="true" title="Görsel onay bekliyor">G</span>
        <span v-if="k.eksik && !kapali.has(k.id)" class="yuva__eksik" aria-hidden="true">görsel yüklenemedi</span>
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
        <p v-if="dev && odakKart.model.onayli === false" class="tabla__odak-gecici">Görsel onay bekliyor · lab</p>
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
