<template>
  <div class="connect-wrapper">
    <ThemeToggle class="connect-theme" />
    <div class="connect-card">
      <h1>SVWS Prognos</h1>
      <p class="version">v{{ version }}</p>
      <p class="subtitle">Verbindung zum SVWS-Server</p>

      <form @submit.prevent="handleConnect">
        <div class="field">
          <label for="url">Server-URL</label>
          <InputText
            id="url"
            v-model="form.baseUrl"
            placeholder="https://svws-server.example.de"
            :disabled="loading"
          />
        </div>
        <div class="field">
          <label for="schema">Schema</label>
          <div v-if="schemaListe.length > 0" class="select-wrap">
            <select
              id="schema-select"
              class="p-inputtext p-component"
              :value="selectWert"
              :disabled="loading"
              @change="onSchemaSelect(($event.target as HTMLSelectElement).value)"
            >
              <option value="" disabled>Datenbank wählen …</option>
              <option v-for="s in schemaListe" :key="s" :value="s">{{ s }}</option>
              <option :value="MANUELL">Andere (manuell eingeben) …</option>
            </select>
            <i class="pi pi-chevron-down select-icon" aria-hidden="true" />
          </div>
          <InputText
            v-if="zeigeTextfeld"
            id="schema"
            v-model="form.schema"
            placeholder="schulname"
            :disabled="loading"
          />
        </div>
        <div class="field">
          <label for="user">Benutzername</label>
          <InputText
            id="user"
            v-model="form.username"
            :disabled="loading"
          />
        </div>
        <div class="field">
          <label for="pass">Passwort</label>
          <Password
            id="pass"
            v-model="form.password"
            :feedback="false"
            toggleMask
            :disabled="loading"
          />
        </div>

        <Message v-if="fehler" severity="error">{{ fehler }}</Message>

        <Button
          type="submit"
          label="Verbinden"
          :loading="loading"
          class="w-full"
        />
      </form>
    </div>
    <LegalFooter />
  </div>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import { version } from '../../package.json'
import { useRouter } from 'vue-router'
import InputText from 'primevue/inputtext'
import Password from 'primevue/password'
import Button from 'primevue/button'
import Message from 'primevue/message'
import { useAuthStore } from '@/stores/auth'
import LegalFooter from '@/components/LegalFooter.vue'
import ThemeToggle from '@/components/ThemeToggle.vue'
import { fetchSchemaList } from '@/utils/schemaList'

const router = useRouter()
const auth = useAuthStore()

// Zuletzt verwendete Verbindung (nur URL und Schema, niemals Zugangsdaten)
const STORAGE_KEY = 'svws-prognos-verbindung'

function leseGespeicherteVerbindung(): { baseUrl?: string; schema?: string } {
  try {
    const parsed = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '{}')
    return {
      baseUrl: typeof parsed?.baseUrl === 'string' ? parsed.baseUrl : undefined,
      schema: typeof parsed?.schema === 'string' ? parsed.schema : undefined,
    }
  } catch {
    return {}
  }
}

const gespeichert = leseGespeicherteVerbindung()

const form = ref({
  baseUrl: (import.meta.env.DEV ? import.meta.env.VITE_SVWS_URL : window.SVWS_TOOLS_CONFIG?.serverUrl) || gespeichert.baseUrl || '',
  schema: (import.meta.env.DEV ? import.meta.env.VITE_SVWS_SCHEMA : window.SVWS_TOOLS_CONFIG?.schema) || gespeichert.schema || '',
  username: import.meta.env.DEV ? (import.meta.env.VITE_SVWS_USERNAME ?? '') : '',
  password: import.meta.env.DEV ? (import.meta.env.VITE_SVWS_PASSWORD ?? '') : '',
})

