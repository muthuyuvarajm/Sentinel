import test from 'node:test';
import assert from 'node:assert/strict';
import { matchVoiceCommands, resolveTopVoiceCommand } from './voiceCommandParser';

test('resolveTopVoiceCommand accurately matches natural language navigation and incident phrases', () => {
  assert.equal(resolveTopVoiceCommand('run a breach drill')?.item.id, 'modal:breach_drill');
  assert.equal(resolveTopVoiceCommand('open the log vault')?.item.id, 'nav:vault');
  assert.equal(resolveTopVoiceCommand('show critical alerts')?.item.id, 'filter:severity_critical');
  assert.equal(resolveTopVoiceCommand('switch to dark mode')?.item.id, 'action:set_dark_theme');
  assert.equal(resolveTopVoiceCommand('open honey traps')?.item.id, 'nav:honey_traps');
  assert.equal(resolveTopVoiceCommand('ask security analyst')?.item.id, 'modal:security_chat');
});

test('matchVoiceCommands respects portal context when outside admin portal', () => {
  const outsideMatches = matchVoiceCommands('breach drill', { isInAdminPortal: false });
  assert.equal(outsideMatches.some((m) => m.item.id === 'modal:breach_drill'), false);

  const themeMatch = resolveTopVoiceCommand('dark mode', { isInAdminPortal: false });
  assert.equal(themeMatch?.item.id, 'action:set_dark_theme');
});

test('resolveTopVoiceCommand returns null for unrecognized gibberish', () => {
  assert.equal(resolveTopVoiceCommand('zxqvplm nonexistent phrase 12345'), null);
});
