import test from 'node:test';
import assert from 'node:assert/strict';

test('the real app boots and live case searching works without a server', async () => {
  const handlers = {};
  const app = {
    innerHTML: '',
    addEventListener(type, callback) { handlers[type] = callback; },
    querySelectorAll() { return []; },
    querySelector() { return null; },
  };
  const grid = { innerHTML: '' };
  const count = { textContent: '' };
  globalThis.document = {
    getElementById(id) {
      if (id==='app') return app;
      if (id==='library-grid') return grid;
      if (id==='library-count') return count;
      return null;
    },
  };
  globalThis.localStorage = { getItem() { return null; }, setItem() {} };
  globalThis.window = {
    matchMedia() { return { matches:true }; }, // honour reduced motion
    addEventListener() {},
    scrollTo() {},
  };
  globalThis.location = { search:'', href:'https://example.test/sql-casebook/' };
  globalThis.history = { replaceState() {} };

  await import('../src/main.js');
  assert.match(app.innerHTML,/Your first clue is waiting/);
  assert.match(app.innerHTML,/id="case-search"/);
  assert.match(app.innerHTML,/class="progress-portal/);
  assert.match(app.innerHTML,/data-action="open-palette"/);
  assert.match(app.innerHTML,/missing-library-books/);

  assert.equal(typeof handlers.input,'function');
  handlers.input({target:{id:'case-search',value:'invoice'}});
  assert.ok(count.textContent.match(/\d+ CASES? FOUND/));
  assert.ok(grid.innerHTML.includes('case-card'), 'live filtering should render matching case cards');

  handlers.input({target:{id:'case-search',value:'xxxx-nonexistent-case-yyyy'}});
  assert.equal(count.textContent,'0 CASES FOUND');
  assert.match(grid.innerHTML,/No matching case files/);
});
