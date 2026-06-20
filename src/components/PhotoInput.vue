<template>
  <div style="margin-top:1rem; text-align:center;">
    <!-- Caméra en direct -->
    <div v-if="cameraOn" style="position:relative; max-width:400px; margin:0 auto;">
      <video
        ref="video"
        autoplay
        playsinline
        muted
        style="width:100%; border-radius:8px; background:#000;"
      ></video>
      <div style="margin-top:.5rem;">
        <button @click="capturePhoto" :disabled="loading" style="margin:.25rem;">📸 Capturer</button>
        <button @click="stopCamera" style="margin:.25rem;">✖ Fermer</button>
      </div>
    </div>

    <!-- Boutons de lancement -->
    <div v-else style="margin:.5rem 0;">
      <button @click="startCamera" style="margin:.25rem;">📷 Ouvrir la caméra</button>
      <label style="margin:.25rem; display:inline-block; cursor:pointer;">
        🖼️ Choisir une image
        <input
          type="file"
          accept="image/*"
          capture="environment"
          @change="onFileChange"
          style="display:none;"
        />
      </label>
    </div>

    <!-- Aperçu de la photo analysée -->
    <div v-if="preview" style="margin:.75rem 0;">
      <img :src="preview" alt="Aperçu de la plaque" style="max-width:400px; width:100%; border-radius:8px;" />
    </div>

    <!-- État de l'analyse -->
    <div v-if="loading" style="margin:1rem;">🔍 Analyse en cours… {{ progress }}%</div>

    <div v-if="!loading && rawText" style="margin:1rem;">
      <p v-if="detected">
        Préfixe détecté : <strong>{{ detected }}</strong>
        <button @click="emitExtract" style="margin-left:.5rem;">Continuer</button>
      </p>
      <p v-else style="color:#b00;">
        Aucun préfixe reconnu. Texte lu : « {{ rawText || '—' }} ».
        Réessaie ou saisis-le manuellement.
      </p>
    </div>

    <canvas ref="canvas" style="display:none;"></canvas>
  </div>
</template>

<script setup>
import { ref, onBeforeUnmount } from 'vue'
import { createWorker } from 'tesseract.js'
import prefixes from '../assets/prefixes.json'

const emit = defineEmits(['extracted'])

const video = ref(null)
const canvas = ref(null)
const cameraOn = ref(false)
const loading = ref(false)
const progress = ref(0)
const preview = ref('')
const rawText = ref('')
const detected = ref('')

let stream = null

// Préfixes valides (1 à 3 lettres), pour valider l'OCR.
const validPrefixes = new Set(prefixes.map((p) => p.prefix.toUpperCase()))

// Les trémas sont souvent lus comme leur lettre de base par l'OCR.
// Table : forme sans tréma -> vrai préfixe (utile en repli).
const normalize = (s) => s.replace(/Ä/g, 'A').replace(/Ö/g, 'O').replace(/Ü/g, 'U')
const normalizedMap = new Map()
for (const p of validPrefixes) {
  const key = normalize(p)
  if (!normalizedMap.has(key)) normalizedMap.set(key, p)
}

const startCamera = async () => {
  try {
    stream = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: { ideal: 'environment' } },
      audio: false,
    })
    cameraOn.value = true
    // Attendre le rendu du <video> avant d'assigner le flux.
    await Promise.resolve()
    if (video.value) {
      video.value.srcObject = stream
    }
  } catch (err) {
    alert("Impossible d'accéder à la caméra : " + err.message + "\nUtilise plutôt « Choisir une image ».")
  }
}

const stopCamera = () => {
  if (stream) {
    stream.getTracks().forEach((t) => t.stop())
    stream = null
  }
  cameraOn.value = false
}

const capturePhoto = () => {
  const v = video.value
  const c = canvas.value
  if (!v || !c) return
  c.width = v.videoWidth
  c.height = v.videoHeight
  c.getContext('2d').drawImage(v, 0, 0, c.width, c.height)
  preview.value = c.toDataURL('image/png')
  stopCamera()
  runOcr(c)
}

const onFileChange = (e) => {
  const file = e.target.files[0]
  if (!file) return
  preview.value = URL.createObjectURL(file)
  runOcr(file)
}

const runOcr = async (image) => {
  loading.value = true
  progress.value = 0
  rawText.value = ''
  detected.value = ''

  const worker = await createWorker('deu', 1, {
    logger: (m) => {
      if (m.status === 'recognizing text') {
        progress.value = Math.round(m.progress * 100)
      }
    },
  })
  try {
    await worker.setParameters({
      tessedit_char_whitelist: 'ABCDEFGHIJKLMNOPQRSTUVWXYZÄÖÜ0123456789- ',
    })
    const { data: { text } } = await worker.recognize(image)
    rawText.value = text.trim().replace(/\s+/g, ' ')
    detected.value = detectPrefix(text) || ''
  } catch (err) {
    rawText.value = ''
    alert("Erreur lors de l'analyse : " + err.message)
  } finally {
    await worker.terminate()
    loading.value = false
  }
}

// Détecte le préfixe en le validant contre la liste réelle.
// On parcourt les "mots" lus et on retient le plus long préfixe valide
// trouvé en début de mot (3 lettres prioritaires sur 2, puis 1).
const detectPrefix = (text) => {
  const cleaned = text.toUpperCase().replace(/[^A-ZÄÖÜ0-9-]/g, ' ')
  const tokens = cleaned.split(/[\s-]+/).filter(Boolean)

  // Liste ordonnée de candidats (début de chaque mot, 3 lettres puis 2 puis 1).
  const candidates = []
  for (const tok of tokens) {
    const letters = tok.replace(/[^A-ZÄÖÜ]/g, '')
    if (!letters) continue
    for (let len = Math.min(3, letters.length); len >= 1; len--) {
      candidates.push(letters.slice(0, len))
    }
  }

  // 1er passage : correspondance exacte, en privilégiant le préfixe le plus long.
  let best = null
  for (const cand of candidates) {
    if (validPrefixes.has(cand) && (!best || cand.length > best.length)) best = cand
  }
  if (best) return best

  // 2e passage : repli sur la forme sans tréma (ex. OCR « FU » -> « FÜ »).
  for (const cand of candidates) {
    const match = normalizedMap.get(normalize(cand))
    if (match && (!best || match.length > best.length)) best = match
  }
  return best
}

const emitExtract = () => {
  if (detected.value) emit('extracted', detected.value)
}

onBeforeUnmount(stopCamera)
</script>
