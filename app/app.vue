<script setup lang="ts">
const { dil, t } = useDil()
useHead({ htmlAttrs: { lang: dil } })
useSeoMeta({ description: () => t('uygulama.aciklama') })
</script>

<template>
  <NuxtPage />
  <DilSecici />
</template>
