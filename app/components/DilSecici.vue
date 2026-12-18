<script setup lang="ts">
import type { Dil } from '~/composables/useDil'

// Her ekranda aynı sabit köşe. Dil adları kendi dillerinde okunur (ekran okuyucu için lang).
const { dil, sec, t } = useDil()
const SECENEKLER: { d: Dil, kisa: string, ad: string }[] = [
  { d: 'tr', kisa: 'TR', ad: 'Türkçe' },
  { d: 'ru', kisa: 'RU', ad: 'Русский' }
]
</script>

<template>
  <div class="dil-secici" role="group" :aria-label="t('dil.etiket')">
    <button
      v-for="s in SECENEKLER"
      :key="s.d"
      type="button"
      class="dil-secici__dugme"
      :lang="s.d"
      :aria-label="s.ad"
      :aria-pressed="dil === s.d"
      @click="sec(s.d)"
    >
      {{ s.kisa }}
    </button>
  </div>
</template>

<style scoped>
.dil-secici {
  position: fixed;
  z-index: 40;
  top: calc(0.35rem + var(--guvenli-ust));
  right: calc(0.35rem + var(--guvenli-sag));
  display: flex;
  padding: 2px;
  border-radius: 999px;
  background: #122C30;
  box-shadow: 0 0 0 1px rgba(255, 245, 225, 0.25);
}

.dil-secici__dugme {
  min-width: 44px;
  min-height: 44px;
  padding: 0 0.5rem;
  border: 0;
  border-radius: 999px;
  background: transparent;
  color: #FFF5E1;
  font: inherit;
  font-size: 0.8rem;
  font-weight: 800;
  letter-spacing: 0.04em;
}

.dil-secici__dugme[aria-pressed='true'] {
  background: #FFCA64;
  color: #122C30;
}

.dil-secici__dugme:focus-visible {
  outline: 3px solid #F16C50;
  outline-offset: 1px;
}
</style>
