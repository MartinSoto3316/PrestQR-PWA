// src/utils/fechas.js

export function hoyHermosillo() {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Hermosillo',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  }).format(new Date());
}

export function formatearFecha(fecha) {
  if (!fecha) return '-';
  const fechaString = typeof fecha === 'string' && fecha.length === 10 ? `${fecha}T12:00:00` : fecha;
  const dateObj = new Date(fechaString);
  
  return dateObj.toLocaleDateString('es-MX', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric'
  });
}

export function sumarDias(fecha, dias) {
  const fechaObj = new Date(fecha);
  fechaObj.setDate(fechaObj.getDate() + dias);
  return fechaObj;
}