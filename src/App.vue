<template>
  <h1>🚗 D'où vient cette voiture ?</h1>

  <PhotoInput @result="result = $event" />

  <div v-if="result" class="place" aria-live="polite">
    {{ flag(result.country) }} {{ countryName(result.country) }}<span v-if="region"> — {{ region.name }}</span>
  </div>

  <MapView :country="result?.country" :region="region" />

  <ManualInput @result="result = $event" />
</template>

<script setup>
import { ref, computed } from 'vue'
import PhotoInput from './components/PhotoInput.vue'
import ManualInput from './components/ManualInput.vue'
import MapView from './components/MapView.vue'
import { findRegion, countryName, flag } from './data/countries.js'

const result = ref(null)
const region = computed(() => result.value && findRegion(result.value.country, result.value.region_code))
</script>

<style scoped>
.place { font-size: 1.25rem; font-weight: 600; text-align: center; margin: 0 0 .5rem; }
</style>
