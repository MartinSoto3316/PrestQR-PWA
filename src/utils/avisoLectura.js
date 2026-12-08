// Aviso de "código leído" para el escáner: un "ding" de confirmación y una vibración breve.
//
// - El ding son dos notas cortas que suben (La5 → Mi6), como un "listo": se genera con Web Audio,
//   no hay archivo que descargar, así que también suena sin conexión.
// - La vibración ayuda con el celular en silencio o en un laboratorio con ruido. Solo funciona
//   en navegadores que la permiten (Chrome en Android); en iPhone no hay vibración desde la web.
// - El navegador solo deja sonar audio después de que el usuario tocó la página; para llegar
//   al escáner ya tocó la pestaña "Escanear". Si aun así no se permite, simplemente no suena.

// Cada nota: frecuencia (Hz), cuándo empieza y cuánto dura (segundos desde el inicio del ding).
const NOTAS = [
  { frecuencia: 880, inicio: 0, duracion: 0.1 },
  { frecuencia: 1320, inicio: 0.1, duracion: 0.18 },
]
const VOLUMEN = 0.4
const VIBRACION_MS = 100

let contexto = null

function nota(frecuencia, inicio, duracion) {
  const oscilador = contexto.createOscillator()
  const volumen = contexto.createGain()
  oscilador.type = 'sine'
  oscilador.frequency.value = frecuencia
  // Sube en 10 ms (para que no "truene") y se apaga poco a poco, como una campanita.
  volumen.gain.setValueAtTime(0, inicio)
  volumen.gain.linearRampToValueAtTime(VOLUMEN, inicio + 0.01)
  volumen.gain.exponentialRampToValueAtTime(0.001, inicio + duracion)
  oscilador.connect(volumen)
  volumen.connect(contexto.destination)
  oscilador.start(inicio)
  oscilador.stop(inicio + duracion + 0.02)
}

function ding() {
  const Contexto = window.AudioContext ?? window.webkitAudioContext
  if (!Contexto) return
  // Se reutiliza un solo AudioContext: los navegadores limitan cuántos puede haber a la vez.
  contexto ??= new Contexto()
  if (contexto.state === 'suspended') contexto.resume().catch(() => {})

  const ahora = contexto.currentTime
  for (const n of NOTAS) nota(n.frecuencia, ahora + n.inicio, n.duracion)
}

/** Ding + vibración. Nunca lanza error: si el dispositivo no puede, el escaneo sigue igual. */
export function avisarLectura() {
  try {
    ding()
  } catch {
    // Sin audio disponible: no pasa nada.
  }
  try {
    navigator.vibrate?.(VIBRACION_MS)
  } catch {
    // Sin vibración disponible: no pasa nada.
  }
}
