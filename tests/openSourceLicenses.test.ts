import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  AI_PODIUM_LICENSE,
  INFRASTRUCTURE_SERVICES,
  LICENSE_TEXTS,
  OPEN_SOURCE_CATEGORIES,
  THIRD_PARTY_LICENSES,
} from '../src/data/openSourceLicenses';

const rootDir = process.cwd();

test('root LICENSE and package.json declare MIT license for AI Podium Contributors', () => {
  const licensePath = path.join(rootDir, 'LICENSE');
  assert.ok(fs.existsSync(licensePath), 'Root LICENSE file must exist');

  const licenseContent = fs.readFileSync(licensePath, 'utf8');
  assert.match(licenseContent, /MIT License/);
  assert.match(licenseContent, /Copyright \(c\) 2026 AI Podium Contributors/);

  const pkg = JSON.parse(fs.readFileSync(path.join(rootDir, 'package.json'), 'utf8'));
  assert.equal(pkg.license, 'MIT');
});

test('THIRD-PARTY-NOTICES.md documents all categories, fonts, infrastructure, and standard license texts', () => {
  const noticesPath = path.join(rootDir, 'THIRD-PARTY-NOTICES.md');
  assert.ok(fs.existsSync(noticesPath), 'THIRD-PARTY-NOTICES.md must exist');

  const content = fs.readFileSync(noticesPath, 'utf8');
  const requiredSnippets = [
    'Core UI & Visualization',
    'Editor, Markdown & Sanitization',
    'Document Processing & OCR',
    'AI SDKs & Runtimes',
    'Server & Build Tooling',
    'Web Fonts',
    'Infrastructure & External Services',
    'lucide-react',
    'dompurify',
    'Apache-2.0 OR MPL-2.0',
    'jszip',
    'MIT OR GPL-3.0-or-later',
    'Pretendard',
    'Inter',
    'JetBrains Mono',
    'Noto Serif KR',
    'Cloudflare Workers & Cloudflare D1',
    'Google Gemini API / OAuth',
    'GitHub REST API',
    '### MIT License',
    '### ISC License',
    '### BSD-2-Clause License',
    '### BSD-3-Clause License',
    '### Apache License 2.0',
    '### SIL Open Font License 1.1 (OFL-1.1)',
  ];

  for (const snippet of requiredSnippets) {
    assert.ok(content.includes(snippet), `THIRD-PARTY-NOTICES.md should include "${snippet}"`);
  }
});

test('openSourceLicenses data module has complete structured entries and valid license references', () => {
  assert.equal(AI_PODIUM_LICENSE.spdx, 'MIT');
  assert.equal(AI_PODIUM_LICENSE.copyright, 'Copyright (c) 2026 AI Podium Contributors');
  assert.ok(AI_PODIUM_LICENSE.licenseText.includes('Permission is hereby granted'));

  const categoryIds = new Set(OPEN_SOURCE_CATEGORIES.map((c) => c.id));
  assert.equal(categoryIds.size, 6);

  for (const pkg of THIRD_PARTY_LICENSES) {
    assert.ok(pkg.name.length > 0);
    assert.ok(pkg.version.length > 0);
    assert.ok(pkg.repositoryUrl.startsWith('https://'), `${pkg.name} repositoryUrl should be https`);
    assert.ok(categoryIds.has(pkg.category), `${pkg.name} category should be valid`);
    assert.ok(LICENSE_TEXTS[pkg.licenseKey], `${pkg.name} licenseKey should exist in LICENSE_TEXTS`);
    assert.ok(LICENSE_TEXTS[pkg.licenseKey].text.length > 100);
  }

  const dompurify = THIRD_PARTY_LICENSES.find((p) => p.name === 'dompurify');
  assert.equal(dompurify?.spdx, 'Apache-2.0');

  const jszip = THIRD_PARTY_LICENSES.find((p) => p.name === 'jszip');
  assert.equal(jszip?.spdx, 'MIT');

  assert.equal(INFRASTRUCTURE_SERVICES.length, 3);
});

test('AboutModal and AuthPage expose the 오픈소스 라이선스 viewer', () => {
  const aboutModal = fs.readFileSync(path.join(rootDir, 'src/components/modals/AboutModal.tsx'), 'utf8');
  assert.ok(aboutModal.includes('오픈소스 라이선스'));
  assert.ok(aboutModal.includes("initialTab = 'overview'"));
  assert.ok(aboutModal.includes('THIRD_PARTY_LICENSES'));
  assert.ok(aboutModal.includes('INFRASTRUCTURE_SERVICES'));

  const authPage = fs.readFileSync(path.join(rootDir, 'src/components/AuthPage.tsx'), 'utf8');
  assert.ok(authPage.includes('오픈소스 라이선스'));
  assert.ok(authPage.includes('initialTab="licenses"'));
});
