// Pure reconciliation for the legacy Firebase mixed-key shape. No network,
// stock updates, mutations or production writes. The sole stored ID is the
// embedded order ID, never the numeric Firebase array position.
const object=v=>v!==null&&typeof v==='object'&&!Array.isArray(v);
const validId=v=>typeof v==='string'&&v.length>0&&v.length<=180&&!/[.#$\[\]/\u0000-\u001f\u007f]/u.test(v)&&!['__proto__','constructor','prototype'].includes(v);
const stable=v=>Array.isArray(v)?v.map(stable):object(v)?Object.fromEntries(Object.keys(v).sort().map(k=>[k,stable(v[k])])):v;
const same=(a,b)=>JSON.stringify(stable(a))===JSON.stringify(stable(b));
const without=(r,keys)=>Object.fromEntries(Object.entries(r).filter(([k])=>!keys.has(k)));
const onlyStatus=new Set(['status']);
const returnMeta=new Set(['status','busLineName','stationPhone','stationAddress','voucherNo','voucherImgUrl','cancelRemark']);
const state=s=>typeof s!=='string'?'unknown':/cod settled|ငွေစာရင်းရှင်းပြီး/iu.test(s)?'settled':/returned|ပစ္စည်းငြင်းပယ်/iu.test(s)?'returned':/pending|အော်ဒါလက်ခံရရှိ/iu.test(s)?'pending':'unknown';
const numberKey=k=>/^\d+$/.test(k);
const err=(code,counts)=>({decision:'HOLD',code,counts});
function timestamp(v){
 if(typeof v==='string'&&/^\d{4}-\d{2}-\d{2}T/i.test(v)){const d=Date.parse(v);return Number.isFinite(d)?d:null;}
 if(typeof v==='number'&&Number.isSafeInteger(v)&&v>0)return v>1e11?v:v*1000;
 return null;
}
function confirmedReturn(order,updates){
 // Actual legacy update shape: keyed by ID and containing its orderId,
 // status, date and voucherNo. No stock adjustment inferred from status.
 const e=object(updates)&&Object.hasOwn(updates,order.id)?updates[order.id]:null;
 if(!object(e)||e.orderId!==order.id||e.status!==order.status||
    !Object.hasOwn(e,'voucherNo')||!Object.hasOwn(order,'voucherNo')||
    e.voucherNo!==order.voucherNo)return false;
 const a=timestamp(e.date),b=timestamp(order.date);
 return a!==null&&b!==null&&a>=b;
}
export function reconcileOrderKeys(raw,updates={}){
 const counts={rows:0,uniqueIds:0,exactCopies:0,settledStatusCopies:0,confirmedReturnedCopies:0,numericOnlyOrders:0,archivedRows:0};
 if(raw===null)return {decision:'MATCHED_READ_ONLY',counts,orders:{},archive:{},originalKeys:{},originalShape:'null',nullKeys:[]};
 if(!Array.isArray(raw)&&!object(raw))return err('invalid_order_collection',counts);
 if(Object.keys(raw).length>100000)return err('fixture_limit_exceeded',counts);
 const groups=new Map(),nullKeys=[];
 for(const [key,row] of Object.entries(raw)){
  if(row===null&&numberKey(key)){nullKeys.push(key);continue;}
  if(!object(row)||!validId(row.id)||(!numberKey(key)&&key!==row.id))return err('invalid_order_record',counts);
  counts.rows++;
  const arr=groups.get(row.id)??[];arr.push({key,row});groups.set(row.id,arr);
 }
 counts.uniqueIds=groups.size;
 const orders=new Map(),archive=new Map(),originalKeys=new Map();
 for(const [id,entries] of groups){
  const direct=entries.find(e=>e.key===id);
  let selected=direct??entries[0];
  if(!direct)counts.numericOnlyOrders++;
  if(entries.length>1){
   if(entries.every(e=>same(e.row,selected.row)))counts.exactCopies+=entries.length-1;
   else{
    const old=entries.find(e=>numberKey(e.key)&&e.key!==id);
    if(entries.length!==2||!direct||!old||state(old.row.status)!=='pending')return err('ambiguous_order_copies',counts);
    selected=direct;
    if(state(direct.row.status)==='settled'&&same(without(direct.row,onlyStatus),without(old.row,onlyStatus)))counts.settledStatusCopies++;
    else if(state(direct.row.status)==='returned'&&same(without(direct.row,returnMeta),without(old.row,returnMeta))&&
      Object.keys(old.row).every(k=>Object.hasOwn(direct.row,k))&&confirmedReturn(direct.row,updates))counts.confirmedReturnedCopies++;
    else return err('terminal_status_or_metadata_unconfirmed',counts);
   }
  }
  orders.set(id,structuredClone(selected.row));originalKeys.set(id,selected.key);
  for(const entry of entries)if(entry!==selected)archive.set(entry.key,structuredClone(entry.row));
 }
 counts.archivedRows=archive.size;
 if(orders.size+archive.size!==counts.rows)return err('count_mismatch',counts);
 return {decision:'MATCHED_READ_ONLY',counts,orders:Object.fromEntries(orders),archive:Object.fromEntries(archive),originalKeys:Object.fromEntries(originalKeys),originalShape:Array.isArray(raw)?'array':'object',originalLength:Array.isArray(raw)?raw.length:null,nullKeys};
}
export function restoreOrderKeys(plan){
 if(plan?.decision!=='MATCHED_READ_ONLY')throw Error('plan_not_confirmed');
 if(plan.originalShape==='null')return null;
 const restored=new Map(Object.entries(plan.archive));
 for(const key of plan.nullKeys??[]){if(restored.has(key))throw Error('archive_conflict');restored.set(key,null);}
 for(const [id,row] of Object.entries(plan.orders)){
  const key=plan.originalKeys[id];if(typeof key!=='string'||restored.has(key))throw Error('archive_conflict');
  restored.set(key,structuredClone(row));
 }
 if(plan.originalShape==='array'){
  const arr=new Array(plan.originalLength);
  for(const [key,value] of restored){if(!numberKey(key)||Number(key)>=arr.length)throw Error('archive_conflict');arr[Number(key)]=value;}
  return arr;
 }
 return Object.fromEntries(restored);
}
