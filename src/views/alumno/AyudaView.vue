<script setup>
import { ref } from 'vue'
import { useRouter } from 'vue-router'
import AppIcono from '@/components/AppIcono.vue'

const router = useRouter()
const faqAbierta = ref(null)

const preguntasFrecuentes = [
  {
    pregunta: '¿Cómo solicito un equipo prestado?',
    respuesta: 'Acude al laboratorio con el encargado. Él escaneará el código QR del equipo y registrará tu préstamo. Recibirás una notificación cuando se haya completado.'
  },
  {
    pregunta: '¿Cuánto tiempo puedo tener un equipo?',
    respuesta: 'El tiempo depende del tipo de equipo, pero por regla general es de 3 a 7 días. La fecha exacta se te dirá al momento del préstamo y también aparecerá en "Mis Préstamos".'
  },
  {
    pregunta: '¿Qué pasa si no devuelvo el equipo a tiempo?',
    respuesta: 'El sistema marcará tu préstamo como "Vencido". Recibirás notificaciones de recordatorio y podrías tener restricciones para solicitar nuevos equipos hasta que regularices tu situación.'
  },
  {
    pregunta: '¿Qué hago si daño o pierdo un equipo?',
    respuesta: 'Notifica inmediatamente al encargado del laboratorio. No intentes repararlo por tu cuenta. Se levantará un reporte y deberás seguir el proceso que indique la institución.'
  },
  {
    pregunta: '¿Puedo prestar equipos a otros compañeros?',
    respuesta: 'No. El préstamo es estrictamente personal. El alumno que aparece en el registro es el único responsable del equipo. Prestarlo a terceros puede resultar en sanciones.'
  }
]

const toggleFaq = (index) => {
  faqAbierta.value = faqAbierta.value === index ? null : index
}

const contactar = () => {
  window.location.href = 'mailto:laboratorio@uts.edu.mx?subject=Soporte%20PrestQR'
}
</script>

<template>
  <section class="pantalla pantalla-angosta ay-raiz">
    <header class="barra">
      <h1><AppIcono nombre="ayuda" /> Centro de Ayuda</h1>
    </header>

    <div class="ay-header">
      <div class="ay-icono-grande">💡</div>
      <h2>¿En qué te podemos ayudar?</h2>
      <p class="texto-suave">Encuentra respuestas a las dudas más comunes sobre el uso del laboratorio y la app.</p>
    </div>

    <!-- Acordeón de Preguntas Frecuentes -->
    <div class="ay-faq-lista">
      <div 
        v-for="(faq, index) in preguntasFrecuentes" 
        :key="index" 
        class="ay-faq-item"
        :class="{ 'ay-abierta': faqAbierta === index }"
      >
        <button class="ay-faq-pregunta" @click="toggleFaq(index)">
          <span>{{ faq.pregunta }}</span>
          <svg 
            class="ay-flecha" 
            :class="{ 'rotada': faqAbierta === index }"
            viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"
          >
            <polyline points="6 9 12 15 18 9"></polyline>
          </svg>
        </button>
        
        <Transition name="acordeon">
          <div v-if="faqAbierta === index" class="ay-faq-respuesta">
            <p>{{ faq.respuesta }}</p>
          </div>
        </Transition>
      </div>
    </div>

    <!-- Tarjeta de Contacto -->
    <div class="ay-contacto">
      <div class="ay-contacto-info">
        <h3>¿Aún tienes dudas?</h3>
        <p>Escríbenos y te responderemos lo antes posible.</p>
      </div>
      <button class="ay-btn-contacto" @click="contactar">
        <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"></path><polyline points="22,6 12,13 2,6"></polyline></svg>
        Enviar correo
      </button>
    </div>
  </section>
</template>

<style scoped>
.ay-raiz {
  --ay-azul: #1b4aa6;
  --ay-azul-claro: #e8effb;
  --ay-gris: #5b6b82;
  --ay-linea: #dbe4f1;
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.ay-header { text-align: center; padding: 20px 0; }
.ay-icono-grande { font-size: 3rem; margin-bottom: 12px; }
.ay-header h2 { margin: 0 0 8px 0; font-size: 1.4rem; color: #0f2342; font-weight: 800; }
.ay-header p { margin: 0; color: var(--ay-gris); font-size: 0.95rem; max-width: 300px; margin: 0 auto; line-height: 1.5; }

/* Acordeón */
.ay-faq-lista { display: flex; flex-direction: column; gap: 12px; }
.ay-faq-item { background: #fff; border: 1px solid var(--ay-linea); border-radius: 14px; overflow: hidden; transition: box-shadow 0.2s; }
.ay-faq-item.ay-abierta { box-shadow: 0 4px 12px rgba(0,0,0,0.05); border-color: var(--ay-azul); }
.ay-faq-pregunta { width: 100%; display: flex; justify-content: space-between; align-items: center; padding: 18px 20px; background: transparent; border: none; text-align: left; cursor: pointer; font-size: 1rem; font-weight: 600; color: #0f2342; }
.ay-flecha { color: var(--ay-gris); transition: transform 0.3s ease; flex-shrink: 0; }
.ay-flecha.rotada { transform: rotate(180deg); color: var(--ay-azul); }
.ay-faq-respuesta { padding: 0 20px 20px 20px; color: var(--ay-gris); font-size: 0.92rem; line-height: 1.6; }
.ay-faq-respuesta p { margin: 0; }

/* Animación Acordeón */
.acordeon-enter-active, .acordeon-leave-active { transition: all 0.3s ease; max-height: 200px; opacity: 1; overflow: hidden; }
.acordeon-enter-from, .acordeon-leave-to { max-height: 0; opacity: 0; padding-top: 0; padding-bottom: 0; margin-top: 0; }

/* Tarjeta Contacto */
.ay-contacto { background: var(--ay-azul-claro); border-radius: 16px; padding: 24px; display: flex; flex-direction: column; gap: 16px; align-items: center; text-align: center; border: 1px solid #c9d9f4; }
.ay-contacto-info h3 { margin: 0 0 6px 0; color: var(--ay-azul); font-size: 1.1rem; }
.ay-contacto-info p { margin: 0; color: var(--ay-gris); font-size: 0.9rem; }
.ay-btn-contacto { display: flex; align-items: center; gap: 8px; background: var(--ay-azul); color: #fff; border: none; padding: 12px 24px; border-radius: 12px; font-weight: 700; font-size: 0.95rem; cursor: pointer; transition: background 0.2s; }
.ay-btn-contacto:hover { background: #0f2d6b; }
</style>