// Lexical reject for the exact existing JSON reference predicate. Only used
// by a dormant general-color candidate; V1 SQL and installed objects unchanged.
// If a valid JSON TEXT contains no escapes and neither ASCII target occurs,
// no decoded text value or key can contain that target. Otherwise always run
// the original json_tree predicate, including malformed/NULL/non-text inputs.
const reference=a=>"EXISTS(SELECT 1 FROM json_tree("+a+") j WHERE (j.type='text' AND lower(trim(j.atom)) IN (lower(t.pid),lower(t.sku))) OR (j.type='text' AND lower(j.key) IN ('cartkey','cart_key') AND (instr(lower(j.atom),lower(t.pid)||'_')>0 OR instr(lower(j.atom),lower(t.sku)||'_')>0)) OR (typeof(j.key)='text' AND (instr(lower(j.key),lower(t.pid))>0 OR instr(lower(j.key),lower(t.sku))>0)))";
const expressions=[
 ["json_extract(a.plan,'$.stock')",1],["json_extract(a.plan,'$.variantAdd')",1],["json_extract(a.plan,'$.create')",1],['a.intent',2],['o.body',1],['r.order_json',1],['r.demand',1],['r.intent',1],['s.received',1],['o.demand',1],['l.state',1],["json_extract(a.plan,'$.orders')",1],["json_extract(a.plan,'$.legacy')",1],['d.body',1]
];
export const originalReference=reference;
export const optimizedReference=a=>{
 const old=reference(a);
 // SQLite lower() is ASCII-only, matching the existing predicate. Targets
 // must be nonempty ASCII; fail back to the original scan for any other input.
 return "(CASE WHEN typeof("+a+")='text' AND json_valid("+a+")=1 AND typeof(t.pid)='text' AND typeof(t.sku)='text' AND length(t.pid)>0 AND length(t.sku)>0 AND t.pid NOT GLOB '*[^A-Za-z0-9_-]*' AND t.sku NOT GLOB '*[^A-Za-z0-9_-]*' AND instr("+a+",char(92))=0 AND instr(lower("+a+"),lower(t.pid))=0 AND instr(lower("+a+"),lower(t.sku))=0 THEN 0 ELSE "+old+" END)";
};
export function optimizeReferenceScan(sql){
 let out=sql;
 for(const [a,n] of expressions){
  const old=reference(a);
  if(out.split(old).length!==n+1)throw Error('general_reference_source_drift');
  out=out.replaceAll(old,optimizedReference(a));
 }
 return out;
}
