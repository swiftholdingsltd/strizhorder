import { bindings, defineConfig, defineWorker } from 'cf/config'

export default defineConfig({
  worker: defineWorker({
    name: 'strizhorder',
    entrypoint: './worker/index.ts',
    compatibilityDate: '2026-12-25',
    observability: {
      enabled: true,
      traces: { enabled: true },
    },
    assets: {
      notFoundHandling: 'single-page-application',
      runWorkerFirst: ['/api/*'],
    },
    env: {
      MEDIA_BUCKET: bindings.r2({ name: 'strizhorder-media' }),
    },
  }),
})
