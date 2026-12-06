/// <reference types="vite/client" />

interface Window {
  /** Vorbelegung durch SVWS-Tools (optionale Datei ../svws-tools-config.js) */
  SVWS_TOOLS_CONFIG?: { serverUrl?: string; schema?: string }
}
