import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  PUBLIC_ROUTES,
  PUBLIC_ROUTE_META,
  normalizePublicRoute,
} from '../src/components/public/PublicPages';

const readFile = (relPath: string): string =>
  fs.readFileSync(path.resolve(process.cwd(), relPath), 'utf-8');

test('normalizePublicRoute resolves supported public paths and rejects workspace/unknown paths', () => {
  assert.deepEqual([...PUBLIC_ROUTES], ['/features', '/guide', '/privacy', '/terms']);

  assert.equal(normalizePublicRoute('/features'), '/features');
  assert.equal(normalizePublicRoute('/features/'), '/features');
  assert.equal(normalizePublicRoute('/guide'), '/guide');
  assert.equal(normalizePublicRoute('/guide///'), '/guide');
  assert.equal(normalizePublicRoute('/privacy'), '/privacy');
  assert.equal(normalizePublicRoute('/terms'), '/terms');

  assert.equal(normalizePublicRoute('/'), null);
  assert.equal(normalizePublicRoute(''), null);
  assert.equal(normalizePublicRoute('/workspace'), null);
  assert.equal(normalizePublicRoute('/features/extra'), null);

  for (const route of PUBLIC_ROUTES) {
    assert.ok(PUBLIC_ROUTE_META[route].title.length > 0);
    assert.ok(PUBLIC_ROUTE_META[route].description.length > 0);
    assert.equal(PUBLIC_ROUTE_META[route].canonicalPath, route);
  }
});

test('PublicPages covers all required editorial sections, legal routes, and workspace CTA', () => {
  const source = readFile('src/components/public/PublicPages.tsx');

  // Required feature topics
  assert.ok(source.includes('Vibe Canvas AI 워드프로세서'));
  assert.ok(source.includes('로컬 Ollama 및 WebLLM 오프라인 AI 실행'));
  assert.ok(source.includes('SSOT 문서 적합성 검사'));
  assert.ok(source.includes('인터랙티브 벡터 다이어그램 캔버스'));
  assert.ok(source.includes('제로 지식 볼트 암호화'));

  // Required guide topics
  assert.ok(source.includes('Gemini 개인 API 키 또는 로컬 Ollama 연결하기'));
  assert.ok(source.includes('슬래시 명령어로 빠르게 문서 작성하기'));
  assert.ok(source.includes('SSOT 일관성 및 문서 적합성 검사 실행하기'));
  assert.ok(source.includes('마크다운, PDF, DOCX 형식으로 내보내기'));

  // Required legal routes & CTA
  assert.ok(source.includes('AI Podium 개인정보처리방침'));
  assert.ok(source.includes('AI Podium 서비스 이용약관'));
  assert.ok(source.includes('워크스페이스 시작하기'));
});

test('AuthPage renders semantic public landing section, single h1, and 1:1 FAQ parity with index.html JSON-LD', () => {
  const source = readFile('src/components/AuthPage.tsx');
  const html = readFile('index.html');

  assert.ok(source.includes('<main'));
  assert.ok(source.includes('<section'));
  assert.ok(source.includes('<h2'));
  assert.ok(source.includes('<h3'));
  assert.ok(source.includes('<p'));

  // Exactly one <h1> on the Welcome Screen for clean Google SEO outline
  assert.equal((source.match(/<h1\b/g) ?? []).length, 1);
  // Outdated / duplicated landing clutter removed
  assert.ok(!source.includes('WYSIWYG ↔ Markdown'));
  assert.ok(!source.includes('STEP {item.step}'));

  assert.ok(source.includes('href="/features"'));
  assert.ok(source.includes('href="/guide"'));
  assert.ok(source.includes('href="/privacy"'));
  assert.ok(source.includes('href="/terms"'));

  // Verify absolute raster OG/Twitter image for rich Google/social previews
  assert.ok(html.includes('property="og:image" content="https://aipodium.net/pwa-512x512.png"'));
  assert.ok(html.includes('name="twitter:image" content="https://aipodium.net/pwa-512x512.png"'));

  // Verify 1:1 FAQPage JSON-LD parity with visible AuthPage FAQ items
  const jsonLdMatches = Array.from(
    html.matchAll(/<script\s+type="application\/ld\+json">([\s\S]*?)<\/script>/gi)
  );
  const faqPage = jsonLdMatches.map((m) => JSON.parse(m[1])).find((s) => s['@type'] === 'FAQPage');
  assert.ok(faqPage && Array.isArray(faqPage.mainEntity) && faqPage.mainEntity.length === 4);
  for (const item of faqPage.mainEntity) {
    assert.ok(source.includes(item.name), `AuthPage must render visible FAQ question: ${item.name}`);
    assert.ok(source.includes(item.acceptedAnswer.text), `AuthPage must render visible FAQ answer for: ${item.name}`);
  }
});

