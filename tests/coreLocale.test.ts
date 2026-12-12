import test from 'node:test';
import assert from 'node:assert/strict';
import { getCoreTranslations } from '../src/locales/coreLocale';

test('core menu and explorer resources expose matching Korean and English keys', () => {
  const korean = getCoreTranslations('ko');
  const english = getCoreTranslations('en');

  assert.deepEqual(Object.keys(korean.menu).sort(), Object.keys(english.menu).sort());
  assert.deepEqual(Object.keys(korean.explorer).sort(), Object.keys(english.explorer).sort());
  assert.equal(korean.menu.newProject, '새 프로젝트');
  assert.equal(english.menu.newProject, 'New project');
  assert.equal(korean.explorer.noResults('보고서'), "'보고서' 검색 결과가 없습니다.");
  assert.equal(english.explorer.noResults('report'), "No results for 'report'.");
});

import { getSettingsTranslations } from '../src/locales/settingsLocale';

function keyPaths(value: unknown, prefix = ''): string[] {
  if (typeof value !== 'object' || value === null) return [prefix];
  return Object.entries(value).flatMap(([k, v]) => keyPaths(v, prefix ? `${prefix}.${k}` : k));
}

test('settings locale has identical ko/en keys', () => {
  assert.deepEqual(keyPaths(getSettingsTranslations('en')), keyPaths(getSettingsTranslations('ko')));
});

import { getEditorTranslations } from '../src/locales/editorLocale';
import { getDocModalsTranslations } from '../src/locales/docModalsLocale';
import { getDriveSecurityTranslations } from '../src/locales/driveSecurityLocale';
import { getDefaultDiagramShapes } from '../src/components/editor/InteractiveDiagramBlock';

test('editor locale has identical ko/en keys', () => {
  assert.deepEqual(keyPaths(getEditorTranslations('en')), keyPaths(getEditorTranslations('ko')));
});

test('dialog locales match and format dynamic values in each language', () => {
  assert.deepEqual(keyPaths(getDocModalsTranslations('en')), keyPaths(getDocModalsTranslations('ko')));
  assert.deepEqual(keyPaths(getDriveSecurityTranslations('en')), keyPaths(getDriveSecurityTranslations('ko')));
  assert.equal(getDocModalsTranslations('ko').events.completed(2, 5), '완료: 2 / 5');
  assert.equal(getDocModalsTranslations('en').events.completed(2, 5), 'Completed: 2 / 5');
  assert.equal(getDocModalsTranslations('en').prompts.confirmDelete('Draft'), 'Delete prompt "Draft"?');
  assert.equal(getSettingsTranslations('en').modelPicker.detected(3), 'Detected 3 local Ollama models.');
});

test('new diagram defaults follow the chosen language without modifying existing shapes', () => {
  const korean = getDefaultDiagramShapes('ko');
  const english = getDefaultDiagramShapes('en');
  assert.equal(korean[0].label, '아이디어 구상');
  assert.equal(english[0].label, 'Develop idea');
  english[0].label = 'Changed';
  assert.equal(getDefaultDiagramShapes('en')[0].label, 'Develop idea');
  assert.equal(korean[0].label, '아이디어 구상');
});

import { getAppMessages, formatMessage } from '../src/locales/appMessages';
import { setActiveLanguage } from '../src/locales/language';

test('app messages keep ko/en keys and placeholders identical', () => {
  const ko = getAppMessages('ko') as Record<string, string>;
  const en = getAppMessages('en') as Record<string, string>;
  assert.deepEqual(Object.keys(en), Object.keys(ko));
  for (const key of Object.keys(ko)) {
    const slots = (text: string) => [...new Set(text.match(/\{\d+\}/g) ?? [])].sort();
    assert.deepEqual(slots(en[key]), slots(ko[key]), key);
  }
  assert.equal(formatMessage('{1}-{0}', ['a', 'b']), 'b-a');
  setActiveLanguage('ko');
});

import { dictionary, getDictionary } from '../src/locales/dictionary';

test('dictionary provides unified access for ko and en with expected structure', () => {
  const dictKo = getDictionary('ko');
  const dictEn = getDictionary('en');

  assert.equal(dictKo, dictionary.ko);
  assert.equal(dictEn, dictionary.en);

  const sections = ['auth', 'core', 'connection', 'editor', 'settings', 'docModals', 'driveSecurity', 'pdfViewer', 'messages'];
  for (const section of sections) {
    assert.ok(dictKo[section as keyof typeof dictKo], `ko.${section} must exist`);
    assert.ok(dictEn[section as keyof typeof dictEn], `en.${section} must exist`);
  }

  assert.equal(dictKo.auth.koreanLanguageTitle, '한국어');
  assert.equal(dictEn.auth.koreanLanguageTitle, 'Korean');
  assert.equal(dictKo.auth.resetKeyword, 'RESET');
  assert.equal(dictEn.auth.resetKeyword, 'RESET');
});

