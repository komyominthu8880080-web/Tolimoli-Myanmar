import test from 'node:test';import assert from 'node:assert/strict';import {readFile} from 'node:fs/promises';import {profile} from '../original/profile.mjs';
const read=p=>readFile(new URL('../'+p,import.meta.url),'utf8');
test('one buyer runtime and one owner runtime; no duplicate HTML IDs, inline handlers or legacy scripts',async()=>{
 const [root,original,admin]=await Promise.all(['index.html','original/index.html','admin/index.html'].map(read));assert.equal(root,original);
 for(const [html,expected] of [[root,['/original/runtime.mjs']],[original,['/original/runtime.mjs']],[admin,['/admin/install.mjs','/original/admin-runtime.mjs']]]){
 const ids=[...html.matchAll(/\bid="([^"]+)"/g)].map(m=>m[1]);assert.equal(ids.length,new Set(ids).size);
 const scripts=[...html.matchAll(/<script\b[^>]*\bsrc="([^"]+)"/g)].map(m=>m[1]);assert.deepEqual(scripts,expected);assert.equal((html.match(/<script\b/g)||[]).length,expected.length);
 assert.doesNotMatch(html,/<[^>]+\son(?:click|change|load|submit|error|input|keydown|keyup)\s*=/i);
 }
 const installer=await read('admin/install.mjs');assert.doesNotMatch(installer,/\b(?:fetch|XMLHttpRequest|localStorage|sessionStorage|indexedDB|setInterval|import)\b|\/api\//);assert.match(installer,/serviceWorker\.register\('\/admin\/sw\.js',\{scope:'\/admin\/'/);
 assert.equal(profile.googleAuth.enabled,false);assert.equal(profile.community,undefined);assert.equal(profile.promotionPreview,undefined);
});
test('UI preserves original forbidden topology guard and sends no stock counts for metadata-only edits',async()=>{
 const s=await read('client/existing-product-ui.mjs');
 assert.ok(s.includes("if(addColors.length){if(editing.rows.some(r=>!r.variantKey)||addColors.some(c=>editing.rows.some(r=>r.variantKey===c)))throw Error('variant_topology_requires_separate_review');"));
 assert.ok(s.includes("fields:change,counts:[]"));assert.ok(s.includes("notice(topologyMessage(),{inlineOnly:true})"));assert.ok(s.includes("onNotice?.(inlineOnly?'':x)"));
});
