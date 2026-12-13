'use strict';
/* Checks a Tag Manager export against the local contract. It does not publish. */
const fs = require('fs');
const path = require('path');

const CONTRATO = JSON.parse(fs.readFileSync(path.join(__dirname, 'gtm-contrato.json'), 'utf8'));
const EVENTOS = new Set(CONTRATO.eventos.map((item) => item.nombre));
const PROHIBIDOS = new Set(CONTRATO.parametrosProhibidos.map((item) => item.toLowerCase()));

function caminar(nodo, visita) {
  if (!nodo || typeof nodo !== 'object') return;
  visita(nodo);
  Object.keys(nodo).forEach((clave) => caminar(nodo[clave], visita));
}

function validarExportacion(data) {
  const errores = [];
  const texto = JSON.stringify(data || {});
  if (!data || typeof data !== 'object') errores.push('el JSON externo no es un objeto');
  if (!texto.includes(CONTRATO.contenedor)) errores.push('falta el contenedor ' + CONTRATO.contenedor);
  CONTRATO.identificadoresRetirados.forEach((id) => {
    if (texto.includes(id)) errores.push('incluye el contenedor retirado ' + id);
  });
  if (/"sendPageView"\s*:\s*true|send_page_view"\s*:\s*true/.test(texto)) {
    errores.push('GA4 enviaria un page_view automatico ademas del page_view manual');
  }
  const nombres = new Set();
  caminar(data, (nodo) => {
    const nombre = nodo.eventName || nodo.name;
    if (typeof nodo.eventName === 'string') nombres.add(nodo.eventName);
    Object.keys(nodo).forEach((clave) => {
      if (PROHIBIDOS.has(String(clave).toLowerCase())) errores.push('parametro prohibido ' + clave);
    });
    if (typeof nombre === 'string' && /ads|floodlight|remarketing/i.test(nombre)) errores.push('etiqueta de publicidad: ' + nombre);
  });
  nombres.forEach((nombre) => {
    if (!EVENTOS.has(nombre) && !/^gtm\./.test(nombre)) errores.push('evento fuera del contrato: ' + nombre);
  });
  if (texto.includes(CONTRATO.medicion) === false && nombres.size) errores.push('falta la medicion ' + CONTRATO.medicion);
  if (texto.includes(CONTRATO.medicion) && !/send_page_view"\s*:\s*false|sendPageView"\s*:\s*false/.test(texto)) {
    errores.push('falta send_page_view false para no duplicar page_view');
  }
  return { compatible: errores.length === 0, errores: errores, contenedor: CONTRATO.contenedor, publicar: false };
}

function validarArchivo(file) {
  return validarExportacion(JSON.parse(fs.readFileSync(file, 'utf8')));
}

module.exports = { validarExportacion, validarArchivo, CONTRATO };

if (require.main === module) {
  const file = process.argv[2];
  if (!file) {
    process.stdout.write(JSON.stringify({ compatible: null, nota: 'Sin JSON externo. El contrato queda preparado y el contenedor no se publica.' }, null, 2) + '\n');
  } else {
    const resultado = validarArchivo(file);
    process.stdout.write(JSON.stringify(resultado, null, 2) + '\n');
    if (!resultado.compatible) process.exit(1);
  }
}
