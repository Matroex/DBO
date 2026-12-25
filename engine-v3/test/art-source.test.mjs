import assert from 'node:assert/strict';
import test from 'node:test';
import {once} from 'node:events';
import {makeServer} from '../src/server.mjs';
import {artSource} from '../src/client/item-categories.mjs';

// Podmieniona grafika pod tą samą nazwą musi dostać nowy adres, inaczej przeglądarka pokazuje starą.
test('replaced item art gets a versioned URL', () => {
  assert.equal(artSource('assets/items/pvp-myth-cell-zbroja.png'), '/engine-art/items/pvp-myth-cell-zbroja.png?v=2');
  assert.equal(artSource('assets/items/magiczna-chmurka.png'), '/engine-art/items/magiczna-chmurka.png?v=2');
  assert.equal(artSource('assets/items/senzu-bean-bag.png'), '/engine-art/items/senzu-bean-bag.png');
});

// Dwukratkowa mityczna zbroja nie miała ramki: brakowało adresu grafiki na liście serwera.
test('the server serves both mythic item frames', async () => {
  const server = makeServer({pool: {query: async () => ({rows: []})}, adminEditors: true}).listen(0, '127.0.0.1');
  await once(server, 'listening');
  try {
    for (const name of ['filigran-5.png', 'filigran-5-tall.png']) {
      const response = await fetch('http://127.0.0.1:' + server.address().port + '/engine-art/ui/' + name);
      await response.arrayBuffer();
      assert.equal(response.status, 200, name);
    }
  } finally { await new Promise(resolve => server.close(resolve)); }
});
