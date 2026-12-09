# VERIFICATION.md: plan y resultados de verificación de PrestQR (PWA)

| Dato | Valor |
|---|---|
| Proyecto | PrestQR: préstamo y devolución de equipos escolares con código QR |
| Componente verificado | App móvil PWA (repositorio PrestQR-PWA) y su integración con la API publicada |
| Versión verificada | Rama `rodrigodev`, commit `eb4cf5f` (incluye develop hasta el PR #40) |
| Fecha de ejecución | 8 de diciembre de 2026 |
| Entorno | Windows 11, Node.js 24.20.0, Chromium de Playwright 1.65.2 |
| Documentos de referencia | `docs/PROJECT_CONTEXT.md` (reglas R1 a R8, decisión D-A6), `docs/CURRENT_TASK.md` (criterios CA-01 a CA-28), documento "Proyecto movil" (casos CP-01 a CP-14) |
| Evidencias | Carpeta `docs/evidencias/` y reportes generados (`coverage/index.html`, `playwright-report/index.html`) |

## 1. Objetivo y criterio de estado

Este informe registra qué se probó, qué se esperaba, qué se obtuvo y con qué evidencia, para cada criterio de aceptación, caso de prueba, regla de negocio, función nueva y comprobación de integración, seguridad y permisos.

Cada prueba tiene uno de tres estados:

| Estado | Significado |
|---|---|
| ✅ Aprobada | Se ejecutó y el resultado obtenido coincide con el esperado. |
| ❌ Fallida | Se ejecutó y el resultado no coincide con el esperado. Tiene una incidencia (INC-xx) asociada. |
| ⏳ Pendiente | No se ha ejecutado, o solo una parte, porque necesita un celular físico, credenciales reales o una herramienta que no se usó en esta ronda. Se indica qué falta para cerrarla. |

No se marca como aprobada ninguna prueba que no se haya ejecutado. Cuando una prueba automatizada cubre solo una parte del criterio (por ejemplo, una cámara simulada en lugar de un celular), se aclara en el resultado obtenido.

## 2. Entornos: debug y release

Una PWA no genera un APK de debug y otro de release. El equivalente es el modo de desarrollo de Vite frente al build de producción.

| | Debug | Release |
|---|---|---|
| Cómo se genera | Código fuente sin compilar (`npm run dev` / Vitest) | `npm run build`: código minificado, Service Worker con precache y `.env.production` |
| Service Worker | No se registra | Sí (`dist/sw.js`, 41 archivos en precache, 387 KiB) |
| Herramientas de desarrollo | Vue DevTools activo | Sin DevTools |
| API | Simulada en cada prueba | API simulada en Node (aplica R1 a R5 y R7) en las pruebas de sistema; API real en Render para las comprobaciones de integración y seguridad |
| Pruebas | 83 unitarias + 50 de integración (Vitest + happy-dom) | Build de producción + 12 de sistema (Playwright, Chromium a 360 px) + comprobaciones contra el sitio publicado |
| Comando | `npx vitest run --coverage` | `npm run build` y `npx playwright test` |
| Evidencia | `evidencias/debug-vitest.txt`, `evidencias/debug-verificacion-temporal.txt`, `coverage/index.html` | `evidencias/release-build.txt`, `evidencias/release-playwright.txt`, `evidencias/release-api-desplegada.txt`, `playwright-report/index.html` |

### Resultado de las ejecuciones automatizadas

| Modo | Suite | Ejecutadas | Aprobadas | Fallidas | Duración |
|---|---|---|---|---|---|
| Debug | Unitarias (10 archivos) | 83 | 83 | 0 | 3.9 s las dos suites |
| Debug | Integración (4 archivos) | 50 | 50 | 0 | |
| Debug | Prueba temporal de seguridad (SEG-21, SEG-22) | 3 | 3 | 0 | |
| Release | Build de producción | 1 | 1 | 0 | 2.2 s |
| Release | Sistema (3 archivos) | 12 | 12 | 0 | 19.9 s |
| **Total** | | **149** | **149** | **0** | |

Cobertura de código en debug (`src/`, sin `main.js` ni `sw.js`): **83.0 % de sentencias**, 74.6 % de ramas, 80.2 % de funciones y 83.9 % de líneas. Los archivos con menos cobertura están en INC-03 e INC-07.

## 3. Resumen de la verificación

| Grupo | Total | ✅ Aprobadas | ❌ Fallidas | ⏳ Pendientes |
|---|---|---|---|---|
| Criterios de aceptación (CA-01 a CA-28) | 28 | 20 | 0 | 8 |
| Casos de prueba del proyecto (CP-01 a CP-14) | 14 | 11 | 0 | 3 |
| Reglas de negocio (R1 a R8) | 8 | 8 | 0 | 0 |
| Funciones agregadas después del plan (FN) | 15 | 13 | 0 | 2 |
| Integración (INT) | 11 | 9 | 0 | 2 |
| Seguridad (SEG) | 22 | 18 | 2 | 2 |
| Permisos del dispositivo (PER) | 12 | 10 | 0 | 2 |
| **Total** | **110** | **89** | **2** | **19** |

Las dos fallidas son de seguridad y de severidad baja (INC-04 e INC-05). Casi todas las pendientes necesitan un celular físico (Android o iPhone), una auditoría Lighthouse o una cuenta de demostración de la API real.

## 4. Criterios de aceptación (CA-01 a CA-28)

En las columnas Debug y Release, ✅ indica que el criterio se verificó en ese modo y ➖ que no aplica o no se ejecutó.

### A. Escaneo con la cámara

| ID | Criterio | Resultado esperado | Resultado obtenido | Debug | Release | Evidencia | Estado |
|---|---|---|---|---|---|---|---|
| CA-01 | Al entrar a Escanear se pide permiso de cámara y se ve la cámara trasera | Aviso de permiso y vista de la cámara trasera | Con la cámara simulada de Chromium (permiso concedido) la vista abre y lee. El código pide `facingMode: "environment"`. Falta ver el aviso de permiso y la cámara trasera en un celular | ➖ | ✅ parcial | `camara.spec.js` | ⏳ Pendiente |
| CA-02 | Lee un QR sin presionar botones en menos de 3 s | El equipo aparece solo | El QR real de LAP-001 se lee sin tocar nada y se consulta una sola vez; la prueba completa tarda 2.8 s | ➖ | ✅ | `camara.spec.js` | ✅ Aprobada |
| CA-03 | Un mismo QR no se procesa dos veces | El escáner se pausa al primer código | Se pausa y emite el código una sola vez | ✅ | ✅ | `EscanerQr.test.js`, `camara.spec.js` | ✅ Aprobada |
| CA-04 | Cámara negada o inexistente: mensaje y captura manual | Mensaje en español y campo manual activo | Con `NotAllowedError`, `NotFoundError` y otros errores aparece el mensaje y la captura manual funciona | ✅ | ➖ | `EscanerQr.test.js` | ✅ Aprobada |
| CA-05 | `lap-001 ` encuentra LAP-001; teclado con "Buscar" | Código normalizado | Se quitan espacios y se pasa a mayúsculas; el campo tiene `enterkeyhint="search"` y `autocapitalize="characters"` | ✅ | ✅ | `EscanerQr.test.js`, `flujos.spec.js` | ✅ Aprobada |
| CA-06 | Código inexistente: mensaje y "Escanear otro" | "No hay ningún equipo con el código…" | Se muestra el mensaje del 404 y el botón "Escanear otro" | ✅ | ➖ | `escanear.test.js` | ✅ Aprobada |
| CA-07 | Al salir de Escanear se apaga la cámara | El indicador de cámara se apaga | Las pistas de video quedan detenidas al salir. El indicador físico del celular falta verlo en un dispositivo | ➖ | ✅ | `camara.spec.js` | ✅ Aprobada |

### B. Registrar préstamo

| ID | Criterio | Resultado esperado | Resultado obtenido | Debug | Release | Evidencia | Estado |
|---|---|---|---|---|---|---|---|
| CA-08 | Equipo disponible: solo formulario de préstamo | No aparece "Confirmar devolución" | Con `accionPermitida = "prestar"` solo se muestra el formulario | ✅ | ✅ | `escanear.test.js`, `flujos.spec.js` | ✅ Aprobada |
| CA-09 | Búsqueda de alumno con 2 o más letras y selección con un toque | Aparecen las coincidencias | Busca desde 2 caracteres con espera de 300 ms, no en cada tecla; las cuentas desactivadas salen deshabilitadas | ✅ | ✅ | `escanear.test.js` | ✅ Aprobada |
| CA-10 | Selector de fecha nativo sin días pasados (Hermosillo) | `min` igual a hoy en Hermosillo | `<input type="date" :min="hoy">` con `hoyHermosillo()`; pasan las pruebas de cambio de día a medianoche | ✅ | ➖ | `fechas.test.js`, `escanear.test.js` | ✅ Aprobada |
| CA-11 | "Registrar préstamo" desactivado hasta elegir alumno y fecha | Botón deshabilitado | Deshabilitado sin alumno o fecha; se habilita al completarlos | ✅ | ➖ | `escanear.test.js` | ✅ Aprobada |
| CA-12 | Aviso de éxito; al escanear de nuevo aparece prestado | Equipo prestado a ese alumno | Aparece "Préstamo registrado" y el equipo queda prestado; la alumna lo ve en su sesión | ✅ | ✅ | `escanear.test.js`, `flujos.spec.js` | ✅ Aprobada |
| CA-13 | Si otro celular lo prestó antes, mensaje 409 | No se crea un segundo préstamo | Se muestra el mensaje del 409 y se conserva el formulario. La prueba con dos celulares contra la API real queda como apoyo | ✅ | ➖ | `escanear.test.js` | ✅ Aprobada |

### C. Confirmar devolución

| ID | Criterio | Resultado esperado | Resultado obtenido | Debug | Release | Evidencia | Estado |
|---|---|---|---|---|---|---|---|
| CA-14 | Equipo prestado: alumno, fechas y "Vencido" si aplica | Sin formulario de préstamo | Se muestran alumno, fecha de préstamo, fecha límite y la etiqueta "Vencido" | ✅ | ✅ | `escanear.test.js`, `FilaPrestamo.test.js`, `flujos.spec.js` | ✅ Aprobada |
| CA-15 | Aviso de éxito; al escanear de nuevo aparece disponible | Equipo disponible | La devolución se registra una sola vez; el equipo vuelve a disponible y pasa al historial de la alumna | ✅ | ✅ | `escanear.test.js`, `flujos.spec.js` | ✅ Aprobada |
| CA-16 | La misma devolución desde dos celulares: el segundo recibe 409 | Mensaje del 409 | La segunda pantalla recibe "El préstamo ya fue devuelto." | ✅ | ✅ | `escanear.test.js`, `flujos.spec.js` | ✅ Aprobada |

### D. Experiencia móvil

| ID | Criterio | Resultado esperado | Resultado obtenido | Debug | Release | Evidencia | Estado |
|---|---|---|---|---|---|---|---|
| CA-17 | Flujo completo con una mano en 4 toques o menos | 4 toques o menos | No ejecutada: requiere prueba manual en celular | ➖ | ➖ | | ⏳ Pendiente |
| CA-18 | Botones y lista de alumnos de al menos 44 × 44 px | 44 px o más | `app.css` define `min-height: 44px` en botones y elementos de lista. Falta medirlo en DevTools | ➖ | ➖ | `src/assets/app.css` | ⏳ Pendiente |
| CA-19 | 360 px sin desplazamiento horizontal | Sin scroll horizontal | Ocho pantallas del administrador recorridas a 360 px sin desplazamiento horizontal | ➖ | ✅ | `flujos.spec.js` | ✅ Aprobada |
| CA-20 | El teclado no tapa el campo activo | Campo visible | El código centra el campo al enfocarlo (`scrollIntoView`). Falta verlo con el teclado real | ➖ | ➖ | `FormularioPrestamo.vue` | ⏳ Pendiente |
| CA-21 | "Cargando…" y botones que no se pulsan dos veces | Un solo envío | Con doble toque se envía una sola petición | ✅ | ➖ | `escanear.test.js` | ✅ Aprobada |

### E. Conectividad

CA-22 cambió en esta versión: antes pedía desactivar "Confirmar devolución" sin red; ahora pide guardar la devolución y enviarla al volver la red (ver la sección 12).

| ID | Criterio | Resultado esperado | Resultado obtenido | Debug | Release | Evidencia | Estado |
|---|---|---|---|---|---|---|---|
| CA-22 | En modo avión: aviso "Sin conexión", "Registrar préstamo" desactivado y "Confirmar devolución" guarda la devolución con su hora para enviarla al volver la red | Préstamo bloqueado; devolución guardada y enviada después con la hora de la confirmación | Sin red aparece "Sin conexión a internet" y prestar muestra "Para prestar se necesita conexión". La devolución se guarda ("1 devolución guardada sin enviar"), se envía al volver la red ("Devolución sincronizada") y el servidor la registra con la hora de la confirmación, no con la de la sincronización | ✅ | ✅ | `escanear.test.js`, `pwa.spec.js` | ✅ Aprobada |
| CA-23 | Con "Slow 4G" el flujo funciona y hay indicador de carga | Flujo completo con carga visible | No ejecutada en DevTools | ➖ | ➖ | | ⏳ Pendiente |

### F. Instalación y compatibilidad

| ID | Criterio | Resultado esperado | Resultado obtenido | Debug | Release | Evidencia | Estado |
|---|---|---|---|---|---|---|---|
| CA-24 | Android: se instala, abre en standalone y muestra su ícono | App instalada | El manifest (standalone, íconos de 192 y 512 px y maskable) es válido y los íconos existen. Falta instalarla en un Android | ➖ | ✅ parcial | `pwa.spec.js`, `release-build.txt` | ⏳ Pendiente |
| CA-25 | iPhone: "Compartir → Agregar a inicio", ícono y cámara | App instalada con cámara | `apple-touch-icon.png` está en el build. Falta la prueba en iPhone | ➖ | ➖ | | ⏳ Pendiente |
| CA-26 | Lighthouse móvil: instalable y 90 o más en Accesibilidad y Buenas prácticas | Puntajes de 90 o más | No ejecutada | ➖ | ➖ | | ⏳ Pendiente |
| CA-27 | La app publicada responde por HTTPS y `npm run build` termina sin errores | HTTPS y build correcto | Build sin errores (una advertencia de Vite, INC-06). El sitio responde 200 por HTTPS, HTTP redirige con 301 y envía HSTS | ➖ | ✅ | `release-build.txt`, `release-api-desplegada.txt` | ✅ Aprobada |

### G. Seguridad

| ID | Criterio | Resultado esperado | Resultado obtenido | Debug | Release | Evidencia | Estado |
|---|---|---|---|---|---|---|---|
| CA-28 | Con sesión de alumno no aparece Escanear y `/#/escanear` redirige a "Mis préstamos" | Redirección | La barra no muestra Escanear; `/escanear`, `/dashboard`, `/alumnos/1` y `/login` llevan a "Mis préstamos" | ✅ | ✅ | `sesion.test.js`, `flujos.spec.js` | ✅ Aprobada |

## 5. Casos de prueba del proyecto (CP-01 a CP-14)

| ID | Módulo | Caso | Resultado esperado | Resultado obtenido | Modo | Evidencia | Estado |
|---|---|---|---|---|---|---|---|
| CP-01 | Autenticación | Iniciar sesión con credenciales correctas | Acceso al panel según el rol | El administrador entra al Dashboard y el alumno a "Mis préstamos"; el menú muestra el usuario conectado | Debug y release | `sesion.test.js`, `flujos.spec.js` | ✅ Aprobada |
| CP-02 | Autenticación | Credenciales incorrectas | Mensaje de error y acceso denegado | La app muestra el mensaje y se queda en el login. La API real responde 401 "Email o contraseña incorrectos." | Debug, release y API real | `sesion.test.js`, `flujos.spec.js`, `release-api-desplegada.txt` | ✅ Aprobada |
| CP-03 | Roles | Alumno intenta entrar a vistas de administrador | Acceso bloqueado | Las guardas de ruta lo regresan a sus préstamos (CA-28). El 403 de la API real con token de alumno queda en SEG-08 | Debug y release | `sesion.test.js`, `flujos.spec.js` | ✅ Aprobada |
| CP-04 | Equipos | Registrar un equipo nuevo | Guardado con estado "Disponible" | El alta valida el código, lleva al detalle y el equipo aparece en la lista como disponible | Debug y release | `administrador.test.js`, `flujos.spec.js` | ✅ Aprobada |
| CP-05 | Códigos QR | Generar el QR de un equipo | Código único asociado al equipo | Se genera el QR con el código del equipo y se puede descargar | Release | `flujos.spec.js` | ✅ Aprobada |
| CP-06 | Escaneo QR | Escanear el QR con la cámara | Se muestra el equipo correcto | Se lee el QR de LAP-001 y se muestra ese equipo | Release | `camara.spec.js` | ✅ Aprobada |
| CP-07 | Préstamos | Prestar un equipo disponible | Estado "Prestado" con alumno y fecha límite | El equipo queda prestado a la alumna con su fecha límite | Debug y release | `escanear.test.js`, `flujos.spec.js` | ✅ Aprobada |
| CP-08 | Préstamos | Prestar un equipo ya prestado | El sistema lo impide y muestra aviso | La app no ofrece "Prestar" (solo devolución) y muestra el 409 si otro celular se adelanta | Debug | `escanear.test.js` | ✅ Aprobada |
| CP-09 | Devoluciones | Confirmar la devolución | Estado "Disponible" y préstamo cerrado | Devolución registrada con y sin conexión; el préstamo pasa al historial | Debug y release | `escanear.test.js`, `flujos.spec.js`, `pwa.spec.js` | ✅ Aprobada |
| CP-10 | Vencidos | Un préstamo supera la fecha límite | Se marca como vencido y se genera notificación | La app etiqueta el préstamo como vencido. La notificación la genera la API con cron-job.org y no se verificó | Debug | `FilaPrestamo.test.js`, `alumno.test.js` | ⏳ Pendiente |
| CP-11 | Historial | Consultar préstamos anteriores | Listado correcto | Filtros de activos, vencidos e historial del administrador; el historial de la alumna dice si devolvió a tiempo o con retraso | Debug y release | `administrador.test.js`, `alumno.test.js`, `flujos.spec.js` | ✅ Aprobada |
| CP-12 | Notificaciones | Registrar un préstamo | El alumno recibe la notificación | La suscripción y la lista de avisos pasan. La llegada de un push real no se probó | Debug | `usePush.test.js`, `alumno.test.js` | ⏳ Pendiente |
| CP-13 | PWA | Instalar la app en el celular | Se instala y abre como aplicación | Ver CA-24 y CA-25 | | | ⏳ Pendiente |
| CP-14 | PWA | Abrir la app sin conexión | Se cargan los recursos guardados en caché | Abre sin red desde el precache y muestra los datos ya consultados | Release | `pwa.spec.js` | ✅ Aprobada |

## 6. Reglas de negocio (R1 a R8)

La app muestra las reglas, pero quien las garantiza es la API. Aquí se verifica la parte de la app.

| Regla | Qué se comprobó en la app | Evidencia | Estado |
|---|---|---|---|
| R1. Un solo préstamo activo por equipo | El 409 se muestra y no se duplica el registro. Prestar sin conexión sigue bloqueado, así que la cola offline no puede romper R1 | `escanear.test.js`, `pwa.spec.js` | ✅ Aprobada |
| R2. Un equipo prestado no se vuelve a prestar | Con `accionPermitida = "devolver"` no aparece el formulario de préstamo | `escanear.test.js` | ✅ Aprobada |
| R3. Prestado → Disponible solo con devolución | Solo se ofrece "Confirmar devolución", también sin red desde la copia guardada | `escanear.test.js`, `flujos.spec.js` | ✅ Aprobada |
| R4. No hay devolución sin préstamo activo | La segunda devolución recibe 409; al sincronizar, un 409 cuenta como ya enviada y no se repite | `flujos.spec.js`, `escanear.test.js` | ✅ Aprobada |
| R5. Fecha límite mayor o igual a la del préstamo | El selector no permite días anteriores a hoy en Hermosillo | `escanear.test.js`, `fechas.test.js` | ✅ Aprobada |
| R6. La fecha del préstamo la pone el sistema | El formulario no la pide; la petición solo envía `equipoId`, `alumnoId`, `fechaLimite` y `observaciones` | `escanear.test.js` | ✅ Aprobada |
| R7. Solo el administrador presta y devuelve | El alumno no ve ni abre Escanear, y la cola de devoluciones no se envía con su sesión | `sesion.test.js`, `flujos.spec.js`, `debug-verificacion-temporal.txt` | ✅ Aprobada |
| R8. Acciones según el estado del equipo | La pantalla muestra solo la acción de `accionPermitida` | `escanear.test.js` | ✅ Aprobada |

## 7. Funciones agregadas después del plan

Estas funciones llegaron con los PR #28 a #40 y no tenían criterios en `CURRENT_TASK.md`. Se verifican con los mismos tres estados.

| ID | Función | Resultado esperado | Resultado obtenido | Modo | Evidencia | Estado |
|---|---|---|---|---|---|---|
| FN-01 | Devolución sin conexión | Se guarda con la hora real y se envía al volver la red | Guardada y sincronizada; el servidor la registra con la hora de la confirmación | Debug y release | `escanear.test.js`, `pwa.spec.js` | ✅ Aprobada |
| FN-02 | Buscar un préstamo sin red | Se encuentra en la copia de préstamos activos guardada al abrir Escanear | Muestra "Datos guardados en el celular" y permite confirmar | Debug y release | `escanear.test.js`, `pwa.spec.js` | ✅ Aprobada |
| FN-03 | Equipo disponible sin red | Explica que prestar necesita conexión | "Para prestar se necesita conexión" | Debug y release | `escanear.test.js`, `pwa.spec.js` | ✅ Aprobada |
| FN-04 | Mala señal (la petición no llega aunque haya red) | La devolución se guarda para después | Se guarda en la cola | Debug | `escanear.test.js` | ✅ Aprobada |
| FN-05 | Sincronizar una devolución que ya se había registrado | Un 409 cuenta como enviada | Se quita de la cola sin error | Debug | `escanear.test.js` | ✅ Aprobada |
| FN-06 | El servidor rechaza una devolución guardada (400 o 404) | Queda a la vista del administrador | Aparece como rechazada hasta que el administrador la descarta | Debug | `escanear.test.js` | ✅ Aprobada |
| FN-07 | El servidor no responde al sincronizar | Se conserva para reintentar | La cola sigue intacta | Debug | `escanear.test.js` | ✅ Aprobada |
| FN-08 | La API real acepta `fechaDevolucion` y la acota entre la fecha del préstamo y la hora actual | Devolución guardada con esa hora en Neon | No ejecutado contra la API real; solo se comprobó que el endpoint exige token (401) | API real | `release-api-desplegada.txt` | ⏳ Pendiente |
| FN-09 | Catálogo de equipos para el alumno | Cuenta y filtra disponibles y prestados; abre la ficha | Correcto | Debug | `alumno.test.js` | ✅ Aprobada |
| FN-10 | Historial del alumno con entrega a tiempo o con retraso | Indica si se devolvió a tiempo y muestra las fechas | Correcto | Debug | `alumno.test.js` | ✅ Aprobada |
| FN-11 | Sonido y vibración al leer un QR | "Ding" de dos notas y vibración de 100 ms; no falla sin audio ni vibración (iPhone) ni si el navegador bloquea el audio | Correcto | Debug | `avisoLectura.test.js` | ✅ Aprobada |
| FN-12 | Sonido y vibración en un celular real | Se oye y vibra al leer | No ejecutado | | | ⏳ Pendiente |
| FN-13 | Usuario conectado al pie del menú | Muestra el usuario y lleva a su perfil | Correcto | Debug | `sesion.test.js` | ✅ Aprobada |
| FN-14 | Mensajes de error sin términos técnicos | Mensajes claros para sin red, 401, 403, 404 y 500 | Usa el mensaje de la API si existe; si no, uno genérico y entendible | Debug | `api.test.js` | ✅ Aprobada |
| FN-15 | Menú de la foto del alumno | Se abre al tocar la foto y se cierra con Esc, al tocar fuera o al elegir | Correcto | Debug | `administrador.test.js` | ✅ Aprobada |

## 8. Comprobaciones de integración

| ID | Integración | Resultado esperado | Resultado obtenido | Modo | Estado |
|---|---|---|---|---|---|
| INT-01 | Vistas + router + Pinia + `api.js` | Pantallas, sesión y navegación funcionan juntas | 50 pruebas de integración aprobadas; si la app pide algo que la prueba no definió, la prueba falla | Debug | ✅ Aprobada |
| INT-02 | App compilada + API simulada por HTTP | Flujos completos en un navegador real | 12 pruebas de sistema aprobadas | Release | ✅ Aprobada |
| INT-03 | Build con manifest, Service Worker e íconos | Están `index.html`, `manifest.webmanifest`, `sw.js` y los 4 íconos | Todos están en `dist/` (es la misma revisión del pipeline de CircleCI) | Release | ✅ Aprobada |
| INT-04 | App publicada ↔ API publicada (CORS) | La API acepta el origen de la PWA | El preflight devuelve `access-control-allow-origin: https://prestqr-pwa.onrender.com` | Release, API real | ✅ Aprobada |
| INT-05 | Errores de la API en ProblemDetails y en español | `api.js` muestra el mensaje | La API real responde 401 y 400 con ProblemDetails en español; `api.js` toma `detail` o el primer error de validación | Debug, API real | ✅ Aprobada |
| INT-06 | Flujo completo contra la API real (login, escanear, prestar, devolver) | Datos guardados en Neon | No ejecutado: las credenciales de demostración no están en el repositorio y no se quiso modificar datos reales | | ⏳ Pendiente |
| INT-07 | Service Worker: precache y NetworkFirst para GET | Abre sin red y muestra lo consultado | Verificado sobre el build de producción | Release | ✅ Aprobada |
| INT-08 | cron-job.org → `POST /api/recordatorios` | Avisos de "vence mañana" y "vencido" una vez al día | Solo se comprobó que el endpoint rechaza llamadas sin clave (401) | API real | ⏳ Pendiente |
| INT-09 | Decodificador QR desde jsDelivr | `zxing_reader.wasm` se descarga | El CDN responde 200 (952 KB). En las pruebas de sistema se sirve desde `node_modules` (ver INC-02) | Release | ✅ Aprobada |
| INT-10 | Pasos del pipeline de integración continua | `npm ci`, `npm run build` y revisión de archivos sin errores | Los mismos pasos se ejecutaron localmente sin errores | Release | ✅ Aprobada |
| INT-11 | Versión publicada | El sitio publicado corresponde a la versión con devoluciones sin conexión | El JavaScript publicado incluye la cola `devolucionesPendientes` | Release | ✅ Aprobada |

## 9. Comprobaciones de seguridad

| ID | Comprobación | Resultado esperado | Resultado obtenido | Evidencia | Estado |
|---|---|---|---|---|---|
| SEG-01 | HTTPS obligatorio en la app publicada | HTTP redirige a HTTPS y hay HSTS | 301 a HTTPS y `strict-transport-security` con `preload` | `release-api-desplegada.txt` | ✅ Aprobada |
| SEG-02 | API sin token | 401 | `/api/equipos`, `/api/prestamos`, `/api/mis-prestamos` y `/api/catalogo` responden 401 | `release-api-desplegada.txt` | ✅ Aprobada |
| SEG-03 | API con token falsificado | 401 | 401 | `release-api-desplegada.txt` | ✅ Aprobada |
| SEG-04 | Mensaje de login neutro | No revela si el correo existe | "Email o contraseña incorrectos." | `release-api-desplegada.txt` | ✅ Aprobada |
| SEG-05 | Un 401 durante la sesión la cierra | Vuelve al login sin datos | Se borra la sesión y regresa al login; si el login falla, solo se informa | `api.test.js`, `sesion.test.js` | ✅ Aprobada |
| SEG-06 | Token vencido guardado | No cuenta como sesión | Al reabrir la app con un token vencido se pide login | `auth.test.js` | ✅ Aprobada |
| SEG-07 | Guardas de ruta por rol | Cada rol solo ve sus pantallas | El alumno y el administrador no entran a las pantallas del otro; sin sesión todo lleva al login | `sesion.test.js`, `flujos.spec.js` | ✅ Aprobada |
| SEG-08 | Alumno con token válido llama a un endpoint de administrador | 403 | No ejecutado contra la API real: falta un token de alumno de demostración | | ⏳ Pendiente |
| SEG-09 | El alumno solo ve sus propios préstamos y avisos | Identificado por el token, no por la URL | No ejecutado contra la API real (mismo motivo) | | ⏳ Pendiente |
| SEG-10 | CORS restringido | Un origen ajeno no recibe permiso | Origen ajeno: 204 sin `access-control-allow-origin`; el navegador bloquea la petición | `release-api-desplegada.txt` | ✅ Aprobada |
| SEG-11 | Swagger no expuesto en producción | 404 | 404 | `release-api-desplegada.txt` | ✅ Aprobada |
| SEG-12 | Endpoint del cron protegido | 401 sin `X-Clave-Cron` | 401 | `release-api-desplegada.txt` | ✅ Aprobada |
| SEG-13 | Al cerrar sesión se borran la caché y los datos | El siguiente usuario no ve nada | Se borran el token, las notificaciones, las fotos y la caché `api` del Service Worker | `auth.test.js`, `pwa.spec.js` | ✅ Aprobada |
| SEG-14 | Secretos fuera del repositorio | Sin claves en el código | `.env.production` solo tiene la URL pública de la API; `*.local` está en `.gitignore` | Revisión del repositorio | ✅ Aprobada |
| SEG-15 | Sin HTML inyectado (XSS) | No se usa `v-html` | Ninguna coincidencia de `v-html` en `src/`; Vue escapa el texto | Búsqueda en `src/` | ✅ Aprobada |
| SEG-16 | Dependencias sin vulnerabilidades conocidas | `npm audit` sin hallazgos | 1 vulnerabilidad moderada en `terser`, herramienta de compilación | `release-api-desplegada.txt` | ❌ Fallida (INC-04) |
| SEG-17 | Cabeceras de seguridad en la PWA publicada | CSP y protección contra iframes | Solo envía HSTS y `nosniff`; faltan `Content-Security-Policy` y `X-Frame-Options` | `release-api-desplegada.txt` | ❌ Fallida (INC-05) |
| SEG-18 | Contraseña de 8 caracteres o más y correo válido en el alta | El formulario lo exige | El alta de alumno no se envía con contraseña corta o correo inválido | `administrador.test.js` | ✅ Aprobada |
| SEG-19 | Endpoint de devolución sin token, con `fechaDevolucion` | 401 | 401 | `release-api-desplegada.txt` | ✅ Aprobada |
| SEG-20 | Catálogo del alumno sin token | 401 | 401 | `release-api-desplegada.txt` | ✅ Aprobada |
| SEG-21 | Al cerrar sesión se borra la copia de préstamos activos y se conserva la cola de devoluciones (D-A6) | Copia borrada, cola intacta | Correcto. Ninguna prueba del repositorio lo cubría; se verificó con una prueba temporal (INC-08) | `debug-verificacion-temporal.txt` | ✅ Aprobada |
| SEG-22 | Solo un administrador con sesión envía la cola de devoluciones | Con sesión de alumno no se llama a la API | Con alumno no se envía nada; con administrador se envía con la hora guardada. Verificado con la prueba temporal | `debug-verificacion-temporal.txt` | ✅ Aprobada |

## 10. Comprobaciones de permisos del dispositivo

| ID | Permiso o capacidad | Resultado esperado | Resultado obtenido | Modo | Estado |
|---|---|---|---|---|---|
| PER-01 | Cámara concedida | Lee el QR | Lectura correcta con la cámara simulada | Release | ✅ Aprobada |
| PER-02 | Cámara negada (`NotAllowedError`) | Mensaje en español y captura manual | Correcto | Debug | ✅ Aprobada |
| PER-03 | Sin cámara (`NotFoundError`) u otro error | Mensaje en español y captura manual | Correcto | Debug | ✅ Aprobada |
| PER-04 | Cámara apagada al salir de Escanear | Pistas de video detenidas | Correcto | Release | ✅ Aprobada |
| PER-05 | Contexto seguro para cámara, Service Worker y push | La app solo se sirve por HTTPS | HTTP redirige a HTTPS (SEG-01) | Release | ✅ Aprobada |
| PER-06 | Notificaciones negadas | Estado "bloqueado" con explicación; la app sigue funcionando | Correcto | Debug | ✅ Aprobada |
| PER-07 | Notificaciones concedidas | Suscripción con la clave VAPID registrada en la API | Correcto (navegador simulado); reemplaza suscripciones hechas con otra clave | Debug | ✅ Aprobada |
| PER-08 | Al cerrar sesión se cancela el push | Baja en la API y en el navegador sin bloquear la salida | Correcto; no espera más de 3 s si la API está dormida | Debug | ✅ Aprobada |
| PER-09 | Push real en Android y en iPhone instalado (iOS 16.4 o posterior) | Llega la notificación | No ejecutado | | ⏳ Pendiente |
| PER-10 | Fotos de equipos y perfil con cámara (`capture="environment"`) o galería | Abre la cámara o la galería y guarda la foto | No ejecutado en celular; el menú de la foto sí se probó (FN-15), pero el procesamiento de la imagen casi no tiene pruebas (INC-03) | | ⏳ Pendiente |
| PER-11 | Almacenamiento local de la sesión | La sesión sobrevive a recargar y se borra al salir | Correcto | Release | ✅ Aprobada |
| PER-12 | Vibración y audio opcionales | Si el dispositivo no tiene vibración o bloquea el audio, la lectura sigue funcionando | Correcto | Debug | ✅ Aprobada |

## 11. Matriz de dispositivos

| Prueba | Android · Chrome | iPhone · Safari | Escritorio · Chrome |
|---|---|---|---|
| Instalada (standalone) | ⏳ Pendiente | ⏳ Pendiente | No aplica |
| En el navegador | ⏳ Pendiente | ⏳ Pendiente | ✅ Chromium a 360 px (Playwright) |
| Sin conexión (modo avión) y devolución guardada | ⏳ Pendiente | ⏳ Pendiente | ✅ Playwright en modo sin conexión |
| Red lenta ("Slow 4G") | No aplica | No aplica | ⏳ Pendiente (DevTools) |

## 12. Incidencias

| ID | Descripción | Severidad | Dónde | Detectada | Estado |
|---|---|---|---|---|---|
| INC-01 | "Mis préstamos" calcula los días que faltan con la fecha del celular (`aFecha(new Date())`), no con la de Hermosillo. En otra zona horaria un préstamo que vence mañana puede aparecer como "Vence hoy" | Media | `src/views/alumno/MisPrestamosView.vue`, línea 62 | 2026-12-02; sigue presente en `eb4cf5f` | Abierta |
| INC-02 | El escáner descarga su decodificador (`zxing_reader.wasm`) de jsDelivr. Si la red de la escuela lo bloquea, la cámara abre pero no lee el QR | Media | `vue-qrcode-reader` | 2026-12-02 | Abierta, mitigada con la captura manual |
| INC-03 | La función de fotos y el cambio de contraseña tienen poca cobertura: `imagenes.js` 12 %, `useFoto.js` 29 %, `CambiarPassword.vue` 43 %, `EditorFoto.vue` 55 % y `ControlNotificaciones.vue` 56 % | Media | Esos archivos | 2026-12-08 | Abierta |
| INC-04 | `npm audit` reporta una vulnerabilidad moderada en `terser` 5.0.0 a 5.51.2 (GHSA-6jpm-p5cq-9q44). Afecta a la compilación, no al código que llega al celular | Baja | Dependencias | 2026-12-08 | Abierta |
| INC-05 | La PWA publicada no envía `Content-Security-Policy` ni `X-Frame-Options`, así que otro sitio podría mostrarla dentro de un iframe | Baja | Configuración del Static Site en Render | 2026-12-08 | Abierta |
| INC-06 | El build muestra la advertencia "inlineDynamicImports option is deprecated" al compilar el Service Worker. No afecta el resultado | Muy baja | `vite-plugin-pwa` | 2026-12-08 | Abierta (depende de la librería) |
| INC-07 | `AyudaView.vue` y `PendienteView.vue` no tienen pruebas (0 % de cobertura) | Baja | `src/views/` | 2026-12-02 | Abierta |
| INC-08 | Ninguna prueba del repositorio comprueba que al cerrar sesión se borre la copia de préstamos activos ni que solo un administrador envíe la cola (SEG-21, SEG-22). Se verificaron con una prueba temporal | Baja | `tests/unitarias/auth.test.js` | 2026-12-08 | Abierta |
| INC-09 | La cola de devoluciones guarda en `localStorage` el nombre del alumno y del equipo, y no se borra al cerrar sesión (así lo decide D-A6). Si después entra un alumno en ese celular, podría verla con las herramientas del navegador | Baja | `src/composables/useDevolucionesPendientes.js` | 2026-12-08 | Abierta, para decidir en equipo |
| INC-10 | La hora de una devolución sin conexión sale del reloj del celular. Si el reloj está atrasado, una entrega tardía puede quedar como "a tiempo". La API solo la acota entre la fecha del préstamo y la hora actual | Baja | `useDevolucionesPendientes.js` y la API | 2026-12-08 | Abierta, para decidir en equipo |

## 13. Seguimiento de correcciones

### Correcciones y cambios ya hechos (historial de Git)

| Problema o cambio | Corrección | Commit | Verificación | Estado |
|---|---|---|---|---|
| La app dejó de usar la URL correcta de la API; fallaban el escáner, las notificaciones, el dashboard y "Mis préstamos" | Se restauró la URL de la API y se corrigieron esas pantallas | `a582563` fix(pwa) | Pruebas de integración y de sistema de esas pantallas aprobadas | Cerrada |
| El interruptor de notificaciones no se veía cuando el push no estaba disponible y el aviso usaba un ícono sin color | Interruptor visible pero deshabilitado; ícono a color | `e1121c3` fix(pwa) | `usePush.test.js` (estados no-soportado, bloqueado y sin-servidor) | Cerrada |
| Render no instalaba las dependencias porque encontraba `yarn.lock` | Se quitó `yarn.lock` para usar npm | `dc1d473` fix(build) | `npm ci` y `npm run build` sin errores (INT-10) | Cerrada |
| Pantallas demasiado anchas en tablet y computadora | Diseño de una columna y ajuste de pruebas | `f7b4d5b` style(pwa) | CA-19 aprobado | Cerrada |
| Los errores sin mensaje mostraban textos técnicos como "Error 404" o "La API respondió 500" | Mensajes claros por tipo de error y sin red | `ee2015b`, `f7329fc` | FN-14 (`api.test.js`) | Cerrada |
| Cambio de requisito: sin red no se podía devolver aunque el administrador tuviera el equipo en la mano | Devoluciones sin conexión con sincronización; se actualizaron D-A6 y CA-22 en `docs/` | `23a8019` | CA-22, FN-01 a FN-07, SEG-21, SEG-22 | Cerrada (falta FN-08 contra la API real) |

Además, para comprobar que las pruebas detectan fallas, se introdujeron errores a propósito (quitar la protección por rol, no borrar la caché, permitir acciones sin conexión). Las pruebas fallaron como debían y el código se restauró.

### Plan para las incidencias abiertas

| Incidencia | Acción propuesta | Responsable | Cómo se verifica | Estado |
|---|---|---|---|---|
| INC-01 | Calcular "hoy" con `hoyHermosillo()` y los días con `diasEntre()` de `src/utils/fechas.js` | Rodrigo Gutierrez Morquecho (consultas) | Prueba con el reloj en otra zona horaria en `alumno.test.js` | Pendiente |
| INC-02 | Copiar `zxing_reader.wasm` a `public/` y configurarlo con `setZXingModuleOverrides` para que salga de la propia app y del precache | Norberto Carillo Leyva (PWA) | `camara.spec.js` sin redirigir el CDN | Pendiente |
| INC-03 | Agregar pruebas de `imagenes.js`, `useFoto.js`, `EditorFoto.vue`, `CambiarPassword.vue` y `ControlNotificaciones.vue` | Martin Ricardo Soto Gastelo (fotos y perfil) | Cobertura de esos archivos de 70 % o más | Pendiente |
| INC-04 | Ejecutar `npm audit fix` y repetir las pruebas | Todo el equipo | `npm audit` sin hallazgos y todas las pruebas aprobadas | Pendiente |
| INC-05 | Agregar `Content-Security-Policy` y `X-Frame-Options: DENY` en los encabezados del Static Site de Render | Norberto Carillo Leyva | `curl -I` muestra los encabezados y la app sigue funcionando | Pendiente |
| INC-06 | Actualizar `vite-plugin-pwa` cuando publique la corrección | Norberto Carillo Leyva | El build termina sin advertencias | Pendiente |
| INC-07 | Prueba de montaje de la pantalla de Ayuda | Todo el equipo | Cobertura mayor a 0 % | Pendiente |
| INC-08 | Pasar a `auth.test.js` y `escanear.test.js` las tres comprobaciones de la prueba temporal | Martin Ricardo Soto Gastelo (autor de la función) | Las pruebas fallan si se quita `limpiarPrestamosActivos()` o la condición `esAdmin` | Pendiente |
| INC-09 | Decidir si la cola guarda solo el id del préstamo y la hora, sin nombres | Todo el equipo | Revisar `localStorage` después de cerrar sesión | Pendiente |
| INC-10 | Decidir si se acepta el riesgo o si la API compara la hora del celular con la de recepción y avisa cuando la diferencia es grande | Martin Ricardo Soto Gastelo (lógica de préstamos) | Prueba de sincronización con un reloj atrasado | Pendiente |

## 14. Pendientes y cómo cerrarlos

| Pendiente | Qué se necesita | Cierra |
|---|---|---|
| Pruebas en Android con la app instalada | Android con Chrome, https://prestqr-pwa.onrender.com y QR impresos de un equipo disponible y uno prestado | CA-01, CA-17, CA-20, CA-24, CP-13, FN-12 y la matriz de dispositivos |
| Pruebas en iPhone | iPhone con iOS 16.4 o posterior y Safari | CA-25, PER-09 |
| Auditoría Lighthouse | Chrome DevTools → Lighthouse en modo móvil sobre la app publicada; guardar el reporte en `docs/evidencias/` | CA-26 |
| Medición en DevTools | Modo dispositivo para medir las áreas táctiles y red "Slow 4G" | CA-18, CA-23 |
| Pruebas contra la API real | Cuentas de demostración de administrador y alumno (documento de entrega) | INT-06, SEG-08, SEG-09, FN-08 |
| Notificaciones reales | Alumno con push activado en un celular; registrar un préstamo y esperar la ejecución de cron-job.org | CP-10, CP-12, INT-08, PER-09 |
| Fotos con cámara y galería | Celular para tomar y elegir una foto de equipo y de perfil | PER-10 |

Al ejecutar cada pendiente se actualiza su fila con el resultado obtenido, la evidencia (captura o reporte en `docs/evidencias/`) y el estado.

## 15. Cómo repetir la verificación

```bash
npm ci
npx playwright install chromium

# Debug: unitarias e integración con cobertura
npx vitest run --coverage

# Release: build de producción y pruebas de sistema sobre ese build
npm run build
npx playwright test
npx playwright show-report

# Seguridad de dependencias
npm audit --omit=dev
```
