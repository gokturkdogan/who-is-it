<script setup lang="ts">
useSeoMeta({ title: 'Kim Saklı?' })
</script>

<template>
  <main class="sayfa giris">
    <div class="giris__tabla" aria-hidden="true">
      <span v-for="n in 6" :key="n" class="giris__kart" :class="{ 'giris__kart--kapali': n === 3 || n === 4 }" />
    </div>

    <div class="giris__metin">
      <p class="giris__etiket">Çalışma adı</p>
      <h1 class="giris__baslik">Kim Saklı?</h1>
      <p class="giris__alt">Bir arkadaşınla yüz yüze oyna</p>
    </div>

    <div class="giris__eylemler">
      <NuxtLink to="/ornek" class="eylem eylem--ana giris__oda">Oda kur</NuxtLink>
      <p class="giris__not">Mikrofon gerekmez. Sorular yüz yüze sorulur.</p>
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

.giris__not {
  font-size: 0.9375rem;
  opacity: 0.9;
}
</style>
