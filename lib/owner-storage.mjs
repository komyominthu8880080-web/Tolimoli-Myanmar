const seed=()=>[
  {id:'QA-DASH-01',status:'pending',payment:'prepaid',amount:28000,cod:'none'},
  {id:'QA-DASH-02',status:'packed',payment:'cod',amount:45000,cod:'unsettled'},
  {id:'QA-DASH-03',status:'delivered',payment:'cod',amount:71000,cod:'unsettled'}
];
const readSQL='SELECT seq, order_id, action, at_ms, actor_uid FROM tlm_owner_qa_events ORDER BY seq LIMIT 6';
const insertSQL='INSERT INTO tlm_owner_qa_events (seq,order_id,action,actor_uid,at_ms) VALUES (?,?,?,?,?) ON CONFLICT(seq) DO NOTHING';
function snapshot(row){return {status:row.status,cod:row.cod}}
function transition(row,action){
  if(!row)return false;
  if(action==='pack'&&row.status==='pending')row.status='packed';
  else if(action==='deliver'&&row.status==='packed')row.status='delivered';
  else if(action==='settle'&&row.status==='delivered'&&row.payment==='cod'&&row.cod==='unsettled')row.cod='settled';
  else return false;
  return true;
}
async function read(db,ownerUid){
  const rows=(await db.prepare(readSQL).all()).results, orders=seed(), events=[];
  if(!Array.isArray(rows)||rows.length>5)throw Error('invalid log');
  for(const entry of rows){
    const order=orders.find(x=>x.id===entry.order_id);
    if(!order||entry.seq!==events.length+1||!Number.isSafeInteger(entry.at_ms)||entry.at_ms<=0)throw Error('invalid event');
    const before=snapshot(order);
    if(!transition(order,entry.action))throw Error('invalid transition');
    events.push({id:order.id,at:entry.at_ms,actor:entry.actor_uid===ownerUid?'owner':'staff',before,after:snapshot(order)});
  }
  return {ok:true,role:'owner',mode:'test-only',orders,events,revision:rows.length};
}
function visible(state,role){
  if(role==='owner')return state;
  return {ok:true,role:'staff',mode:'test-only',
    orders:state.orders.filter(x=>x.status==='pending').map(({id,status})=>({id,status})),
    events:[],revision:0};
}
export async function storageResult({db,actorUid,ownerUid,role,action,now}){
  if(role!=='owner'&&role!=='staff')return {status:403,body:{ok:false}};
  if(role==='staff'&&action?.type&&action.type!=='pack')return {status:403,body:{ok:false,reason:'role-denied'}};
  if(!db||typeof db.prepare!=='function')return {status:503,body:{ok:false,reason:'storage-unavailable'}};
  try{
    const marker=await db.prepare('SELECT scope FROM tlm_owner_qa_scope WHERE id=1').first('scope');
    if(marker!=='tolimoli-owner-preview-v1')throw Error('wrong store');
    const current=await read(db,ownerUid);
    if(!action)return {status:200,body:visible(current,role)};
    if((role==='owner'&&action.revision!==current.revision) || !transition(current.orders.find(x=>x.id===action.id),action.type))
      return {status:409,body:{ok:false,reason:'refresh-required'}};
    const result=await db.prepare(insertSQL).bind(current.revision+1,action.id,action.type,actorUid,now).run();
    if(!result.success)throw Error('insert not confirmed');
    if(result.meta?.changes===0)return {status:409,body:{ok:false,reason:'refresh-required'}};
    if(result.meta?.changes!==1)throw Error('insert not confirmed');
    return {status:200,body:visible(await read(db,ownerUid),role)};
  }catch{return {status:503,body:{ok:false,reason:'storage-unavailable'}}}
}
