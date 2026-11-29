<template>
  <h1>🚗 D'où vient cette voiture ?</h1>

  <PhotoInput @result="result = $event" />

  <div v-if="result" class="card" aria-live="polite">
    <div style="font-size:1.25rem; font-weight:600;">
      {{ flag(result.country) }} {{ countryName(result.country) }}
      <span v-if="region"> — {{ region.name }} <span class="muted">({{ region.code }})</span></span>
    </div>
    <div v-if="region" class="muted">{{ region.detail }}</div>
    <div v-if="result.plate_text" class="muted">Plaque lue : <strong>{{ result.plate_text }}</strong></div>
    <p v-if="result.region_code && !region && REGIONS[result.country]" class="warn">
      Code « {{ result.region_code }} » inconnu pour ce pays : la carte montre seulement le pays.
    </p>
    <p v-else-if="!REGIONS[result.country]" class="muted">La ville d'origine n'est pas encore connue pour ce pays.</p>
    <p v-if="NOTES[result.country]" class="warn">{{ NOTES[result.country] }}</p>
    <p v-if="result.confidence === 'low' || result.note" class="warn">
      {{ result.confidence === 'low' ? 'Lecture incertaine. ' : '' }}{{ result.note }}
    </p>
  </div>

  <MapView :country="result?.country" :region="region" />

  <ManualInput @result="result = $event" />
</template>

<script setup>
import { ref, computed } from 'vue'
import PhotoInput from './components/PhotoInput.vue'
import ManualInput from './components/ManualInput.vue'
import MapView from './components/MapView.vue'
import { REGIONS, NOTES, findRegion, countryName, flag } from './data/countries.js'

const result = ref(null)
const region = computed(() => result.value && findRegion(result.value.country, result.value.region_code))
</script>
