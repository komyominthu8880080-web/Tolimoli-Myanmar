// Shared synthetic catalog: no production stock, images or records.
export const products=Object.freeze([
 Object.freeze({id:'qa-care',sku:'QA-CARE-01',name:'TEST ONLY Care Kit',price:15000,category:'Care',visual:'✦',description:'TEST ပစ္စည်းနမူနာ · Navy Care Kit',shade:'navy'}),
 Object.freeze({id:'qa-case',sku:'QA-CASE-02',name:'TEST ONLY Travel Case',price:22000,category:'Accessories',visual:'▣',description:'TEST ပစ္စည်းနမူနာ · Travel Case',shade:'gold'}),
 Object.freeze({id:'qa-pouch',sku:'QA-POUCH-03',name:'TEST ONLY Cotton Pouch',price:9000,category:'Accessories',visual:'◇',description:'TEST ပစ္စည်းနမူနာ · Cotton Pouch',shade:'plum'})
]);
export const questions=Object.freeze({availability:'TEST · ပစ္စည်းရရှိနိုင်မှု သိလိုပါသည်။',detail:'TEST · ပစ္စည်းအကြောင်း ပိုသိလိုပါသည်။',delivery:'TEST · ပို့ဆောင်မှု အကြောင်း မေးလိုပါသည်။'});
export const replies=Object.freeze({received:'TEST · မေးမြန်းချက် လက်ခံရရှိပါသည်။',detail:'TEST · ပစ္စည်းအသေးစိတ် နမူနာအချက်အလက်ပေးပါမည်။',delivery:'TEST · ပို့ဆောင်မှု နမူနာအဖြေ ပေးပါသည်။'});
export const money=v=>Number(v).toLocaleString('en-US')+' Ks';
export const productBy=id=>products.find(p=>p.id===id)||null;
export const draft=(p,k)=>p&&Object.hasOwn(questions,k)?'ပစ္စည်းအမည်: '+p.name+'\nSKU: '+p.sku+'\nဈေးနှုန်း: '+money(p.price)+'\n\n'+questions[k]:'';
