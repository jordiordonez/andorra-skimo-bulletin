import { test } from 'node:test';
import assert from 'node:assert/strict';
import { bulletinStatus, hasRating } from '../src/utils/bulletinStatus.js';
import { parseCSV, loadRatingsCSV, getAllData } from '../src/utils/dataLoader.js';

const bulletin = { metadata: { data_elaboracio: '10/12/2026 16:32', valid_fins: '12/12/2026' }, zones: { zona_nord: { nivell_perill: 2 } } };
test('validity uses Andorra calendar and rejects missing/invalid dates', () => {
  assert.equal(bulletinStatus(bulletin, new Date('2026-12-12T22:59Z')).current, true);
  assert.equal(bulletinStatus(bulletin, new Date('2026-12-12T23:00Z')).current, false);
  assert.equal(bulletinStatus(null).current, false);
  assert.equal(bulletinStatus({ metadata: { valid_fins: '31/02/2026' } }).current, false);
});
test('unknown ratings differ from a real zero', () => {
  for (const value of [null, undefined, '', 'oops']) assert.equal(hasRating(value), false);
  assert.equal(hasRating(0), true);
});
test('CSV parses BOM, quoted delimiters, escaped quotes and line breaks', () => {
  assert.deepEqual(parseCSV('\uFEFFid;name\r\n0;"Route; A"\r\n1;"A ""quote""\nB"\r\n', ';'), [
    { id: '0', name: 'Route; A' }, { id: '1', name: 'A "quote"\nB' },
  ]);
  assert.throws(() => parseCSV('id,name\n0,"broken'));
});
test('legacy loader requests only the CSV for the bulletin date', async (t) => {
  const urls = [];
  t.mock.method(globalThis, 'fetch', async url => {
    urls.push(url);
    return new Response('route_index_global,rating_final,estrelles\n0,2,3');
  });
  assert.equal((await loadRatingsCSV(bulletin)).sourceDate, '10/12/2026');
  assert.equal(urls.length, 1);
  assert.match(urls[0], /^\.\/data\/butlleti_2026_12_10.csv/);
});
test('expired snapshots suppress ratings without losing the route catalogue', async (t) => {
  t.mock.method(console, 'error', () => {});
  t.mock.method(console, 'warn', () => {});
  t.mock.method(console, 'log', () => {});
  const expired = { ...bulletin, metadata: { ...bulletin.metadata, valid_fins: '01/01/2000' } };
  t.mock.method(globalThis, 'fetch', async url => {
    if (url.includes('latest.json')) return Response.json({ schema_version: 2, bulletin: expired,
      ratings: [{ route_index_global: 0, rating_final: 4, rating_perill: 4, seguretat: 'normal', neu: 'ben_nevada', estrelles: 4 }], source_date: '10/12/2026' });
    if (url.includes('routes.csv')) return new Response('route_index_global;name;zona_meteo\n0;Example;zona_nord');
    return new Response('', { status: 503 });
  });
  const data = await getAllData();
  assert.equal(data.routes[0].route_name, 'Example');
  assert.equal(data.routes[0].ratings_available, false);
  assert.equal(data.routes[0].rating_final, null);
  assert.equal(data.routes[0].estrelles, null);
  assert.equal(data.routes[0].seguretat, null);
});
test('snapshots from the retired 0-5 index are not shown as ratings', async (t) => {
  for (const method of ['error', 'warn', 'log']) t.mock.method(console, method, () => {});
  t.mock.method(globalThis, 'fetch', async url => {
    if (url.includes('latest.json')) return Response.json({ schema_version: 1,
      bulletin: { metadata: { data_elaboracio: '10/12/2026 16:32', valid_fins: '12/12/2099' }, zones: { zona_nord: { nivell_perill: 2 } } },
      ratings: [{ route_index_global: 0, rating_final: 3, rating_perill: 3 }], source_date: '10/12/2026' });
    if (url.includes('routes.csv')) return new Response('route_index_global;name;zona_meteo\n0;Example;zona_nord');
    return new Response('', { status: 503 });
  });
  const data = await getAllData();
  assert.equal(data.routes[0].route_name, 'Example');
  assert.equal(data.routes[0].ratings_available, false);
});
test('current data distinguishes known danger from missing danger', async (t) => {
  for (const method of ['error', 'warn', 'log']) t.mock.method(console, method, () => {});
  let level = 2;
  t.mock.method(globalThis, 'fetch', async url => {
    if (url.includes('latest.json')) return Response.json({ schema_version: 2,
      bulletin: { metadata: { data_elaboracio: '10/12/2026 16:32', valid_fins: '12/12/2099' }, zones: { zona_nord: { nivell_perill: level } } },
      ratings: [{ route_index_global: 0, rating_final: 3, rating_perill: 3, seguretat: 'normal', neu: 'suficient', estrelles: 3 }], source_date: '10/12/2026' });
    if (url.includes('routes.csv')) return new Response('route_index_global;name;zona_meteo\n0;Example;zona_nord');
    return new Response('', { status: 503 });
  });
  const current = (await getAllData()).routes[0];
  assert.equal(current.ratings_available, true);
  assert.equal(current.estrelles, 3);
  level = null;
  const data = await getAllData();
  assert.equal(data.routes[0].ratings_available, false);
  assert.equal(data.routes[0].rating_final, null);
});