// Schemaliste: automatisch laden, sobald die Server-URL erreichbar ist
const MANUELL = '__manuell__'
const SCHEMA_DEBOUNCE_MS = 600
// Die App akzeptiert selbstsignierte Zertifikate des SVWS-Servers generell (siehe Electron/Dev-Proxy)
const trustSelfSigned = ref(true)
const schemaListe = ref<string[]>([])
const manualMode = ref(false)
let schemaTimer: ReturnType<typeof setTimeout> | null = null
let schemaAbort: AbortController | null = null

const wertInListe = computed(() => schemaListe.value.includes(form.value.schema))
const zeigeTextfeld = computed(() => schemaListe.value.length === 0 || manualMode.value)
const selectWert = computed(() => {
  if (manualMode.value) return MANUELL
  return wertInListe.value ? form.value.schema : ''
})

function onSchemaSelect(wert: string) {
  if (wert === MANUELL) {
    manualMode.value = true
    form.value.schema = ''
  } else {
    manualMode.value = false
    form.value.schema = wert
  }
}

function schemaLadenAbbrechen() {
  if (schemaTimer) clearTimeout(schemaTimer)
  schemaTimer = null
  schemaAbort?.abort()
  schemaAbort = null
}

watch(
  [() => form.value.baseUrl, trustSelfSigned],
  ([url, trust]) => {
    schemaLadenAbbrechen()
    schemaListe.value = []
    manualMode.value = false
    if (!url.trim()) return
    schemaTimer = setTimeout(async () => {
      const ctrl = new AbortController()
      schemaAbort = ctrl
      const liste = await fetchSchemaList(url, trust, ctrl.signal)
      if (ctrl.signal.aborted) return
      schemaListe.value = liste
      // Vorbelegter Wert, der nicht in der Liste steht: als manuelle Eingabe behandeln
      if (liste.length > 0 && form.value.schema.trim() && !liste.includes(form.value.schema)) {
        manualMode.value = true
      }
    }, SCHEMA_DEBOUNCE_MS)
  },
  { immediate: true }
)

onBeforeUnmount(schemaLadenAbbrechen)

const loading = ref(false)
const fehler = ref('')

async function handleConnect() {
  fehler.value = ''
  loading.value = true
  try {
    await auth.connect(form.value)
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({ baseUrl: form.value.baseUrl, schema: form.value.schema })
      )
    } catch { /* ignore */ }
    router.push({ name: 'dashboard' })
  } catch (e) {
    fehler.value = 'Verbindung fehlgeschlagen. Bitte URL, Schema und Zugangsdaten prüfen.'
  } finally {
    loading.value = false
  }
}
</script>

<style scoped>
.connect-wrapper {
  min-height: 100vh;
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 0.75rem;
}

.connect-theme {
  position: absolute;
  top: 1rem;
  right: 1rem;
}

.connect-card {
  background: var(--surface);
  border: 1px solid var(--app-border);
  border-radius: 12px;
  padding: 2.5rem;
  width: 100%;
  max-width: 420px;
  box-shadow: 0 4px 24px rgba(0, 0, 0, 0.08);
}

h1 {
  margin: 0 0 0.1rem;
  font-size: 1.75rem;
  color: var(--accent);
  text-align: center;
}

.version {
  margin: 0 0 0.5rem;
  font-size: 0.75rem;
  color: var(--app-ink);
  opacity: 0.5;
  text-align: center;
}

.subtitle {
  margin: 0 0 2rem;
  color: var(--app-ink);
  opacity: 0.7;
  text-align: center;
}

.field {
  display: flex;
  flex-direction: column;
  gap: 0.375rem;
  margin-bottom: 1.25rem;
}

.field label {
  font-size: 0.875rem;
  font-weight: 500;
}

.select-wrap {
  position: relative;
}

.select-wrap select {
  width: 100%;
  appearance: none;
  padding-right: 2.25rem;
  cursor: pointer;
}

.select-icon {
  position: absolute;
  right: 0.75rem;
  top: 50%;
  transform: translateY(-50%);
  font-size: 0.75rem;
  pointer-events: none;
  opacity: 0.7;
}

.field :deep(input),
.field :deep(.p-password) {
  width: 100%;
}
</style>
