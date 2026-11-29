<template>
  <div ref="el" class="card" style="height:62vh; min-height:360px; padding:0; overflow:hidden;" role="region" aria-label="Carte"></div>
</template>

<script setup>
import { ref, onMounted, watch } from 'vue'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { BOUNDS, EUROPE } from '../data/countries.js'

const props = defineProps({ country: String, region: Object })
const el = ref(null)
let map, marker

function update() {
  map.invalidateSize() // la taille du conteneur a pu changer (rotation, clavier…)
  marker?.remove()
  marker = null
  const bounds = L.latLngBounds(BOUNDS[props.country] || EUROPE)
  const r = props.region
  if (r && !bounds.contains([r.lat, r.lon])) {
    map.setView([r.lat, r.lon], 9) // outre-mer : hors de l'emprise du pays
  } else {
    map.fitBounds(bounds, { padding: [10, 10] })
  }
  if (r) {
    marker = L.circleMarker([r.lat, r.lon], { radius: 9, color: '#fff', weight: 2, fillColor: '#d11f3a', fillOpacity: 1 })
      .bindTooltip(r.name, { permanent: true, direction: 'top', offset: [0, -8] })
      .addTo(map)
  }
}

onMounted(() => {
  map = L.map(el.value, { zoomSnap: 0.25 })
  L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom: 18,
    attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
  }).addTo(map)
  update()
})

watch(() => [props.country, props.region], update)
</script>
