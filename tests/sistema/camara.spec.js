import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import QRCode from 'qrcode'
import { entrarComoAdmin, expect, menu, test } from './ayudas.js'

// Chromium puede usar un video como si fuera la cámara: aquí es un QR real con el texto "LAP-001".
const VIDEO = resolve('test-results/.camara/qr.y4m')

function crearVideoQr(texto) {
  const [ancho, alto, escala] = [640, 480, 12]
  const { size, data } = QRCode.create(texto, { errorCorrectionLevel: 'M' }).modules
  const luz = Buffer.alloc(ancho * alto, 235) // fondo blanco
  const x0 = Math.floor((ancho - size * escala) / 2)
  const y0 = Math.floor((alto - size * escala) / 2)
  for (let y = 0; y < size * escala; y++) {
    for (let x = 0; x < size * escala; x++) {
      const modulo = Math.floor(y / escala) * size + Math.floor(x / escala)
      if (data[modulo]) luz[(y0 + y) * ancho + x0 + x] = 16
    }
  }
  const color = Buffer.alloc((ancho * alto) / 2, 128) // sin color (planos U y V)
  const cuadro = Buffer.concat([Buffer.from('FRAME\n'), luz, color])
  mkdirSync(dirname(VIDEO), { recursive: true })
  writeFileSync(VIDEO, Buffer.concat([
    Buffer.from(`YUV4MPEG2 W${ancho} H${alto} F10:1 Ip A1:1 C420jpeg\n`), ...Array(10).fill(cuadro),
  ]))
}

test.use({
  permissions: ['camera'],
  launchOptions: {
    args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream', `--use-file-for-fake-video-capture=${VIDEO}`],
  },
})

test.beforeAll(() => crearVideoQr('LAP-001'))

test('lee un QR con la cámara sin tocar ningún botón y después la apaga (CA-02, CA-03, CA-07)', async ({ page, context }) => {
  // El lector descarga su decodificador de un CDN; se sirve desde node_modules para no depender de internet.
  await context.route('https://fastly.jsdelivr.net/npm/zxing-wasm@*/dist/reader/zxing_reader.wasm', (ruta) =>
    ruta.fulfill({ path: 'node_modules/zxing-wasm/dist/reader/zxing_reader.wasm', contentType: 'application/wasm' }))
  // Se guardan las cámaras que abre la app para comprobar que las apaga.
  await page.addInitScript(() => {
    window.pistas = []
    const original = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices)
    navigator.mediaDevices.getUserMedia = async (opciones) => {
      const flujo = await original(opciones)
      window.pistas.push(...flujo.getTracks())
      return flujo
    }
  })
  let consultas = 0
  page.on('request', (r) => { if (r.url().includes('/equipos/qr/LAP-001')) consultas++ })

  await entrarComoAdmin(page)
  await menu(page, 'Escanear').click()

  await expect(page.getByText('Laptop #001')).toBeVisible({ timeout: 15_000 })
  await expect(page.getByRole('heading', { name: 'Registrar préstamo' })).toBeVisible()
  expect(consultas).toBe(1)
  await expect.poll(() => page.evaluate(() => window.pistas.map((p) => p.readyState))).toEqual(['ended'])
})
