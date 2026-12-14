// Run locally with Node 22: node --test tests/phase05-oauth.test.mjs
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {webcrypto, generateKeyPairSync} from 'node:crypto';
import {getTestAccessToken} from '../lib/test-oauth.js';
test('real ephemeral RSA signing, mocked Google exchange', async () => {
 const {privateKey,publicKey}=generateKeyPairSync('rsa',{modulusLength:2048});
 const raw=JSON.stringify({project_id:'tolimoli-myanmar-test',client_email:'qa@tolimoli-myanmar-test.iam.gserviceaccount.com',private_key:privateKey.export({type:'pkcs8',format:'pem'})});
 const original=globalThis.fetch;
 try {
 globalThis.fetch=async (url,opts)=>{
 assert.equal(url,'https://oauth2.googleapis.com/token');
 assert.equal(opts.redirect,'error');
 const [h,p,s]=opts.body.get('assertion').split('.');
 const claims=JSON.parse(Buffer.from(p,'base64url'));
 assert.equal(claims.aud,url);
 assert.equal(claims.exp-claims.iat,300);
 assert.equal(JSON.parse(Buffer.from(h,'base64url')).alg,'RS256');
 const key=await webcrypto.subtle.importKey('spki',publicKey.export({type:'spki',format:'der'}),{name:'RSASSA-PKCS1-v1_5',hash:'SHA-256'},false,['verify']);
 assert.equal(await webcrypto.subtle.verify('RSASSA-PKCS1-v1_5',key,Buffer.from(s,'base64url'),Buffer.from(h+'.'+p)),true);
 return new Response(JSON.stringify({access_token:'mock',token_type:'Bearer',expires_in:3600}));
 };
 assert.equal(await getTestAccessToken(raw),'mock');
 } finally {globalThis.fetch=original;}
});
