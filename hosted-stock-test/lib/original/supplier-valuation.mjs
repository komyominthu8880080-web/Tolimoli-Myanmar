// Owner-only, single snapshot from the authoritative sellable-stock ledger.
// Alternative supplier labels do not establish which supplier owns each unit.
const money=n=>typeof n==='number'&&Number.isSafeInteger(n)&&n>=0;
const add=(a,b)=>{const n=a+b;if(!Number.isSafeInteger(n))throw Error('valuation_overflow');return n;};
const mult=(a,b)=>{const n=a*b;if(!Number.isSafeInteger(n))throw Error('valuation_overflow');return n;};
const empty=()=>({items:0,units:0,knownCost:0,knownRetail:0,knownProfit:0,unknownCostUnits:0,unknownRetailUnits:0,unknownProfitUnits:0});
function labels(p){
 const value=p.suppliers??p.supplier??p.shops??p.shop??[];
 const arr=Array.isArray(value)?value:typeof value==='string'?value.split(/[,|/]+/):null;
 if(!arr||arr.some(x=>typeof x!=='string'||x.length>120))throw Error('supplier_review');
 return [...new Set(arr.map(s=>s.trim()).filter(Boolean))].sort();
}
function addLine(target,qty,cost,retail){
 target.items=add(target.items,1);target.units=add(target.units,qty);
 if(money(cost))target.knownCost=add(target.knownCost,mult(cost,qty));else target.unknownCostUnits=add(target.unknownCostUnits,qty);
 if(money(retail))target.knownRetail=add(target.knownRetail,mult(retail,qty));else target.unknownRetailUnits=add(target.unknownRetailUnits,qty);
 if(money(cost)&&money(retail))target.knownProfit=add(target.knownProfit,mult(retail-cost,qty));else target.unknownProfitUnits=add(target.unknownProfitUnits,qty);
}
export function supplierValuation(rows){
 const groups=new Map(),total=empty(),products=new Set();
 for(const r of rows){
  const p=JSON.parse(r.body);if(typeof r.key!=='string'||p.id!==r.key||products.has(r.key))throw Error('catalog_mapping_required');products.add(r.key);
  if(p.stockArchived===true||p.stockArchived===1)continue;
  if(!money(r.qty)||!money(r.lines)||r.lines<1)throw Error('stock_mapping_required');
  const sup=labels(p),kind=sup.length===0?'unassigned':sup.length===1?'single':'multiple',key=JSON.stringify([kind,...sup]);
  if(!groups.has(key))groups.set(key,{kind,labels:sup,...empty()});
  addLine(total,r.qty,p.cost,p.price);addLine(groups.get(key),r.qty,p.cost,p.price);
 }
 return {total,groups:[...groups.values()].sort((a,b)=>b.knownCost-a.knownCost)};
}
export async function readSupplierValuation(db){
 // One statement prevents mixed versions across paginated catalog reads.
 const r=await db.prepare("SELECT d.key,d.body,COUNT(s.product_id) lines,SUM(s.qty) qty FROM bo_documents d LEFT JOIN bo_stock s ON s.product_id=d.key WHERE d.kind='product' GROUP BY d.key,d.body ORDER BY d.key LIMIT 10001").all();
 if(r.results.length>10000)throw Error('valuation_page_limit');
 return supplierValuation(r.results);
}
