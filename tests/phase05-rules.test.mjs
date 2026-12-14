// Run only against local RTDB emulator, never a cloud project.
import {test} from 'node:test';
import {readFileSync} from 'node:fs';
import {initializeTestEnvironment,assertFails,assertSucceeds} from '@firebase/rules-unit-testing';
import {ref,get,set} from 'firebase/database';
test('QA ownership and client write denial',async()=>{
 const endpoint=process.env.FIREBASE_DATABASE_EMULATOR_HOST;
 if(endpoint!=='127.0.0.1:9000')throw Error('Local emulator required');
 const env=await initializeTestEnvironment({projectId:'demo-tolimoli-qa',database:{host:'127.0.0.1',port:9000,rules:readFileSync(new URL('./fixtures/test-database.rules.json',import.meta.url),'utf8')}});
 try{
 await env.withSecurityRulesDisabled(async ctx=>set(ref(ctx.database(),'shop_orders/qa-order'),{ownerUid:'qa-a',total:100}));
 const a=env.authenticatedContext('qa-a',{qa:true}).database();
 const b=env.authenticatedContext('qa-b',{qa:true}).database();
 const admin=env.authenticatedContext('qa-admin',{qa:true,admin:true}).database();
 const guest=env.unauthenticatedContext().database();
 const ordinary=env.authenticatedContext('qa-a').database();
 await assertSucceeds(get(ref(a,'shop_orders/qa-order')));
 await assertFails(get(ref(b,'shop_orders/qa-order')));
 await assertSucceeds(get(ref(admin,'shop_orders/qa-order')));
 await assertFails(get(ref(guest,'shop_orders/qa-order')));
 await assertFails(get(ref(ordinary,'shop_orders/qa-order')));
 await assertFails(get(ref(a,'shop_orders')));
 await assertFails(set(ref(a,'shop_orders/qa-order/total'),0));
 await assertFails(set(ref(admin,'shop_orders/qa-order/total'),0));
 await env.withSecurityRulesDisabled(async ctx=>set(ref(ctx.database(),'paymentAudit/QA1'),{actor:'qa-admin',amount:5000}));
 await assertSucceeds(get(ref(admin,'paymentAudit/QA1')));
 for(const db of [a,b,guest,ordinary])await assertFails(get(ref(db,'paymentAudit/QA1')));
 for(const db of [a,b,guest,ordinary,admin]){
   await assertFails(set(ref(db,'paymentAudit/QA1'),null));
   await assertFails(set(ref(db,'paymentAudit/QA1/amount'),0));
   await assertFails(set(ref(db,'paymentAudit/QA2'),{actor:'fake'}));
 }
 for(const root of ['support_chats','chat_messages','shop_members','customer_points_adjustments']){
   await env.withSecurityRulesDisabled(async ctx=>set(ref(ctx.database(),root+'/QA1'),{ownerUid:'qa-a',text:'synthetic'}));
   await assertSucceeds(get(ref(a,root+'/QA1')));
   await assertSucceeds(get(ref(admin,root+'/QA1')));
   for(const db of [b,guest,ordinary])await assertFails(get(ref(db,root+'/QA1')));
   await assertFails(get(ref(a,root)));
   for(const db of [a,b,admin,guest,ordinary]){
     await assertFails(set(ref(db,root+'/QA1/ownerUid'),'qa-b'));
     await assertFails(set(ref(db,root+'/QA1'),null));
     await assertFails(set(ref(db,root+'/QA2'),{ownerUid:'qa-a'}));
   }
 }
 }finally{await env.cleanup();}
});
