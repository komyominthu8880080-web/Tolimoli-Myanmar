import {shareControls,SHOP_ORIGIN} from './catalog-share.mjs';
const root=document.getElementById('app'),status=document.getElementById('status'),base=SHOP_ORIGIN+'/catalog-share-test/',mode=document.body.dataset.page;
const rows=[{id:'care',title:'Care Sample',name:'Care',price:'15,000 Ks'},{id:'travel',title:'Travel Sample',name:'Travel',price:'20,000 Ks'}];
const add=(p,t,text,cls)=>{const e=document.createElement(t);if(text)e.textContent=text;if(cls)e.className=cls;p.append(e);return e;};
function controls(p,kind,key,title,image,compact=false){shareControls({doc:document,target:window,root:p,kind,key,title:'TEST · '+title,image:image?base+image+'.png':'',compact,notice:s=>status.textContent=s});}
function photo(p,id){const im=add(p,'img');im.src=base+id+'.png';im.alt='TEST '+id;return im;}
function card(p,r){const a=add(p,'article',null,'card');const link=add(a,'a');link.href=base+'product-'+r.id;photo(link,r.id);add(a,'small','SKU: QA-'+r.id.toUpperCase());add(a,'h3',r.title);controls(a,'product',r.id,r.title,r.id,true);add(a,'strong',r.price);const view=add(a,'a','ကြည့်ရန်','view');view.href=base+'product-'+r.id;}
if(mode.startsWith('product-')){const r=rows.find(r=>'product-'+r.id===mode);const a=add(root,'article',null,'detail');photo(a,r.id);add(a,'small','SKU: QA-'+r.id.toUpperCase());add(a,'h2',r.title);add(a,'strong',r.price);controls(a,'product',r.id,r.title,r.id);add(a,'p','စမ်းသပ်ပစ္စည်းသာဖြစ်ပါသည်။');}
else{const cats=add(root,'nav',null,'cats');for(const r of [{id:'all',name:'အားလုံး'},...rows]){const c=add(cats,'a',null,mode==='cat-'+r.id?'selected':'');c.href=base+'cat-'+r.id;photo(c,r.id==='all'?'care':r.id);add(c,'span',r.name);}
const chosen=rows.find(r=>'cat-'+r.id===mode),title=chosen?chosen.name:'အားလုံး';controls(root,'cat',chosen?.id??'all',title,chosen?.id??'care');add(root,'h2','TEST · '+title);const grid=add(root,'section',null,'grid');for(const r of chosen?[chosen]:rows)card(grid,r);}
