import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';
import { validateEnvironment, TEST_DB } from '../lib/environment.js';

test('preview requires exact HTTPS host', () => {
  const env = { APP_ENV:'preview', FIREBASE_DB_URL:TEST_DB, TEST_FIREBASE_SERVICE_ACCOUNT:'mock', TEST_ADMIN_PIN:'mock', PREVIEW_ALLOWED_HOSTS:'qa.example.test' };
  for (const url of ['https://qa.example.test.evil.test','http://qa.example.test','https://other.example.test']) {
    assert.equal(validateEnvironment(new Request(url),env),null);
  }
  assert.ok(validateEnvironment(new Request('https://qa.example.test'),env));
  assert.equal(validateEnvironment(new Request('https://qa.example.test'),{...env,PREVIEW_ALLOWED_HOSTS:''}),null);
  assert.equal(validateEnvironment(new Request('https://qa.example.test'),env,true),null);
});

test('preview worker deletes only Tolimoli caches and unregisters', async () => {
  const handlers = {};
  const deleted = [];
  let unregistered = 0;
  const source = await readFile(new URL('../sw.js',import.meta.url),'utf8');
  vm.runInNewContext(source,{
    self:{location:{hostname:'qa.example.test'},addEventListener:(name,fn)=>handlers[name]=fn,registration:{unregister:async()=>{unregistered++;}}},
    caches:{keys:async()=>['tolimoli-static-old','tolimoli-dynamic-old','other-app'],delete:async key=>deleted.push(key)}
  });
  let pending;
  handlers.activate({waitUntil:p=>pending=p});
  await pending;
  assert.deepEqual(deleted,['tolimoli-static-old','tolimoli-dynamic-old']);
  assert.equal(unregistered,1);
  assert.equal(handlers.fetch,undefined);
});

test('all routes are covered by middleware configuration', async () => {
  const routes=JSON.parse(await readFile(new URL('../_routes.json',import.meta.url),'utf8'));
  assert.deepEqual(routes.include,['/*']);
  assert.deepEqual(routes.exclude,[]);
});
