<template>
  <div class="card" style="text-align:center;">
    <label class="photo-btn">
      📷 Photographier une plaque
      <input type="file" accept="image/*" capture="environment" @change="onFile" class="visually-hidden" />
    </label>
    <img v-if="preview" :src="preview" alt="Photo analysée" style="display:block; max-width:100%; max-height:220px; margin:.75rem auto 0; border-radius:8px;" />
    <p v-if="loading" aria-live="polite">🔍 Analyse en cours…</p>
    <p v-if="error" class="error" role="alert">{{ error }}</p>
  </div>
</template>

<script setup>
import { ref } from 'vue'

const emit = defineEmits(['result'])
const preview = ref('')
const loading = ref(false)
const error = ref('')

// Réduit la photo (1280 px max) : moins de tokens côté Claude, envoi plus rapide.
async function toJpegBase64(file) {
  const bmp = await createImageBitmap(file)
  const scale = Math.min(1, 1280 / Math.max(bmp.width, bmp.height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(bmp.width * scale)
  canvas.height = Math.round(bmp.height * scale)
  canvas.getContext('2d').drawImage(bmp, 0, 0, canvas.width, canvas.height)
  return canvas.toDataURL('image/jpeg', 0.85)
}

async function onFile(e) {
  const file = e.target.files[0]
  e.target.value = '' // permet de reprendre la même photo
  if (!file) return
  error.value = ''
  loading.value = true
  try {
    const dataUrl = await toJpegBase64(file)
    preview.value = dataUrl
    const res = await fetch('/api/plaque', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ image: dataUrl.split(',')[1], mediaType: 'image/jpeg' }),
    })
    const data = await res.json()
    if (!res.ok) throw new Error(data.error || 'Erreur inconnue')
    if (!data.country) throw new Error(data.note || 'Aucune plaque reconnue sur cette photo.')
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
