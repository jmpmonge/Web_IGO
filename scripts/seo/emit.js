'use strict';
/* sitemap.xml and robots.txt. URLs are absolute and only exist when SITE_URL is set.
   The public sitemap lists canonical URLs that are indexable right now.
   While seo.publish is false that file is empty. The launch preview is a
   separate local file and is not advertised to crawlers.
   No route is added unless the build emitted it. */
const fs = require('fs');
const path = require('path');
const policy = require('./policy');

function pageUrl(siteUrl, lang, file) {
  const origin = String(siteUrl || '').replace(/\/+$/, '');
  return origin + '/' + lang + '/' + String(file).replace(/index\.html$/, '');
}

function langHref(file, code) {
  const depth = String(file).split('/').length - 1;
  return '../'.repeat(depth + 1) + code + '/' + file;
}

function hubHref(file, siteUrl) {
  if (siteUrl) return String(siteUrl).replace(/\/+$/, '') + '/';
  const depth = String(file).split('/').length - 1;
  return '../'.repeat(depth + 1) + 'index.html';
}

/* x-default points at the English URL of the same page, which has real content.
   The language selector keeps its own x-default on the site root. */
function xDefaultHref(file, siteUrl) {
  if (siteUrl) return pageUrl(siteUrl, 'en', file);
  return langHref(file, 'en');
}

function xmlEscape(value) {
  return String(value).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function collectUrls(opts) {
  const seo = opts.seo;
  const siteUrl = opts.siteUrl;
  if (!seo || !siteUrl) return [];
  const gate = opts.launch ? policy.isArchitecture : policy.isIndexable;
  const urls = [];
  opts.pages.forEach((page) => {
    if (!gate(seo, page, { preview: opts.preview })) return;
    opts.langs.forEach((lang) => {
      urls.push({
        loc: pageUrl(siteUrl, lang, page.file),
        alternates: opts.langs.map((code) => ({ lang: code, href: pageUrl(siteUrl, code, page.file) })),
        xDefault: pageUrl(siteUrl, 'en', page.file)
      });
    });
  });
  return urls;
}

function sitemapXml(urls, launch) {
  const lines = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">'
  ];
  if (!urls.length) {
    lines.push(launch
      ? '  <!-- Launch preview: no architecture URL is ready. -->'
      : '  <!-- No indexable URLs. Indexing stays off until seo.publish is true. -->');
  }
  urls.forEach((url) => {
    lines.push('  <url>');
    lines.push('    <loc>' + xmlEscape(url.loc) + '</loc>');
    url.alternates.forEach((alt) => {
      lines.push('    <xhtml:link rel="alternate" hreflang="' + xmlEscape(alt.lang) + '" href="' + xmlEscape(alt.href) + '"/>');
    });
    lines.push('    <xhtml:link rel="alternate" hreflang="x-default" href="' + xmlEscape(url.xDefault) + '"/>');
    lines.push('  </url>');
  });
  lines.push('</urlset>');
  lines.push('');
  return lines.join('\n');
}

function robotsTxt(seo, siteUrl, urlCount) {
  const published = !!(seo && seo.publish === true);
  const origin = String(siteUrl || '').replace(/\/+$/, '');
  let text = '';
  if (!published) {
    text += '# Indexing is off: every page sends noindex. Crawling stays allowed so that directive can be read.\n'
      + '# /probador/ is public and sends noindex, nofollow, so a crawler can read that directive.\n'
      + '# The public sitemap is empty and is not advertised.\n'
      + '# The launch preview is local and is not listed here.\n';
  } else {
    text += '# /probador/ sends noindex, nofollow and stays crawlable so that directive can be read.\n';
  }
  text += 'User-agent: *\nAllow: /\n';
  if (origin && Number(urlCount) > 0) text += '\nSitemap: ' + origin + '/sitemap.xml\n';
  return text;
}

function sitemapDocument(opts) {
  const urls = collectUrls(opts);
  return { xml: sitemapXml(urls, false), count: urls.length };
}

function launchDocument(opts) {
  const urls = collectUrls(Object.assign({}, opts, { launch: true }));
  return { xml: sitemapXml(urls, true), count: urls.length };
}

function writeArtifacts(opts) {
  const doc = sitemapDocument(opts);
  fs.mkdirSync(opts.dist, { recursive: true });
  fs.writeFileSync(path.join(opts.dist, 'sitemap.xml'), doc.xml);
  fs.writeFileSync(path.join(opts.dist, 'robots.txt'), robotsTxt(opts.seo, opts.siteUrl, doc.count));
  if (opts.previewDir) {
    const launch = launchDocument(opts);
    if (path.resolve(opts.previewDir).startsWith(path.resolve(opts.dist))) {
      throw new Error('the launch sitemap must stay outside dist');
    }
    fs.mkdirSync(opts.previewDir, { recursive: true });
    fs.writeFileSync(path.join(opts.previewDir, 'sitemap.xml'), launch.xml);
    doc.launchCount = launch.count;
  }
  return doc;
}

module.exports = {
  pageUrl, langHref, hubHref, xDefaultHref, collectUrls, sitemapXml, robotsTxt,
  sitemapDocument, launchDocument, writeArtifacts
};
