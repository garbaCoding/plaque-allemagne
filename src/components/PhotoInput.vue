<template>
  <div class="card" style="text-align:center;">
    <label class="photo-btn">
      📷 Photographier une plaque
      <input type="file" accept="image/*" capture="environment" @change="onFile" class="visually-hidden" />
    </label>
    <p v-if="loading" aria-live="polite">🔍 Analyse en cours…</p>
    <p v-if="error" class="error" role="alert">{{ error }}</p>
    <form v-if="askKey" @submit.prevent="saveKey" style="display:flex; gap:.5rem; justify-content:center; margin-top:.5rem;">
      <input v-model="keyInput" type="password" aria-label="Clé d’accès" placeholder="Clé d’accès" autocomplete="off" style="flex:1; min-width:0;" />
      <button class="primary" :disabled="!keyInput.trim()">Enregistrer</button>
    </form>
  </div>
</template>

<script setup>
import { ref } from 'vue'

const emit = defineEmits(['result'])
const loading = ref(false)
const error = ref('')
const KEY = 'plaques-cle'

// Lien d'accès https://…/#cle=XXXX : on mémorise la clé puis on l'efface de l'URL.
const fromLink = location.hash.match(/cle=([\w-]+)/)
if (fromLink) {
  localStorage.setItem(KEY, fromLink[1])
  history.replaceState(null, '', location.pathname)
}
const askKey = ref(!localStorage.getItem(KEY))
const keyInput = ref('')
const saveKey = () => {
  localStorage.setItem(KEY, keyInput.value.trim())
  keyInput.value = ''
  askKey.value = false
  error.value = ''
}

// Réduit la photo (1280 px max) : moins de tokens côté Claude, envoi plus rapide.
async function toJpegBase64(file) {
  const bmp = await createImageBitmap(file)
  const scale = Math.min(1, 1280 / Math.max(bmp.width, bmp.height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(bmp.width * scale)
  canvas.height = Math.round(bmp.height * scale)
  canvas.getContext('2d').drawImage(bmp, 0, 0, canvas.width, canvas.height)
  return canvas.toDataURL('image/jpeg', 0.85).split(',')[1]
}

async function onFile(e) {
  const file = e.target.files[0]
  e.target.value = '' // permet de reprendre la même photo
  if (!file) return
  error.value = ''
  loading.value = true
  try {
    const res = await fetch('/api/plaque', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${localStorage.getItem(KEY) || ''}` },
      body: JSON.stringify({ image: await toJpegBase64(file), mediaType: 'image/jpeg' }),
    })
    const data = await res.json()
    if (res.status === 401) askKey.value = true
    if (!res.ok) throw new Error(data.error || 'Erreur inconnue')
    if (!data.country) throw new Error('Aucune plaque reconnue sur cette photo.')
    emit('result', data)
  } catch (err) {
    error.value = err.message
  } finally {
    loading.value = false
  }
}
</script>

<style scoped>
.photo-btn {
  display: inline-block;
  background: #1f5fd1;
  color: #fff;
  font-weight: 600;
  font-size: 1.1rem;
  padding: .8em 1.4em;
  border-radius: 10px;
  cursor: pointer;
}
.photo-btn:focus-within { outline: 3px solid #8fb3ff; outline-offset: 2px; }
</style>
