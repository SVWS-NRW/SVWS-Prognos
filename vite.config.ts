import { defineConfig, type Plugin } from 'vite'
import vue from '@vitejs/plugin-vue'
import { fileURLToPath, URL } from 'node:url'
import http from 'node:http'
import https from 'node:https'

function removeModuleType(): Plugin {
  return {
    name: 'remove-module-type',
    apply: 'build',
    transformIndexHtml(html) {
      return html
        .replace(/<script type="module"/g, '<script defer')
        .replace(/ crossorigin/g, '')
    },
  }
}

function dynamicProxy(): Plugin {
  return {
    name: 'dynamic-proxy',
    configureServer(server) {
      server.middlewares.use('/svws-proxy', (req, res, next) => {
        const targetBase = req.headers['x-proxy-target'] as string | undefined
        if (!targetBase) return next()

        const targetUrl = new URL(req.url ?? '/', targetBase)
        const headers: Record<string, string | string[]> = {}
        for (const [k, v] of Object.entries(req.headers)) {
          if (k === 'x-proxy-target' || k === 'host') continue
          if (v !== undefined) headers[k] = v as string | string[]
        }
        headers['host'] = targetUrl.host

        const options = {
          hostname: targetUrl.hostname,
          port: targetUrl.port || (targetUrl.protocol === 'https:' ? '443' : '80'),
          path: targetUrl.pathname + targetUrl.search,
          method: req.method,
          headers,
          rejectUnauthorized: false,
        }

        const transport = targetUrl.protocol === 'https:' ? https : http
        const proxyReq = transport.request(options, (proxyRes) => {
          res.writeHead(proxyRes.statusCode!, proxyRes.headers as Record<string, string | string[]>)
          proxyRes.pipe(res)
        })
        proxyReq.on('error', () => { res.writeHead(502); res.end('Proxy error') })
        req.pipe(proxyReq)
      })
    },
  }
}

// Dev-Proxy: Schemaliste (/config/db/schemata) serverseitig abrufen (kein CORS, optional selbstsigniert)
function schemaListProxy(): Plugin {
  return {
    name: 'schema-list-proxy',
    configureServer(server) {
      server.middlewares.use('/api/svws/schemas', (req, res, next) => {
        if (req.method !== 'POST') return next()
        const chunks: Buffer[] = []
        req.on('data', (c: Buffer) => chunks.push(c))
        req.on('end', () => {
          const fail = (status: number) => { res.writeHead(status); res.end() }
          let target: URL
          let trustSelfSigned = false
          try {
            const body = JSON.parse(Buffer.concat(chunks).toString('utf8'))
            target = new URL('/config/db/schemata', String(body.baseUrl))
            if (target.protocol !== 'https:' && target.protocol !== 'http:') return fail(400)
            trustSelfSigned = body.trustSelfSigned === true
          } catch {
            return fail(400)
          }
          const transport = target.protocol === 'https:' ? https : http
          const proxyReq = transport.request(
            {
              hostname: target.hostname,
              port: target.port || (target.protocol === 'https:' ? '443' : '80'),
              path: target.pathname,
              method: 'GET',
              headers: { Accept: 'application/json' },
              rejectUnauthorized: !trustSelfSigned,
              timeout: 10_000,
            },
            (proxyRes) => {
              res.writeHead(proxyRes.statusCode ?? 502, {
                'Content-Type': proxyRes.headers['content-type'] ?? 'application/json',
              })
              proxyRes.pipe(res)
            }
          )
          proxyReq.on('timeout', () => proxyReq.destroy())
          proxyReq.on('error', () => { if (!res.headersSent) fail(502) })
          proxyReq.end()
        })
      })
    },
  }
}

export default defineConfig({
  plugins: [vue(), removeModuleType(), dynamicProxy(), schemaListProxy()],
  base: './',
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  build: {
    outDir: 'dist',
    assetsDir: 'assets',
    rollupOptions: {
      output: {
        format: 'iife',
      },
    },
  },
  test: {
    environment: 'node',
  },
})
