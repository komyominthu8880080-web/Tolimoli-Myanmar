// This storefront is a sandboxed fictional buyer only. No network/auth/storage is inherited.
if (location.hostname !== 'qa-admin-owner.tolimoli-myanmar.pages.dev' || !location.pathname.startsWith('/qa-storefront/')) throw Error('Test storefront only');
(() => {
 function mem(){
   const data=new Map();
   return {get length(){return data.size;},key:i=>[...data.keys()][i]??null,
     getItem:k=>data.get(String(k))??null,setItem:(k,v)=>data.set(String(k),String(v)),
     removeItem:k=>data.delete(String(k)),clear:()=>data.clear()};
 }
 Object.defineProperty(window,'localStorage',{value:mem(),configurable:true});
 Object.defineProperty(window,'sessionStorage',{value:mem(),configurable:true});

 const seed=(k,v)=>localStorage.setItem(k,JSON.stringify(v));
 localStorage.setItem('tm_age_verified_18','true'); // Fictional adult test shopper only.
 const items=[{id:'QA-PACK',name:'QA အတွဲပစ္စည်း',category:'QA Test',price:29000,stock:12,qty:1,isCombo:true},
   {id:'QA-LOTION',name:'QA Lotion',category:'QA Test',price:12000,stock:24,qty:1,color:'rose'}];
 seed('tm_cart',items);seed('tm_products',items.map(x=>({...x,image:'/qa-storefront/logo.webp'})));
 seed('tm_categories',['QA Test']);
 seed('tm_delivery_config',{companies:[{id:'QA-YANGON',name:'QA Yangon Courier',fee:3000,days:'1 day',townDetails:[{name:'QA Yangon',fee:3000,cod:true}]}]});
 const snap={val:()=>null,exists:()=>false,forEach:()=>{}};
 function ref(key=''){
  const a={key,child:x=>ref(key+'/'+x),on:()=>{},off:()=>{},once:async(_,cb)=>{cb?.(snap);return snap;},
    set:async()=>{},update:async()=>{},remove:async()=>{},push:()=>ref(key+'/fixture'),
    orderByChild:()=>a,orderByKey:()=>a,equalTo:()=>a,limitToLast:()=>a,limitToFirst:()=>a,startAt:()=>a,endAt:()=>a};return a;
 }
 try{Object.defineProperty(navigator,'serviceWorker',{value:{register:async()=>null},configurable:true});}catch{}
 class Database { ref(key){return ref(key);} }
 const db=new Database(),database=()=>db;database.Database=Database;
 window.firebase={apps:[],initializeApp:()=>{},database};window.__qaFixtureBoot=true;
})();
