const { test } = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const path = require('node:path');

const script = fs.readFileSync(path.join(__dirname, 'index.html'), 'utf8').split('<script>')[1].split('</script>')[0];

function openDesk() {
  const el = () => ({
    value: '', textContent: '', children: [], dataset: {},
    append(child) { this.children.push(child); },
    replaceChildren() { this.children = []; },
    focus() {},
  });
  const ids = Object.fromEntries('input form replay approve count holds approvals review log'.split(' ').map(id => [id, el()]));
  const examples = Object.fromEntries(['delay', 'unknown', 'conflict'].map(key => [key, Object.assign(el(), { dataset: { example: key } })]));
  vm.runInNewContext(script, {
    document: {
      createElement: el,
      getElementById: id => ids[id],
      querySelectorAll: () => Object.values(examples),
    },
  });
  const submit = () => ids.form.onsubmit({ preventDefault() {} });
  return { ids, examples, submit };
}

test('approved draft can be replayed without a new record or a second approval', () => {
  const { ids, submit } = openDesk();
  submit();
  assert.equal(ids.approve.disabled, false);
  assert.ok(ids.review.children.some(el => el.textContent.includes('16:30 PT')));
  ids.approve.onclick();
  ids.replay.onclick();
  ids.approve.onclick();
  assert.equal(ids.count.textContent, 1);
  assert.equal(ids.approvals.textContent, 1);
  assert.equal(ids.approve.disabled, true);
  assert.ok(ids.review.children.some(el => el.textContent.includes('Duplicate ignored')));
  assert.ok(ids.review.children.some(el => el.textContent === 'Approved · not sent'));
});

test('missing or conflicting ETAs cannot create a customer draft', () => {
  const { ids, examples, submit } = openDesk();
  for (const name of ['unknown', 'conflict']) {
    examples[name].onclick();
    submit();
    assert.equal(ids.approve.disabled, true);
    assert.ok(!ids.review.children.some(el => el.textContent === 'Customer draft'));
    ids.approve.onclick();
  }
  assert.equal(ids.holds.textContent, 2);
  assert.equal(ids.approvals.textContent, 0);
});

test('an otherwise confirmed ETA for a different load is blocked', () => {
  const { ids, submit } = openDesk();
  ids.input.value = 'VB-1234: Running late. Confirmed ETA 16:30 PT.';
  submit();
  assert.equal(ids.approve.disabled, true);
  assert.equal(ids.holds.textContent, 1);
  assert.ok(ids.review.children.some(el => el.textContent.includes('load ID')));
});
