<script setup lang="ts">
import type { LabKipi, LabOlcum, PortreLab } from '~/game3d/portreLab'

useSeoMeta({ title: 'Portre lab · Kim Saklı?', robots: 'noindex' })

const route = useRoute()
// ?katalog=N: üretilmiş katalogdan kN..kN+19 (20 yuva). Yoksa Faz 01 deneme büstleri.
const katalogBas = Number(route.query.katalog ?? 0)
const MODELLER: string[] = katalogBas
  ? Array.from({ length: 20 }, (_, i) => `k${String(katalogBas + i).padStart(4, '0')}`)
  : ['lab-01', 'lab-02', 'lab-03', 'lab-04', 'lab-05', 'lab-06']

const tuval = ref<HTMLCanvasElement | null>(null)
const kip = ref<LabKipi>(route.query.kip === 'yuva' || katalogBas ? 'yuva' : 'tek')
const secili = ref<string>(MODELLER[0]!)
const aci = ref(0)
const yukleniyor = ref(true)
const hata = ref('')
const olcum = ref<LabOlcum | null>(null)
const olcuyor = ref(false)
let lab: PortreLab | null = null
let gozlemci: ResizeObserver | null = null

async function goster() {
  if (!lab) return
  yukleniyor.value = true
  hata.value = ''
  olcum.value = null
  try {
    if (kip.value === 'tek') await lab.tekGoster(secili.value)
    else await lab.yuvaGoster([...MODELLER])
    aci.value = 0
  }
  catch (e) {
    hata.value = 'Modeller yüklenemedi. Önce pnpm models:lab çalıştır. ' + String(e)
  }
  finally {
    yukleniyor.value = false
  }
}

async function olc() {
  if (!lab) return
  olcuyor.value = true
  olcum.value = await lab.olc(120)
  olcuyor.value = false
}

watch([kip, secili], goster)
watch(aci, d => lab?.dondur(d))

onMounted(async () => {
  const { PortreLab } = await import('~/game3d/portreLab')
  if (!tuval.value) return
  lab = new PortreLab(tuval.value)
  gozlemci = new ResizeObserver(() => lab?.boyutla())
  gozlemci.observe(tuval.value)
  Object.assign(window, {
    __portreLab: {
      goster: async (k: LabKipi, id?: string) => { kip.value = k; if (id) secili.value = id; await nextTick(); await goster() },
      dondur: (d: number) => { aci.value = d },
      olc: (n?: number) => lab!.olc(n),
      bilgi: () => lab!.bilgi
    }
  })
  await goster()
})

onBeforeUnmount(() => {
  gozlemci?.disconnect()
  lab?.dispose()
  lab = null
})
</script>

<template>
  <main class="lab">
    <header class="lab__ust">
      <h1>Portre lab <span>yalnız geliştirme</span></h1>
      <div class="lab__kip" role="group" aria-label="Görünüm">
        <button type="button" :aria-pressed="kip === 'tek'" @click="kip = 'tek'">Tek büst</button>
        <button type="button" :aria-pressed="kip === 'yuva'" @click="kip = 'yuva'">20 yuva</button>
      </div>
    </header>

    <div class="lab__sahne" :data-hazir="!yukleniyor && !hata">
      <canvas ref="tuval" class="lab__tuval" aria-label="3B portre önizlemesi" />
      <p v-if="kip === 'yuva'" class="lab__not">{{ katalogBas ? `Katalog grubu k${String(katalogBas).padStart(4, '0')}–k${String(katalogBas + 19).padStart(4, '0')} · görsel onay bekliyor` : "Yük denemesi: 6 model 20 yuvada tekrar kullanılıyor. Nihai 20'li seçim değildir." }}</p>
      <p v-if="yukleniyor" class="lab__durum" role="status">Yükleniyor…</p>
      <p v-if="hata" class="lab__durum lab__durum--hata" role="alert">{{ hata }}</p>
    </div>

    <footer class="lab__alt">
      <template v-if="kip === 'tek'">
        <div class="lab__modeller" role="group" aria-label="Büst">
          <button v-for="m in MODELLER" :key="m" type="button" :aria-pressed="secili === m" @click="secili = m">{{ m.startsWith('k') ? m.slice(1) : m.slice(4) }}</button>
        </div>
        <label class="lab__aci">Dönüş {{ aci }}°
          <input v-model.number="aci" type="range" min="-35" max="35" step="1">
        </label>
      </template>
      <button type="button" class="lab__olc" :disabled="olcuyor || yukleniyor" @click="olc">{{ olcuyor ? 'Ölçülüyor…' : 'Ölç (120 kare)' }}</button>
      <dl v-if="olcum" class="lab__olcum">
        <dt>Kare ort / p95</dt><dd>{{ olcum.kareOrtMs }} / {{ olcum.kareP95Ms }} ms</dd>
        <dt>Çizim ort</dt><dd>{{ olcum.cizimOrtMs }} ms</dd>
        <dt>Çağrı / üçgen</dt><dd>{{ olcum.cizimCagrisi }} / {{ olcum.ucgen }}</dd>
        <dt>Model indirme</dt><dd>{{ (olcum.modelBayt / 1024).toFixed(0) }} KB · {{ olcum.modelDosya }} dosya</dd>
        <dt>GPU</dt><dd>{{ olcum.renderer }}</dd>
      </dl>
    </footer>
  </main>
</template>

<style scoped>
.lab {
  display: grid;
  grid-template-rows: auto 1fr auto;
  height: 100vh;
  height: 100dvh;
  padding: var(--guvenli-ust) var(--guvenli-sag) var(--guvenli-alt) var(--guvenli-sol);
}

.lab__ust,
.lab__alt {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
  align-items: center;
  justify-content: space-between;
  padding: 0.5rem 0.75rem;
}

.lab__ust h1 {
  font-size: 1.1rem;
}

.lab__ust h1 span {
  color: var(--vurgu);
  font-size: 0.75rem;
  font-weight: 700;
}

.lab__sahne {
  position: relative;
  min-height: 0;
}

.lab__tuval {
  display: block;
  width: 100%;
  height: 100%;
  touch-action: none;
}

.lab__not,
.lab__durum {
  position: absolute;
  inset: auto 0.75rem 0.5rem;
  padding: 0.35rem 0.6rem;
  border-radius: 0.5rem;
  background: rgb(18 44 48 / 0.85);
  font-size: 0.8rem;
}

.lab__durum {
  inset: 0.5rem 0.75rem auto;
}

.lab__durum--hata {
  background: var(--renk-mercan);
  color: var(--yazi);
}

button {
  min-height: var(--dokunma);
  min-width: var(--dokunma);
  padding: 0 0.75rem;
  border: 2px solid var(--yazi-acik);
  border-radius: 999px;
  background: transparent;
  color: var(--yazi-acik);
  font: inherit;
  font-weight: 700;
}

button[aria-pressed='true'] {
  background: var(--renk-kayisi);
  border-color: var(--renk-kayisi);
  color: var(--yazi);
}

.lab__kip,
.lab__modeller {
  display: flex;
  gap: 0.35rem;
}

.lab__aci {
  display: grid;
  flex: 1 1 10rem;
  font-size: 0.85rem;
}

.lab__aci input {
  min-height: var(--dokunma);
  accent-color: var(--renk-kayisi);
}

.lab__olcum {
  display: grid;
  grid-template-columns: auto 1fr;
  gap: 0.1rem 0.75rem;
  width: 100%;
  margin: 0;
  font-size: 0.8rem;
}

.lab__olcum dd {
  margin: 0;
  overflow-wrap: anywhere;
}
</style>
