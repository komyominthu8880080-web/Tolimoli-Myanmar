import {bootstrapStatements} from './bootstrap-statements.mjs';
const SCOPE='tolimoli-stock-test-20261222-dedicated-v1';
const DBID='f2613dde-8420-423c-afdb-843c2016b5fa';
const fail=(status,code)=>({status,body:{success:false,code}});
export async function bootstrapStock({db,env,actor,input}){
 if(actor?.role!=='owner'||env.STOCK_TEST_BOOTSTRAP!=='allow-once-20261222'||env.STOCK_TEST_DATABASE_ID!==DBID||
    !input||Object.keys(input).length!==1||input.type!=='bootstrap')return fail(403,'bootstrap_not_allowed');
 try{
  const objects=(await db.prepare("SELECT name FROM sqlite_master WHERE name NOT LIKE 'sqlite_%' AND name<>'_cf_KV'").all()).results;
  if(objects.some(x=>x.name==='isolated_host_scope'))return fail(409,'already_bootstrapped');
  const progress=objects.some(x=>x.name==='stock_test_boot_steps');
  if(!progress){
   // Refuse to write a single byte into any database that is not empty.
   if(objects.length!==0)return fail(409,'database_not_empty');
   const result=await db.batch([
    db.prepare('CREATE TABLE stock_test_boot_steps(stage INTEGER PRIMARY KEY,marker TEXT NOT NULL)'),
    ...bootstrapStatements[0].map(x=>db.prepare(x)),
    db.prepare('INSERT INTO stock_test_boot_steps VALUES(?,?)').bind(1,SCOPE)
   ]);
   if(result.some(x=>!x.success))return fail(503,'bootstrap_not_confirmed');
   return {status:200,body:{success:true,stage:1,total:bootstrapStatements.length}};
  }
  const done=(await db.prepare('SELECT stage,marker FROM stock_test_boot_steps ORDER BY stage').all()).results;
  if(done.length<1||done.length>=bootstrapStatements.length||done.some((x,i)=>x.stage!==i+1||x.marker!==SCOPE))return fail(409,'bootstrap_scope_mismatch');
  const next=done.length;
  const plan=[...bootstrapStatements[next].map(x=>db.prepare(x)),db.prepare('INSERT INTO stock_test_boot_steps VALUES(?,?)').bind(next+1,SCOPE)];
  const result=await db.batch(plan);
  if(result.some(x=>!x.success))return fail(503,'bootstrap_not_confirmed');
  return {status:200,body:{success:true,stage:next+1,total:bootstrapStatements.length}};
 }catch{return fail(503,'bootstrap_not_confirmed');}
}
