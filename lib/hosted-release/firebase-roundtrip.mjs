// Fixed synthetic Firebase-to-D1 cutover rehearsal, not a production importer.
export const firebaseTestSnapshot={
 fixture_marker:'SYNTHETIC_QA_ONLY',snapshot_cutoff:4,
 orders:{'QA-OLD-COD':{total_ks:15000,status:'sent'},'QA-NEW-WALLET':{total_ks:36670,status:'cancelled'},'QA-NEW-COD':{total_ks:12000,status:'pending'}},
 stock:{'QA-LOTION':{qty:23,version:4}},wallet:{opening_ks:2000,balance_ks:2000,debit_ks:2000,refund_ks:2000},
 coupon_uses:{'QA-NEW-WALLET':'QA-PROMO10'}
};
const extra='QA-POST-CUTOVER-COD';
const expectedRollback={
 ...firebaseTestSnapshot,snapshot_cutoff:5,
 orders:{...firebaseTestSnapshot.orders,[extra]:{total_ks:15000,status:'pending'}},
 stock:{'QA-LOTION':{qty:22,version:5}}
};
const keys=o=>Object.keys(o).sort();
function equal(a,b){
 if(a===b)return true;
 if(!a||!b||typeof a!=='object'||typeof b!=='object'||Array.isArray(a)||Array.isArray(b))return false;
 const x=keys(a),y=keys(b);
 return x.length===y.length&&x.every((k,i)=>k===y[i]&&equal(a[k],b[k]));
}
const ddl=[
 "CREATE TABLE mqa2_meta(id INTEGER PRIMARY KEY CHECK(id=1), marker TEXT NOT NULL, cutoff INTEGER NOT NULL)",
 "CREATE TABLE mqa2_orders(id TEXT PRIMARY KEY, total_ks INTEGER NOT NULL CHECK(total_ks>=0),status TEXT NOT NULL)",
 "CREATE TABLE mqa2_stock(sku TEXT PRIMARY KEY,qty INTEGER NOT NULL CHECK(qty>=0),version INTEGER NOT NULL)",
 "CREATE TABLE mqa2_wallet(id INTEGER PRIMARY KEY CHECK(id=1), opening_ks INTEGER,balance_ks INTEGER,debit_ks INTEGER,refund_ks INTEGER)",
 "CREATE TABLE mqa2_coupons(order_id TEXT PRIMARY KEY,code TEXT NOT NULL,FOREIGN KEY(order_id) REFERENCES mqa2_orders(id))",
 "CREATE TRIGGER mqa2_post_checkout AFTER INSERT ON mqa2_orders WHEN NEW.id='QA-POST-CUTOVER-COD' BEGIN "+
  "UPDATE mqa2_stock SET qty=qty-1,version=version+1 WHERE sku='QA-LOTION' AND qty=23 AND version=4; "+
  "SELECT CASE WHEN changes()<>1 THEN RAISE(ABORT,'stock_guard') END; "+
  "UPDATE mqa2_meta SET cutoff=5 WHERE id=1 AND cutoff=4; "+
  "SELECT CASE WHEN changes()<>1 THEN RAISE(ABORT,'cutoff_guard') END; END;"
];
const select=[
 'SELECT marker,cutoff FROM mqa2_meta WHERE id=1',
 'SELECT id,total_ks,status FROM mqa2_orders ORDER BY id',
 'SELECT sku,qty,version FROM mqa2_stock',
 'SELECT opening_ks,balance_ks,debit_ks,refund_ks FROM mqa2_wallet WHERE id=1',
 'SELECT order_id,code FROM mqa2_coupons'
];
async function snapshot(db){
 const r=await db.batch(select.map(q=>db.prepare(q)));
 if(r.length!==select.length||r.some(x=>!x.success)||r[0].results.length!==1||r[3].results.length!==1)throw Error('snapshot_unconfirmed');
 return {fixture_marker:r[0].results[0].marker,snapshot_cutoff:r[0].results[0].cutoff,
  orders:Object.fromEntries(r[1].results.map(({id,...row})=>[id,row])),
  stock:Object.fromEntries(r[2].results.map(({sku,...row})=>[sku,row])),
  wallet:r[3].results[0],coupon_uses:Object.fromEntries(r[4].results.map(x=>[x.order_id,x.code]))};
}
export async function firebaseRoundtrip({db,actor,stage,source}){
 const out=(status,body)=>({status,body:{ok:status===200,stage,...body}});
 if(actor?.role!=='owner')return out(403,{code:'owner_required'});
 if(!['import','checkout','rollback'].includes(stage))return out(400,{code:'invalid_stage'});
 if(stage==='import'&&!equal(source,firebaseTestSnapshot))return out(409,{code:'source_snapshot_does_not_match'});
 try{
  const marker=(await db.prepare('SELECT marker FROM tlm_stock_scope LIMIT 2').all()).results;
  if(marker.length!==1||marker[0].marker!=='tolimoli-stock-qa-v1')return out(503,{code:'wrong_preview_binding'});
  if(stage==='import'){
   let existing;
   try{existing=await snapshot(db);}catch{}
   if(!existing){
    const stock=source.stock['QA-LOTION'],w=source.wallet;
    const statements=[...ddl.map(q=>db.prepare(q)),
     db.prepare('INSERT INTO mqa2_meta VALUES (1,?,?)').bind(source.fixture_marker,source.snapshot_cutoff),
     ...Object.entries(source.orders).map(([id,v])=>db.prepare('INSERT INTO mqa2_orders VALUES (?,?,?)').bind(id,v.total_ks,v.status)),
     db.prepare('INSERT INTO mqa2_stock VALUES (?,?,?)').bind('QA-LOTION',stock.qty,stock.version),
     db.prepare('INSERT INTO mqa2_wallet VALUES (1,?,?,?,?)').bind(w.opening_ks,w.balance_ks,w.debit_ks,w.refund_ks),
     db.prepare('INSERT INTO mqa2_coupons VALUES (?,?)').bind('QA-NEW-WALLET',source.coupon_uses['QA-NEW-WALLET'])];
    try{await db.batch(statements);}catch{/* A parallel import may have finished; verify exact state below. */}
    existing=await snapshot(db);
   }
   if(!equal(existing,source)&&!equal(existing,expectedRollback))return out(409,{code:'existing_state_mismatch'});
   return out(200,{cutoff:existing.snapshot_cutoff,orders:Object.keys(existing.orders).length});
  }
  const before=await snapshot(db);
  if(stage==='checkout'){
   if(!equal(before,firebaseTestSnapshot)&&!equal(before,expectedRollback))return out(409,{code:'base_mismatch'});
   const rows=await db.batch([db.prepare("INSERT INTO mqa2_orders VALUES (?,15000,'pending') ON CONFLICT(id) DO NOTHING").bind(extra)]);
   if(!rows[0]?.success)return out(503,{code:'checkout_unconfirmed'});
   if(!equal(await snapshot(db),expectedRollback))return out(409,{code:'checkout_reconciliation_failed'});
   return out(200,{orderId:extra,replayed:rows[0].meta.changes===0});
  }
  if(!equal(before,expectedRollback))return out(409,{code:'rollback_reconciliation_failed'});
  return out(200,{snapshot:before});
 }catch{return out(503,{code:'roundtrip_not_confirmed'});}
}
