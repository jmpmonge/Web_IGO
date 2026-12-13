'use strict';
/* Reads a Tag Manager export. It does not publish and it does not rewrite the file.
   Google's official export uses containerVersion, parameter tables and a structural
   name on every tag. The previous checker treated that name as an analytics parameter
   and demanded a literal send_page_view false. That was the internal contract, not
   a defect in Google's format. */
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const CONTRATO = JSON.parse(fs.readFileSync(path.join(__dirname, 'gtm-contrato.json'), 'utf8'));
const EVENTOS = new Set(CONTRATO.eventos.map((item) => item.nombre));
const PROHIBIDOS = new Set(CONTRATO.parametrosProhibidos.map((item) => item.toLowerCase()));
const TIPOS_PREVISTOS = new Set(['googtag', 'gaawe']);
const HUELLA_OFICIAL = 'ccf9a2239faf7751b0e4cafdcb791881074fb1daa22995799f8f6792a2f147c4';

function resultado(errores, extra) {
  return Object.assign({
    compatible: errores.length === 0,
    errores: errores,
    contenedor: CONTRATO.contenedor,
    publicar: false
  }, extra || {});
}

function mapa(lista) {
  const out = {};
  (lista || []).forEach((item) => { out[item.key] = item.value; });
  return out;
}

function ajustes(parametro) {
  const out = {};
  ((parametro && parametro.list) || []).forEach((item) => {
    const fila = mapa(item.map);
    if (fila.parameter) out[fila.parameter] = fila.parameterValue;
  });
  return out;
}

function validarPlano(data) {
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
      if (clave !== 'name' && PROHIBIDOS.has(String(clave).toLowerCase())) errores.push('parametro prohibido ' + clave);
    });
    if (typeof nodo.eventName === 'string' && PROHIBIDOS.has(nodo.eventName.toLowerCase())) errores.push('parametro prohibido ' + nodo.eventName);
    if (typeof nombre === 'string' && /ads|floodlight|remarketing/i.test(nombre) && nodo.eventName) errores.push('etiqueta de publicidad: ' + nombre);
  });
  nombres.forEach((nombre) => {
    if (!EVENTOS.has(nombre) && !/^gtm\./.test(nombre)) errores.push('evento fuera del contrato: ' + nombre);
  });
  if (texto.includes(CONTRATO.medicion) === false && nombres.size) errores.push('falta la medicion ' + CONTRATO.medicion);
  if (texto.includes(CONTRATO.medicion) && !/send_page_view"\s*:\s*false|sendPageView"\s*:\s*false/.test(texto)) {
    errores.push('falta send_page_view false para no duplicar page_view');
  }
  return resultado(errores, { formato: 'plano' });
}

function caminar(nodo, visita) {
  if (!nodo || typeof nodo !== 'object') return;
  visita(nodo);
  Object.keys(nodo).forEach((clave) => caminar(nodo[clave], visita));
}

