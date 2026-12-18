<script setup lang="ts">
import { istekKimligi, odaKurApi } from '~/oyun/api'
import { davetKoy } from '~/oyun/davetBellegi'

const { t } = useDil()
useSeoMeta({ title: () => t('uygulama.ad') })

const kuruluyor = ref(false)
const hata = ref(false)
const yarim = ref<{ id: string } | null>(null)
let requestId = ''

async function odaKur() {
  kuruluyor.value = true
  hata.value = false
  requestId ||= istekKimligi() // yanıt kaybolursa aynı kimlik aynı odayı döndürür
  try {
    const { odaId, davet } = await odaKurApi(requestId)
    if (davet) davetKoy(odaId, davet)
    requestId = ''
    await navigateTo(`/oda/${odaId}`)
  }
  catch {
    hata.value = true
  }
  finally {
    kuruluyor.value = false
  }
}

onMounted(async () => {
  // Aynı tarayıcının süresi dolmamış odası varsa geri dönüş sun.
  const r = await fetch('/api/session', { credentials: 'same-origin', cache: 'no-store' }).then(y => y.json()).catch(() => null) as { odalar?: { id: string }[] } | null
  yarim.value = r?.odalar?.[0] ?? null
})
</script>

<template>
  <main class="sayfa giris">
    <div class="giris__tabla" aria-hidden="true">
      <span v-for="n in 6" :key="n" class="giris__kart" :class="{ 'giris__kart--kapali': n === 3 || n === 4 }" />
    </div>

    <div class="giris__metin">
      <p class="giris__etiket">{{ t('giris.etiket') }}</p>
      <h1 class="giris__baslik">{{ t('uygulama.ad') }}</h1>
      <p class="giris__alt">{{ t('giris.alt') }}</p>
    </div>

    <div class="giris__eylemler">
      <button type="button" class="eylem eylem--ana giris__oda" :disabled="kuruluyor" @click="odaKur">{{ kuruluyor ? t('giris.kuruluyor') : t('giris.odaKur') }}</button>
      <NuxtLink v-if="yarim" :to="`/oda/${yarim.id}`" class="eylem eylem--ikincil">{{ t('giris.odanaDon') }}</NuxtLink>
      <p v-if="hata" class="giris__hata" role="alert">{{ t('giris.hata') }}</p>
      <p class="giris__not">{{ t('giris.not') }} <NuxtLink to="/ornek">{{ t('giris.nasil') }}</NuxtLink></p>
    </div>
  </main>
</template>

<style scoped>
.giris {
  justify-content: space-between;
  gap: 1.5rem;
  max-width: 32rem;
  margin-inline: auto;
}

.giris__tabla {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 0.6rem;
  width: min(100%, 15rem);
  margin: 1rem auto 0;
}

.giris__kart {
  aspect-ratio: 4 / 5;
  border-radius: 0.75rem;
  background: var(--yuzey);
  box-shadow: inset 0 -0.35rem 0 var(--renk-kayisi);
}

.giris__kart--kapali {
  background: var(--renk-mercan);
  box-shadow: inset 0 0.35rem 0 rgb(18 44 48 / 0.25);
  transform: perspective(20rem) rotateX(55deg) translateY(25%);
  transform-origin: bottom;
}

.giris__metin {
  text-align: center;
}

.giris__etiket {
  color: var(--vurgu);
  font-size: 0.875rem;
  font-weight: 700;
  letter-spacing: 0.08em;
  text-transform: uppercase;
}

.giris__baslik {
  font-size: clamp(2.5rem, 12vw, 3.5rem);
  font-weight: 900;
  line-height: 1.1;
}

.giris__alt {
  margin-top: 0.5rem;
  font-size: 1.25rem;
}

.giris__eylemler {
  display: grid;
  gap: 0.75rem;
  text-align: center;
}

.giris__oda {
  width: 100%;
  min-height: 3.5rem;
  font-size: 1.25rem;
}

.giris__hata {
  padding: 0.5rem 0.75rem;
  border-radius: 0.75rem;
  background: var(--renk-kayisi);
  color: var(--yazi);
  font-weight: 700;
}

.giris__not {
  font-size: 0.9375rem;
  opacity: 0.9;
}

/* Yatay telefon: süsleme tablası solda, metin ve ana eylem sağda; ana eylem kaydırmadan görünür. */
@media (orientation: landscape) and (max-height: 520px) {
  .giris {
    display: grid;
    grid-template-columns: minmax(0, 11rem) minmax(0, 1fr);
    grid-template-areas: 'tabla metin' 'tabla eylem';
    align-content: center;
    align-items: center;
    gap: 0.5rem 2rem;
    max-width: 48rem;
  }

  .giris__tabla {
    grid-area: tabla;
    width: 100%;
    margin: 0;
  }

  .giris__metin {
    grid-area: metin;
  }

  .giris__eylemler {
    grid-area: eylem;
  }

  .giris__baslik {
    font-size: 2.5rem;
  }
}
</style>
