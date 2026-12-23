import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const readWorkspaceFile = (relPath: string) =>
  fs.readFileSync(path.resolve(process.cwd(), relPath), 'utf-8');

test('Overlay Side Panels & Z-Index Layering Hierarchy', async (t) => {
  await t.test('1. Left Chat & Right Explorer default to overlay mode (z-30) with permanent 40px activity rails and Pin toggles', () => {
    const appSrc = readWorkspaceFile('src/App.tsx');
    const drawerSrc = readWorkspaceFile('src/components/explorer/WorkspaceDrawer.tsx');

    // Permanent 40px placeholders keep Center Editor width stable when drawers open/close
    assert.ok(appSrc.includes('id="chat-activity-rail-placeholder"'));
    assert.ok(drawerSrc.includes('id="workspace-activity-rail-placeholder"'));

    // Pin buttons exist and default to overlay mode (false)
    assert.ok(appSrc.includes('id="left-drawer-pin-btn"'));
    assert.ok(drawerSrc.includes('id="workspace-drawer-pin-btn"'));
    assert.ok(appSrc.includes("localStorage.getItem('aipodium_left_panel_pinned') === 'true'"));
    assert.ok(appSrc.includes("localStorage.getItem('aipodium_right_panel_pinned') === 'true'"));

    // Overlay drawers render on z-30 with GPU transform slide and no desktop click-outside backdrop
    assert.ok(appSrc.includes('absolute inset-y-0 left-0 z-30'));
    assert.ok(drawerSrc.includes('absolute inset-y-0 right-0 z-30'));
    assert.ok(!drawerSrc.includes('bg-black/60 backdrop-blur-xs z-30 lg:hidden'));
  });

  await t.test('2. Z-index token scale strictly layers Dropdowns, Floating Menus, Modals, and Toasts above z-30 overlay drawers', () => {
    const css = readWorkspaceFile('src/index.css');
    const extractZ = (token: string): number => {
      const m = css.match(new RegExp(`${token}:\\s*(\\d+)`));
      assert.ok(m, `Expected CSS token ${token} in src/index.css`);
      return Number(m[1]);
    };

    const zSticky = extractZ('--z-sticky');
    const zDrawer = extractZ('--z-overlay-drawer');
    const zDropdown = extractZ('--z-dropdown');
    const zFloating = extractZ('--z-floating-menu');
    const zModal = extractZ('--z-modal');
    const zModalNested = extractZ('--z-modal-nested');
    const zTooltip = extractZ('--z-tooltip');
    const zToast = extractZ('--z-toast');

    assert.equal(zDrawer, 30);
    assert.ok(zSticky < zDrawer, 'Sticky scroll must layer below overlay drawers');
    assert.ok(zDropdown > zDrawer, 'Context menus / dropdowns must layer above overlay drawers');
    assert.ok(zFloating >= zDropdown, 'Floating menus must layer at or above dropdowns');
    assert.ok(zModal > zFloating, 'Modals must layer above floating menus and toolbars');
    assert.ok(zModalNested > zModal, 'Nested modals must layer above base modals');
    assert.ok(zTooltip > zModalNested, 'Tooltips must layer above modals');
    assert.ok(zToast > zTooltip, 'Toasts must layer above tooltips');

    // FloatingToolbarWindow must layer above z-30 drawers and below z-60 modals
    const floatSrc = readWorkspaceFile('src/components/editor/FloatingToolbarWindow.tsx');
    const floatZMatch = floatSrc.match(/zIndex:\s*(\d+)/);
    assert.ok(floatZMatch, 'Expected numeric zIndex in FloatingToolbarWindow');
    const floatZ = Number(floatZMatch[1]);
    assert.ok(floatZ > zDrawer && floatZ < zModal, `FloatingToolbarWindow zIndex (${floatZ}) must sit between drawers (${zDrawer}) and modals (${zModal})`);
  });
});