function validarOficial(data) {
  const errores = [];
  const version = data.containerVersion || {};
  const contenedor = version.container || {};
  const texto = JSON.stringify(data);
  if (contenedor.publicId !== CONTRATO.contenedor) errores.push('falta el contenedor ' + CONTRATO.contenedor);
  CONTRATO.identificadoresRetirados.forEach((id) => {
    if (texto.includes(id)) errores.push('incluye el contenedor retirado ' + id);
  });
  const mediciones = texto.match(/\bG-[A-Z0-9]+\b/g) || [];
  mediciones.forEach((id) => {
    if (id !== CONTRATO.medicion) errores.push('medicion distinta de ' + CONTRATO.medicion + ': ' + id);
  });
  ['UA-', 'AW-', 'DC-', 'GT-', 'MC-'].forEach((prefijo) => {
    if (texto.includes(prefijo)) errores.push('identificador no previsto ' + prefijo);
  });
  let medicion = '';
  (version.variable || []).forEach((variable) => {
    if (variable.type === 'c' && variable.name === 'CONST - GA4 Measurement ID') {
      medicion = (mapa(variable.parameter).value) || '';
    }
    if (variable.type === 'v') {
      const campo = mapa(variable.parameter).name;
      if (campo && PROHIBIDOS.has(String(campo).toLowerCase())) errores.push('parametro prohibido ' + campo);
    }
  });
  if (medicion !== CONTRATO.medicion) errores.push('falta la medicion ' + CONTRATO.medicion);
  const eventos = [];
  let etiquetaGoogle = false;
  let envioAutomatico = false;
  (version.tag || []).forEach((tag) => {
    if (!TIPOS_PREVISTOS.has(tag.type)) errores.push('tipo de etiqueta no previsto: ' + (tag.type || tag.name));
    if (/ads|floodlight|remarketing/i.test(tag.name || '')) errores.push('etiqueta de publicidad: ' + tag.name);
    const consentimiento = (((tag.consentSettings || {}).consentType || {}).list || []).map((item) => item.value);
    if (!consentimiento.includes('analytics_storage')) errores.push('la etiqueta ' + tag.name + ' no exige analytics_storage');
    const parametros = {};
    (tag.parameter || []).forEach((item) => { parametros[item.key] = item; });
    if (tag.type === 'googtag') {
      etiquetaGoogle = true;
      const config = ajustes(parametros.configSettingsTable);
      if (config.allow_google_signals !== 'false') errores.push('allow_google_signals no esta en false');
      if (config.allow_ad_personalization_signals !== 'false') errores.push('allow_ad_personalization_signals no esta en false');
      const destino = parametros.tagId && parametros.tagId.value;
      if (destino !== '{{CONST - GA4 Measurement ID}}' && destino !== CONTRATO.medicion) errores.push('la etiqueta Google no usa ' + CONTRATO.medicion);
      const envio = parametros.sendPageView && parametros.sendPageView.value;
      envioAutomatico = envio !== 'false';
    }
    if (tag.type === 'gaawe') {
      const nombre = parametros.eventName && parametros.eventName.value;
      if (nombre) eventos.push(nombre);
      Object.keys(ajustes(parametros.eventSettingsTable)).forEach((campo) => {
        if (PROHIBIDOS.has(String(campo).toLowerCase())) errores.push('parametro prohibido ' + campo);
      });
    }
  });
  if (!etiquetaGoogle) errores.push('falta la etiqueta Google');
  eventos.forEach((nombre) => {
    if (!EVENTOS.has(nombre)) errores.push('evento fuera del contrato: ' + nombre);
  });
  const manual = eventos.includes('page_view');
  if (manual && envioAutomatico) errores.push('page_view manual y automatico a la vez');
  if (!manual && !envioAutomatico) errores.push('send_page_view false sin etiqueta page_view');
  return resultado(errores, { formato: 'google-oficial', pageView: manual ? 'manual' : 'automatico' });
}

function validarExportacion(data) {
  if (data && data.containerVersion && data.exportFormatVersion) return validarOficial(data);
  return validarPlano(data);
}

function validarArchivo(file) {
  const bytes = fs.readFileSync(file);
  const data = JSON.parse(bytes.toString('utf8'));
  const informe = validarExportacion(data);
  if (path.basename(file) === 'GTM-W5DJVRVL.official-export.json') {
    const huella = crypto.createHash('sha256').update(bytes).digest('hex');
    informe.huella = huella;
    informe.exportacionSinCambios = huella === HUELLA_OFICIAL;
    if (!informe.exportacionSinCambios) informe.errores.push('la exportacion oficial ha sido modificada');
    informe.compatible = informe.errores.length === 0;
  }
  return informe;
}

module.exports = { validarExportacion, validarArchivo, validarOficial, CONTRATO, HUELLA_OFICIAL };

if (require.main === module) {
  const file = process.argv[2];
  if (!file) {
    process.stdout.write(JSON.stringify({ compatible: null, publicar: false, nota: 'Sin JSON externo. El contrato queda preparado y el contenedor no se publica.' }, null, 2) + '\n');
  } else {
    const informe = validarArchivo(file);
    process.stdout.write(JSON.stringify(informe, null, 2) + '\n');
    if (!informe.compatible) process.exit(1);
  }
}
