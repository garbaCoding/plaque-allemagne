<template>
  <form class="card" @submit.prevent="submit" style="display:flex; gap:.5rem; flex-wrap:wrap; justify-content:center; align-items:center;">
    <label for="manual-country" class="muted">Saisie manuelle :</label>
    <select id="manual-country" v-model="country" aria-label="Pays">
      <option v-for="iso in Object.keys(REGIONS)" :key="iso" :value="iso">{{ flag(iso) }} {{ countryName(iso) }}</option>
    </select>
    <input
      v-model="code"
      aria-label="Code régional"
      :placeholder="country === 'FR' ? 'n° département' : 'code (ex. M, W, VD)'"
      maxlength="3"
      style="width:9em; text-transform:uppercase; text-align:center;"
    />
    <button class="primary" :disabled="!code.trim()">Situer</button>
  </form>
</template>

<script setup>
import { ref } from 'vue'
import { REGIONS, countryName, flag } from '../data/countries.js'

const emit = defineEmits(['result'])
const country = ref('DE')
const code = ref('')

const submit = () =>
  emit('result', { country: country.value, region_code: code.value.trim(), plate_text: '', confidence: 'high', note: '' })
</script>