test('App.tsx wires History API popstate routing and PublicPages before AuthPage guard', () => {
  const source = readFile('src/App.tsx');

  assert.ok(source.includes('normalizePublicRoute'));
  assert.ok(source.includes('navigatePublic'));
  assert.ok(source.includes('window.history.pushState'));
  assert.ok(source.includes("window.addEventListener('popstate'"));

  const publicGuardIdx = source.indexOf('<PublicPages route={publicRoute}');
  const authGuardIdx = source.indexOf('<AuthPage');
  assert.ok(publicGuardIdx > -1, 'PublicPages render guard must exist in App.tsx');
  assert.ok(authGuardIdx > -1, 'AuthPage render guard must exist in App.tsx');
  assert.ok(publicGuardIdx < authGuardIdx, 'Public route guard must execute before AuthPage lock guard');
});

test('index.html includes pre-hydration semantic overview, crawler nav links, and valid JSON-LD schemas', () => {
  const html = readFile('index.html');

  assert.ok(html.includes('<main'));
  assert.ok(html.includes('AI Podium — 로컬 우선 AI 문서 워크스페이스 &amp; Vibe Canvas'));
  assert.ok(html.includes('href="/features"'));
  assert.ok(html.includes('href="/guide"'));
  assert.ok(html.includes('href="/privacy"'));
  assert.ok(html.includes('href="/terms"'));

  const jsonLdMatches = Array.from(
    html.matchAll(/<script\s+type="application\/ld\+json">([\s\S]*?)<\/script>/gi)
  );
  assert.equal(jsonLdMatches.length, 2, 'Expected WebApplication and FAQPage JSON-LD blocks');

  const schemas = jsonLdMatches.map((m) => JSON.parse(m[1]));
  const webApp = schemas.find((s) => s['@type'] === 'WebApplication');
  const faqPage = schemas.find((s) => s['@type'] === 'FAQPage');

  assert.ok(webApp, 'WebApplication JSON-LD block must exist');
  assert.equal(webApp.url, 'https://aipodium.net/');
  assert.deepEqual(webApp.inLanguage, ['ko', 'en']);
  assert.ok(Array.isArray(webApp.featureList) && webApp.featureList.length >= 4);

  assert.ok(faqPage, 'FAQPage JSON-LD block must exist');
  assert.ok(Array.isArray(faqPage.mainEntity) && faqPage.mainEntity.length >= 3);
});

test('public/sitemap.xml and server.ts /sitemap.xml emit all 5 synchronized public URLs', () => {
  const staticSitemap = readFile('public/sitemap.xml');
  const serverSource = readFile('server.ts');

  const expectedEntries = [
    { path: '/', changefreq: 'weekly', priority: '1.0' },
    { path: '/features', changefreq: 'weekly', priority: '0.9' },
    { path: '/guide', changefreq: 'weekly', priority: '0.9' },
    { path: '/privacy', changefreq: 'monthly', priority: '0.4' },
    { path: '/terms', changefreq: 'monthly', priority: '0.4' },
  ];

  for (const entry of expectedEntries) {
    assert.ok(staticSitemap.includes(`<loc>https://aipodium.net${entry.path}</loc>`));
    assert.ok(serverSource.includes(`<loc>\${origin}${entry.path}</loc>`));
  }

  assert.equal((staticSitemap.match(/<lastmod>2026-12-13<\/lastmod>/g) ?? []).length, 5);
  assert.equal((serverSource.match(/<lastmod>2026-12-13<\/lastmod>/g) ?? []).length, 5);
});
