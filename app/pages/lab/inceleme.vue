<script setup lang="ts">
import type { PortreLab } from '~/game3d/portreLab'

// YALNIZ GELİŞTİRME: 500 yüzün sabit ışık, kadraj ve ölçekte 20'li inceleme sayfaları.
// Görüntüler yalnız test çıktısıdır; oyunda kullanılmaz.
useSeoMeta({ title: 'Yüz inceleme · lab', robots: 'noindex' })
const route = useRoute()
const grup = Math.min(25, Math.max(1, Number(route.query.grup ?? 1)))
const lod = route.query.lod === 'yakin' ? 'yakin' : 'tabla'
const aci = Number(route.query.aci ?? 0)
const ipucuGoster = route.query.ipucu !== '0'

interface Kayit { id: string, ad: string, ipuclari: string[], durum: string }
const kayitlar = ref<Kayit[]>([])
const tuval = ref<HTMLCanvasElement | null>(null)
const hazir = ref(false)
let lab: PortreLab | null = null

onMounted(async () => {
  kayitlar.value = await $fetch<Kayit[]>(`/lab-api/katalog/${grup}`)
  const { PortreLab } = await import('~/game3d/portreLab')
  if (!tuval.value) return
  lab = new PortreLab(tuval.value)
  await lab.yuvaGoster(kayitlar.value.map(k => k.id), lod, aci)
  await new Promise(r => setTimeout(r, 200))
  hazir.value = true
})
onBeforeUnmount(() => lab?.dispose())
</script>

<template>
  <main class="inceleme" :data-hazir="hazir">
    <p class="inceleme__ust">Grup {{ grup }}/25 · {{ lod === 'yakin' ? 'yakın LOD' : 'tabla LOD' }} · {{ aci }}° · sabit ışık ve ölçek</p>
    <div class="inceleme__alan">
      <canvas ref="tuval" class="inceleme__tuval" aria-hidden="true" />
      <ol class="inceleme__izgara">
        <li v-for="k in kayitlar" :key="k.id" class="inceleme__hucre">
          <span class="inceleme__ad">{{ k.id }} · {{ k.ad }}</span>
          <span v-if="ipucuGoster" class="inceleme__ipucu">{{ k.ipuclari.map(i => i.replace(/^[a-z-]+:/, '')).join(' · ') }}</span>
        </li>
      </ol>
    </div>
  </main>
</template>

<style scoped>
.inceleme {
  padding: 0.25rem;
}

.inceleme__ust {
  font-size: 0.75rem;
}

/* Izgara 4×5 hücre, hücre oranı 0,5 × 0,625: alan oranı 0,64. Kamera bu oranla birebir sığar. */
.inceleme__alan {
  position: relative;
  width: min(100%, calc((100dvh - 1.5rem) * 0.64));
  aspect-ratio: 0.64;
  margin-inline: auto;
}

.inceleme__tuval {
  display: block;
  width: 100%;
  height: 100%;
}

.inceleme__izgara {
  position: absolute;
  inset: 0;
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  grid-template-rows: repeat(5, 1fr);
  margin: 0;
  padding: 0;
  list-style: none;
  pointer-events: none;
}

.inceleme__hucre {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: flex-start;
  padding-top: 3%;
}

.inceleme__ad {
  padding: 0 0.3rem;
  border-radius: 4px;
  background: rgb(18 44 48 / 0.85);
  color: var(--renk-fildisi);
  font-size: clamp(0.5rem, 1.4vw, 0.8rem);
  font-weight: 800;
}

.inceleme__ipucu {
  max-width: 95%;
  margin-top: 0.1rem;
  color: var(--yazi);
  font-size: clamp(0.42rem, 1.05vw, 0.65rem);
  text-align: center;
}
</style>
