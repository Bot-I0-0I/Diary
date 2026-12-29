import test from 'node:test';
import assert from 'node:assert/strict';
import { getOfflinePrompt, parseAISuggestionJson, sanitizeAIText } from './aiHelpers';

test('sanitizeAIText strips control characters and angle brackets', () => {
  assert.equal(sanitizeAIText('  <script>calm</script>\u0000 note  '), 'scriptcalm/script note');
});

test('parseAISuggestionJson parses valid JSON and fenced JSON safely', () => {
  const res = parseAISuggestionJson('```json\n{"mood":"grateful","tags":["#Morning","Tea!",""],"summary":"A gentle start."}\n```');
  assert.ok(res);
  assert.equal(res.mood, 'grateful');
  assert.deepEqual(res.tags, ['morning', 'tea']);
  assert.equal(res.summary, 'A gentle start.');
  assert.equal(parseAISuggestionJson('not json'), null);
});

test('getOfflinePrompt returns mood-appropriate prompt consistently', () => {
  const p = getOfflinePrompt('calm', 0);
  assert.ok(p.length > 10);
});
