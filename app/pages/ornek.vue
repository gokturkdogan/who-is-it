<script setup lang="ts">
useSeoMeta({ title: 'Yerel örnek · Kim Saklı?' })

const adimlar = [
  'Oda kurarsın, arkadaşın davet bağlantısıyla katılır.',
  'İkinize de ayrı 20 kart ve gizli birer karakter verilir.',
  'Sıran gelince sesli bir soru sorarsın, arkadaşın yüz yüze yanıtlar.',
  'Uymayan kartları kapatır, sırayı arkadaşına verirsin.',
  'Emin olunca tahmin edersin. Yanlış tahmin eli kaybettirir.'
] as const
</script>

<template>
  <main class="sayfa ornek">
    <h1 class="ornek__baslik">Yerel örnek</h1>

    <p class="ornek__uyari" role="status">
      Oda kurulmadı. Davet bağlantısı veya oda kodu üretilmedi. Gerçek oda sunucu hazır olunca açılacak.
    </p>

    <section class="ornek__kart" aria-labelledby="nasil">
      <h2 id="nasil">Bir el nasıl oynanır?</h2>
      <ol class="ornek__adimlar">
        <li v-for="adim in adimlar" :key="adim">{{ adim }}</li>
      </ol>
    </section>

    <NuxtLink to="/" class="eylem eylem--ikincil ornek__geri">Ana ekrana dön</NuxtLink>
  </main>
</template>

<style scoped>
.ornek {
  gap: 1rem;
  max-width: 32rem;
  margin-inline: auto;
}

.ornek__baslik {
  font-size: 2rem;
  font-weight: 900;
}

.ornek__uyari {
  padding: 0.75rem 1rem;
  border-radius: var(--yaricap);
  background: var(--renk-kayisi);
  color: var(--yazi);
  font-weight: 700;
}

.ornek__kart {
  padding: 1.25rem;
  border-radius: var(--yaricap);
  background: var(--yuzey);
  color: var(--yazi);
}

.ornek__kart h2 {
  font-size: 1.25rem;
}

.ornek__adimlar {
  display: grid;
  gap: 0.5rem;
  margin: 0.75rem 0 0;
  padding-left: 1.25rem;
}

.ornek__geri {
  margin-top: auto;
}
</style>
