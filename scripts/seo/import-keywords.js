#!/usr/bin/env node
'use strict';
/* Imports keyword research into scripts/seo/registry.json.
   A row needs a term, a language, a source and the date it was queried.
   Missing metrics stay absent. This script does not invent them and does
   not mark a term as validated. Usage: node scripts/seo/import-keywords.js <file.json|file.csv> */
const fs = require('fs');
const path = require('path');

const LANGS = new Set(['es', 'en', 'fr']);
const INTENTS = new Set(['informational', 'navigational', 'commercial', 'transactional']);
const METRICS = ['volume', 'difficulty', 'adsCompetition'];
const BING_NUM = ['bingImpressions', 'bingBroadImpressions', 'bingStatsPoints'];
const BING_TEXT = ['bingImpressionsDisplayed', 'bingImpressionsPeriod', 'bingTrends', 'bingParentTerm', 'bingStatsPeriod', 'bingStatsSeries', 'bingStatsBroadSeries'];
const REGISTRY = path.join(__dirname, 'registry.json');

function text(value) {
  return value === undefined || value === null ? '' : String(value).trim();
}

function rowFrom(raw, index) {
  const term = text(raw.term || raw.keyword);
  const lang = text(raw.lang || raw.language);
  const source = text(raw.source);
  const consulted = text(raw.consulted || raw.queriedAt || raw.date);
  const where = 'row ' + index;
  if (!term) throw new Error(where + ' has no term');
  if (!LANGS.has(lang)) throw new Error(where + ' lang must be es, en or fr');
  if (!source) throw new Error(where + ' needs a source; metrics are not invented');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(consulted)) throw new Error(where + ' consulted must be YYYY-MM-DD');
  const intent = text(raw.intent);
  if (intent && !INTENTS.has(intent)) throw new Error(where + ' intent is not a known search intent');
  const row = {
    term: term,
    lang: lang,
    market: text(raw.market),
    intent: intent,
    trend: text(raw.trend),
    source: source,
    consulted: consulted,
    validation: 'importada'
  };
  METRICS.forEach((key) => {
    if (raw[key] === undefined || raw[key] === null || raw[key] === '') return;
    const number = Number(raw[key]);
    if (!Number.isFinite(number)) throw new Error(where + ' ' + key + ' must be a number taken from the source');
    row[key] = number;
  });
  BING_NUM.forEach((key) => {
    if (raw[key] === undefined || raw[key] === null || raw[key] === '') return;
    const number = Number(raw[key]);
    if (!Number.isFinite(number)) throw new Error(where + ' ' + key + ' must be a number taken from the source');
    row[key] = number;
  });
  BING_TEXT.forEach((key) => {
    const value = text(raw[key]);
    if (!value) return;
    row[key] = value;
  });
  return row;
}

function parseCsv(source) {
  const lines = source.split(/\r?\n/).filter((line) => line.trim());
  if (!lines.length) return [];
  const header = lines[0].split(',').map((cell) => cell.trim());
  return lines.slice(1).map((line, index) => {
    const cells = line.split(',');
    const raw = {};
    header.forEach((key, cell) => { raw[key] = cells[cell] === undefined ? '' : cells[cell].trim(); });
    return rowFrom(raw, index + 2);
  });
}

function parse(source, filename) {
  if (String(filename || '').toLowerCase().endsWith('.csv')) return parseCsv(source);
  const data = JSON.parse(source);
  const list = Array.isArray(data) ? data : data.keywords || data.research;
  if (!Array.isArray(list)) throw new Error('the file must be a JSON array or an object with keywords');
  return list.map((item, index) => rowFrom(item, index + 1));
}

function same(a, b) {
  return a.term === b.term && a.lang === b.lang && a.market === b.market && a.source === b.source && a.consulted === b.consulted;
}

function merge(registry, rows) {
  const next = Object.assign({}, registry);
  const research = Array.isArray(next.research) ? next.research.slice() : [];
  rows.forEach((row) => {
    if (!research.some((item) => same(item, row))) research.push(row);
  });
  next.research = research;
  return next;
}

function main(file) {
  if (!file) throw new Error('pass the JSON or CSV file to import');
  const rows = parse(fs.readFileSync(file, 'utf8'), file);
  const registry = JSON.parse(fs.readFileSync(REGISTRY, 'utf8'));
  const next = merge(registry, rows);
  fs.writeFileSync(REGISTRY, JSON.stringify(next, null, 2) + '\n');
  return rows.length;
}

module.exports = { rowFrom, parse, merge };

if (require.main === module) {
  try {
    const count = main(process.argv[2]);
    console.log('Imported ' + count + ' keyword rows as research. None are marked validated.');
  } catch (error) {
    console.error(error.message);
    process.exit(1);
  }
}
