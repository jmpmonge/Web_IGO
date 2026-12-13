'use strict';
/* JSON-LD for pages the build already emits.
   Organization, WebSite and WebPage use only the name, URL, language,
   title, description and logo that already exist.
   Product, Offer, ratings, VideoObject, BreadcrumbList and Article stay off
   until the page shows that data. */
const emit = require('./emit');

function originOf(siteUrl) {
  return String(siteUrl || '').replace(/\/+$/, '');
}

function ids(siteUrl, registry) {
  const origin = originOf(siteUrl);
  const stored = registry && registry.structuredData && registry.structuredData.ids ? registry.structuredData.ids : {};
  return {
    origin: origin,
    organization: stored.organization || (origin + '/#organization'),
    website: stored.website || (origin + '/#website')
  };
}

function active(registry, type) {
  const types = registry && registry.structuredData && Array.isArray(registry.structuredData.types)
    ? registry.structuredData.types : [];
  return types.some((item) => item.type === type && item.active === true);
}

function organizationNode(siteUrl, registry) {
  const id = ids(siteUrl, registry);
  return {
    '@type': 'Organization',
    '@id': id.organization,
    name: 'MONAD',
    url: id.origin + '/',
    logo: id.origin + '/assets/monad/monad-logotipo-hueso.svg'
  };
}

function websiteNode(siteUrl, registry) {
  const id = ids(siteUrl, registry);
  return {
    '@type': 'WebSite',
    '@id': id.website,
    name: 'MONAD',
    url: id.origin + '/',
    publisher: { '@id': id.organization },
    inLanguage: ['es', 'en', 'fr']
  };
}

function webPageNode(page, siteUrl, registry, meta) {
  const id = ids(siteUrl, registry);
  const url = emit.pageUrl(siteUrl, meta.lang, page.file);
  const node = {
    '@type': 'WebPage',
    '@id': url + '#webpage',
    url: url,
    name: meta.title,
    description: meta.description,
    inLanguage: meta.lang,
    isPartOf: { '@id': id.website },
    publisher: { '@id': id.organization }
  };
  const entry = registry.pages && registry.pages[page.id];
  if (entry && entry.socialImage && entry.socialImage.src) node.primaryImageOfPage = id.origin + '/' + entry.socialImage.src;
  return node;
}

function homeGraph(siteUrl, registry, meta) {
  const origin = originOf(siteUrl);
  if (!origin) return null;
  const graph = [];
  if (!registry || (active(registry, 'Organization') && active(registry, 'WebSite'))) {
    graph.push(organizationNode(siteUrl, registry), websiteNode(siteUrl, registry));
  }
  if (registry && meta && meta.lang && meta.title && meta.description && active(registry, 'WebPage')) {
    graph.push(webPageNode({ id: 'home', file: 'index.html' }, siteUrl, registry, meta));
  }
  if (!graph.length) return null;
  return { '@context': 'https://schema.org', '@graph': graph };
}

function scriptFor(data) {
  if (!data) return '';
  return '<script type="application/ld+json">' + JSON.stringify(data).replace(/</g, '\\u003c') + '</script>';
}

function forPage(page, siteUrl, registry, meta) {
  if (!page || !siteUrl || !registry) return '';
  const entry = registry.pages && registry.pages[page.id];
  if (!entry) return '';
  const graph = [];
  if (page.id === 'home' && active(registry, 'Organization') && active(registry, 'WebSite')) {
    graph.push(organizationNode(siteUrl, registry), websiteNode(siteUrl, registry));
  }
  if (meta && meta.lang && meta.title && meta.description && active(registry, 'WebPage')) {
    graph.push(webPageNode(page, siteUrl, registry, meta));
  }
  if (!graph.length) return '';
  return scriptFor({ '@context': 'https://schema.org', '@graph': graph });
}

module.exports = { homeGraph, forPage, organizationNode, websiteNode, webPageNode };
