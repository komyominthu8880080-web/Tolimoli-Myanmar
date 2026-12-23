(() => {
 'use strict';
 const origin='https://tolimoli-stock-test-20261222.pages.dev';
 if(location.origin!==origin||!location.pathname.startsWith('/original/')){location.replace('/');return;}
 // Prevent previous Test sessions' old cached UI data from being reused.
 for(const key of ['tm_orders','tm_products','tm_admin_pin','tlm_member_session','tm_discounts','tm_cart','tm_customer','tm_vip_config','tm_news_articles','tm_faq_chips','tm_keyword_rules','tm_community_posts','tm_categories','tm_min_order_presets','tm_station_types','tm_delivery_stations','tm_delivery_config','tm_bot_config','tm_admin_cust_notes','tm_foc_config','tlm_unified_foc_cfg','tm_promo_codes','tm_active_coupon'])localStorage.removeItem(key);
 for(const key of ['admin_auth_token','tlm_admin_token'])sessionStorage.removeItem(key);
 const token=()=>sessionStorage.getItem('tlm-stock-test-token')||'';
 const rpc=async(path,body)=>{const t=token();if(!t)return {ok:false};const res=await fetch(path,{method:'POST',redirect:'error',cache:'no-store',headers:{'Content-Type':'application/json',Authorization:'Bearer '+t},body:JSON.stringify(body)});return res.json();};
 window.tlmGuestTestState=token()?Promise.resolve({ok:false}):fetch('/api/guest-session',{method:'POST',credentials:'same-origin',cache:'no-store',redirect:'error',headers:{'Content-Type':'application/json'},body:'{"type":"status"}'}).then(r=>r.json()).catch(()=>({ok:false}));
 const ready=token()?rpc('/qa-original-role',{type:'role'}).catch(()=>({ok:false})):window.tlmGuestTestState.then(r=>r.ok?{ok:true,role:'guest',initialized:true}:{ok:false});
 window.tlmLegacyTestIdentityProvider=async()=>{const r=await ready;return r.ok&&r.initialized?token():null;};
 // All outbound network except same-origin is denied by the document CSP.
 // Prevent social/external navigation and payment deeplinks from this rehearsal.
 window.open=()=>null;
 document.addEventListener('click',e=>{const a=e.target.closest?.('a[href]');if(a){try{const u=new URL(a.href,origin);if(u.origin!==origin){e.preventDefault();e.stopImmediatePropagation();}}catch{e.preventDefault();}}},true);
 document.addEventListener('DOMContentLoaded',async()=>{
  const bar=document.createElement('div');bar.id='qa-original-banner';bar.style.cssText='position:sticky;top:0;z-index:2147483646;background:#702d15;color:white;padding:10px;font:14px sans-serif;text-align:center';
  const info=document.createElement('span');info.textContent='TEST ONLY · DO NOT PAY OR SHIP · စမ်းသပ်စာရင်းသာ ';bar.append(info);
  const button=(name,fn)=>{const b=document.createElement('button');b.textContent=name;b.style.cssText='margin:4px;padding:6px;background:white;color:black;border:0;border-radius:4px';b.onclick=fn;bar.append(b);};
  button('Test login',()=>location.assign('/'));button('ထွက်မည်',()=>{sessionStorage.removeItem('tlm-stock-test-token');location.assign('/')});
  document.body.prepend(bar);
  // Synthetic-only checkout: never display an actual payment destination,
  // open a social delivery route, or accept a real payment slip in this preview.
  const testCss=document.createElement('style');
  testCss.textContent='#payMethod_kpay,#payMethod_wave,#payMethod_banking,#paymentQrContainer,#slipUploadSection,#tlmCartViberBtn,#tlmCartTelegramBtn,#tlmProductsSupplierSummaryBox,#tlmStockSupplierSummaryBox,#tlmProductsTabSupplierCard,#articleDetailModal a[href^="https://www.facebook.com/sharer/"],#articleDetailModal a[href^="https://t.me/share/"],#articleDetailModal a[href^="viber://forward"]{display:none!important}body:has(#liveChatModal.active) #qa-original-banner,body:has(#communityModal.active) #qa-original-banner{z-index:900!important}';
  document.head.append(testCss);
  document.addEventListener('click',e=>{
   if(e.target.closest?.('#tlmCartViberBtn,#tlmCartTelegramBtn,#payMethod_kpay,#payMethod_wave,#payMethod_banking')){e.preventDefault();e.stopImmediatePropagation();}
  },true);
  const role=await ready;
  window.deliveryStations=[];
  // Never render clickable real telephone destinations from the old directory.
  const publicStationRender=rows=>{const box=document.getElementById('publicDeliveryListContainer');if(!box)return;box.replaceChildren();if(!rows.length){const t=document.createElement('p');t.textContent='TEST ONLY · စမ်းသပ်ဂိတ်စာရင်း မရှိသေးပါ';box.append(t);}for(const st of rows){const d=document.createElement('div');d.style.cssText='padding:10px;border:1px solid #334155;margin:5px 0;white-space:pre-wrap';d.textContent=st.name+' · '+st.address+' · '+st.duration+' · TEST ONLY · DO NOT CALL';box.append(d);}};
  window.renderPublicDeliveryList=publicStationRender;
  window.openPublicDeliveryModal=async()=>{const modal=document.getElementById('publicDeliveryModal');if(modal){modal.classList.add('active');modal.style.setProperty('display','flex','important');}await window.tlmLegacyBoundedReady;const r=await window.tlmLegacyBoundedReadUi?.ref('shop_delivery_stations').once('value').catch(()=>null);window.deliveryStations=Array.isArray(r?.val())?r.val():[];publicStationRender(window.deliveryStations);};
  window.filterPublicDeliveryList=q=>publicStationRender((window.deliveryStations||[]).filter(s=>[s.name,s.address].some(x=>x.toLowerCase().includes(String(q).trim().toLowerCase()))));
  // Private draft/admin data never reaches a public reader. Existing Article
  // cards and news ticker consume this exact published projection.
  const contentFetch=async(path,c)=>{
   const t=token();const r=await fetch(path,{method:'POST',cache:'no-store',redirect:'error',credentials:'same-origin',headers:{'Content-Type':'application/json',...(['/api/content-admin','/api/community-admin','/api/community-submit'].includes(path)&&t?{Authorization:'Bearer '+t}:{}),...(c.id?{'Idempotency-Key':c.id}:{})},body:JSON.stringify(c)});return r.json();
  };
  const contentList=async(kind,privateView=false)=>{
   const r=await contentFetch(privateView?'/api/content-admin':'/api/content-read',{type:'list',kind,after:'',limit:100});
   if(!r.ok||r.next)throw Error('content_list_unconfirmed');return r.rows;
  };
  // Share only a published Test article's direct same-origin URL. No
  // social-provider navigation, native external share or private draft link.
  const prepareArticleLink=async(url,btn)=>{
   const host=document.getElementById('articleDetailModal');if(!host)return;
   let panel=host.querySelector('#qaArticleShareResult');if(!panel){panel=document.createElement('div');panel.id='qaArticleShareResult';panel.style.cssText='padding:10px;color:#ffe7a4;background:#132033;overflow-wrap:anywhere';const anchor=btn?.parentElement;if(anchor&&host.contains(anchor))anchor.after(panel);else host.prepend(panel);}
   panel.replaceChildren();
   try{const u=new URL(url,origin),id=u.searchParams.get('article');if(u.origin!==origin||u.pathname!=='/original/'||[...u.searchParams.keys()].length!==1||!/^QA-[A-Za-z0-9_-]{1,115}$/.test(id))throw Error('article_link_invalid');
    const rows=await contentList('article');if(!rows.some(x=>x.id===id&&x.status==='published'))throw Error('article_not_published');
    const canonical=origin+'/original/?article='+encodeURIComponent(id),field=document.createElement('input');field.type='text';field.readOnly=true;field.id='qaArticleSafeLink';field.value=canonical;field.setAttribute('aria-label','TEST ဆောင်းပါး Link');field.style.width='100%';panel.append(field);
    const copy=document.createElement('button');copy.type='button';copy.textContent='TEST Link ကူးမည်';copy.onclick=async()=>{field.select();try{await navigator.clipboard.writeText(canonical);copy.textContent='Copied!';}catch{copy.textContent='ရွေးထားသော Link ကို Copy ကူးပါ';}};panel.append(copy);
   }catch{panel.textContent='TEST ONLY · ထုတ်ပြန်ပြီး ဆောင်းပါး Link ကိုသာ ကူးယူနိုင်ပါသည်';}
  };
  window.copyArticleLink=(url,btn)=>prepareArticleLink(url,btn);
  window.shareArticleNative=(_title,url)=>prepareArticleLink(url,null);
  if(typeof faqChipsList!=='undefined'){faqChipsList=[];if(typeof renderDynamicFaqChips==='function')renderDynamicFaqChips();}
  if(typeof keywordRulesList!=='undefined')keywordRulesList=[];window.handleFaqChipClick=()=>{};
  const contentPublic=async()=>{
   const a=await contentList('article'),n=await contentList('news'),faq=await contentList('faq');
   if(typeof faqChipsList!=='undefined'){faqChipsList=faq;if(typeof renderDynamicFaqChips==='function')renderDynamicFaqChips();}
   window.handleFaqChipClick=id=>{const row=faqChipsList.find(x=>x.id===id);if(!row)return;const area=document.getElementById('dynamicFaqChipsBar');if(!area)return;let answer=document.getElementById('qaFaqAnswer');if(!answer){answer=document.createElement('p');answer.id='qaFaqAnswer';answer.style.cssText='padding:6px 10px;white-space:pre-wrap;color:#f2cc7a';area.after(answer);}answer.textContent='TEST FAQ · '+row.answer;};
   window.__tlmSetTestArticles?.(a);
   if(typeof newsArticles!=='undefined'){
    newsArticles=n;let ticker=document.getElementById('newsTickerText');
    if(!ticker&&n.length){const promo=document.getElementById('promoBannerBar');if(promo){ticker=document.createElement('div');ticker.id='newsTickerText';ticker.setAttribute('role','status');ticker.style.cssText='text-align:center;padding:5px 10px;color:#f2cc7a;font-size:0.75rem';promo.after(ticker);}}
    if(ticker){ticker.textContent=n[0]?.title||'';ticker.hidden=!n.length;}
   }
   if(typeof tlmApplyHeroImage==='function')tlmApplyHeroImage();
   if(typeof renderLinkedProductArticles==='function')renderLinkedProductArticles();
   if(typeof checkUrlForArticle==='function')checkUrlForArticle();
  };
  try{await contentPublic();}catch{}
  if(role.ok&&role.role==='owner'&&role.initialized){
   const key='tlm-qa-content-pending-v1',cache={article:[],news:[],quick_reply:[],faq:[],keyword:[],qr_config:[]};
   const field=id=>document.getElementById(id)?.value.trim()||'';
   const bodyOf=(kind,r)=>Object.fromEntries(Object.entries(r).filter(([k])=>!['id','version','status'].includes(k)));
   const sayContent=m=>{info.textContent='TEST ONLY · '+m;const status=document.getElementById('qaQrStatus');if(status)status.textContent=info.textContent;};
   const adminContent=async()=>{
    for(const k of Object.keys(cache))cache[k]=await contentList(k,true);
    const buttonQr=document.querySelector('button[onclick="saveChatQrAccountsConfig()"]');
    if(buttonQr&&!document.getElementById('qaQrStatus')){const status=document.createElement('p');status.id='qaQrStatus';status.setAttribute('role','status');buttonQr.after(status);const refresh=document.createElement('button');refresh.type='button';refresh.textContent='QR Test စာရင်းပြန်ဖတ်မည်';refresh.onclick=()=>adminContent().then(()=>sayContent('Content စာရင်း ပြန်ဖတ်ပြီး')).catch(()=>sayContent('content_list_unconfirmed'));status.after(refresh);const recover=document.createElement('button');recover.type='button';recover.textContent='QR Test သိမ်းပြီးမှု ပြန်စစ်မည်';recover.onclick=()=>write(null,null,null,null,true);refresh.after(recover);}
    const qr=cache.qr_config[0]||{kpayName:'TEST ONLY - DO NOT PAY',kpayPhone:'09000000000',waveName:'TEST ONLY - DO NOT PAY',wavePhone:'09000000000'};
    for(const [id,v] of Object.entries({cfgChatKpayName:qr.kpayName,cfgChatKpayPhone:qr.kpayPhone,cfgChatWaveName:qr.waveName,cfgChatWavePhone:qr.wavePhone})){const x=document.getElementById(id);if(x)x.value=v;}
    window.__tlmSetTestArticles?.(cache.article.filter(x=>x.status!=='archived'));
    if(typeof renderAdminArticleList==='function')renderAdminArticleList();
    if(typeof renderLinkedProductArticles==='function')renderLinkedProductArticles();
    if(typeof newsArticles!=='undefined')newsArticles=cache.news.filter(x=>x.status==='published');
    const render=(id,kind)=>{
     const box=document.getElementById(id);if(!box)return;box.replaceChildren();
     for(const row of cache[kind].filter(x=>x.status!=='archived')){
      const div=document.createElement('div');div.style.cssText='padding:8px;border:1px solid #334155;margin:6px 0';const label=document.createElement('span');label.textContent=(row.title||row.key)+' · '+(row.desc||row.text||row.answer||'');div.append(label);
      const b=document.createElement('button');b.type='button';b.textContent='သိမ်းဆည်းမှတ်တမ်းထဲ ရွှေ့မည်';b.onclick=()=>write(kind,row,'archived',bodyOf(kind,row));div.append(b);
      if(kind==='quick_reply'){const use=document.createElement('button');use.type='button';use.textContent='စာသားထည့်မည်';use.onclick=()=>{const input=document.getElementById('adminChatReplyInput');if(input){input.value=row.text;input.dispatchEvent(new Event('input',{bubbles:true}));sayContent('TEST Quick Reply စာသားဖြည့်ပြီး၊ မပို့ရသေးပါ');}};div.append(use);const e=document.createElement('button');e.type='button';e.textContent='ပြင်ရန်';e.onclick=()=>{const title=prompt('ခေါင်းစဉ်',row.title),txt=title&&prompt('စာသား',row.text);if(title&&txt)write(kind,row,row.status,{title,text:txt});};div.append(e);}
      box.append(div);
     }
    };
    render('adminNewsArticlesList','news');render('adminSavedQuickRepliesList','quick_reply');render('adminFaqChipsListContainer','faq');render('adminKeywordRulesListContainer','keyword');
    if(typeof faqChipsList!=='undefined'){faqChipsList=cache.faq.filter(x=>x.status==='published');if(typeof renderDynamicFaqChips==='function')renderDynamicFaqChips();}
   };
   const write=async(kind,row,status,body,recover=false)=>{
    try{return await navigator.locks.request('tlm-qa-content-write',async()=>{
     let pending=JSON.parse(localStorage.getItem(key)||'null');
     if(pending&&!recover){sayContent('ယခင် သိမ်းဆည်းမှု အရင်ပြန်စစ်ပါ');return;}
     if(!pending&&!recover){pending={type:'save',kind,id:'QA-CONTENT-OP-'+crypto.randomUUID(),itemId:kind==='qr_config'?'QA-QR-CONFIG':(row?.id||'QA-CONTENT-'+crypto.randomUUID()),expectedVersion:row?.version??-1,status,body};localStorage.setItem(key,JSON.stringify(pending));if(localStorage.getItem(key)!==JSON.stringify(pending))throw Error('content_journal_unconfirmed');}
     if(!pending){sayContent('ပြန်စစ်ရန် မှတ်တမ်းမရှိပါ');return;}
     const r=await contentFetch('/api/content-admin',pending);if(!r.ok||r.id!==pending.itemId){if(r.code==='content_request_invalid')localStorage.removeItem(key);sayContent(r.code||'content_save_unconfirmed');return;}
     localStorage.removeItem(key);sayContent('Content အတည်ပြု သိမ်းပြီးပါပြီ');await adminContent();return r;
    });}catch{sayContent('content_save_unconfirmed');}
   };
   button('Content Test သိမ်းပြီးမှု ပြန်စစ်မည်',()=>write(null,null,null,null,true));
   button('Content Test စာရင်းပြန်ဖတ်မည်',()=>adminContent().then(()=>sayContent('Content စာရင်း ပြန်ဖတ်ပြီး')).catch(()=>sayContent('content_list_unconfirmed')));
   window.saveArticle=async()=>{const id=field('editArticleId'),row=id?cache.article.find(x=>x.id===id):null;if(id&&!row)return sayContent('article_version_required');
    const body={title:field('artTitle'),type:field('artType')||'Article',category:field('artCategory')||'Knowledge',relatedProduct:field('artRelatedProduct'),coverImage:field('artCover'),directVideo:field('artDirectVideo'),summary:field('artSummary'),content:field('artContent'),socialLinks:typeof getArticleLinksData==='function'?getArticleLinksData().filter(x=>x.url):[],isPinned:!!document.getElementById('articleIsPinned')?.checked};
    const r=await write('article',row,field('artStatus')||'draft',body);if(r?.ok&&typeof resetArticleForm==='function')resetArticleForm();
   };
   window.toggleArticleStatus=(id)=>{const row=cache.article.find(x=>x.id===id);if(row)return write('article',row,row.status==='draft'?'published':'draft',bodyOf('article',row));};
   window.deleteArticle=(id)=>{const row=cache.article.find(x=>x.id===id);if(row&&confirm('TEST ONLY: ဆောင်းပါးကို မှတ်တမ်းထဲ ရွှေ့မည်?'))return write('article',row,'archived',bodyOf('article',row));};
   window.addAdminNewsArticle=async()=>{if(document.getElementById('adminNewsImgFileInput')?.files.length)return sayContent('TEST ONLY · ပြင်ပ upload မပြုပါ');const r=await write('news',null,'published',{title:field('adminNewsTitleInput'),desc:field('adminNewsDescInput'),image:field('adminNewsImgUrlInput'),link:field('adminNewsLinkInput')});if(r?.ok)for(const id of ['adminNewsTitleInput','adminNewsDescInput','adminNewsImgUrlInput','adminNewsLinkInput'])document.getElementById(id).value='';};
   window.saveAdminQuickReplyFromTab=async()=>{const r=await write('quick_reply',null,'published',{title:field('newAdminQuickTitle'),text:field('newAdminQuickText')});if(r?.ok)for(const id of ['newAdminQuickTitle','newAdminQuickText'])document.getElementById(id).value='';};
   // The legacy admin script loads lazily. Reinstall these scoped handlers
   // after opening Admin, so its cached localStorage writer cannot replace them.
   window.tlmApplyHostedBotControls=()=>{
    window.saveChatQrAccountsConfig=()=>write('qr_config',cache.qr_config[0]||null,'published',{kpayName:field('cfgChatKpayName'),kpayPhone:field('cfgChatKpayPhone'),waveName:field('cfgChatWaveName'),wavePhone:field('cfgChatWavePhone')});
    window.sendSmartQrCard=(_session,bank)=>{if(!['kpay','wave'].includes(bank))return;const input=document.getElementById('adminChatReplyInput');if(input){input.value='TEST ONLY · '+(bank==='kpay'?'KBZPay':'WavePay')+' · DO NOT PAY';input.dispatchEvent(new Event('input',{bubbles:true}));sayContent('TEST QR စာသားသာဖြည့်ပြီး၊ မပို့ရသေးပါ');}};
    window.addNewFaqChipConfig=async()=>{const r=await write('faq',null,'published',{title:field('newFaqBtnTitle'),answer:field('newFaqAnswer')});if(r?.ok)for(const id of ['newFaqBtnTitle','newFaqAnswer'])document.getElementById(id).value='';};window.addNewKeywordReplyRule=async()=>{const r=await write('keyword',null,'published',{key:field('newKeywordRuleKey'),answer:field('newKeywordRuleAns')});if(r?.ok)for(const id of ['newKeywordRuleKey','newKeywordRuleAns'])document.getElementById(id).value='';};window.renderAdminBotConfigUI=()=>adminContent().catch(()=>sayContent('content_list_unconfirmed'));};
   window.tlmApplyHostedBotControls();
   window.renderAdminNewsList=()=>adminContent().catch(()=>sayContent('content_list_unconfirmed'));
   window.tlmRefreshHostedContent=adminContent;await adminContent().catch(()=>{});
  }
  // Community is a moderated text-only synthetic rehearsal. Existing form
  // and list containers are reused without the legacy whole-list RTDB writer.
  let forumRows=[],modRows=[],forumNoticeText='TEST ONLY';
  const forumList=async(admin=false)=>{const r=await contentFetch(admin?'/api/community-admin':'/api/community-read',{type:'list',after:'',limit:100});if(!r.ok||r.next)throw Error('community_list_unconfirmed');return r.rows;};
  const forumNotice=m=>{forumNoticeText=info.textContent='TEST ONLY · '+m;const old=document.getElementById('qaCommunityNotice');if(old)old.textContent=info.textContent;};
  const forumWrite=async(path,command,recover=false)=>{
   const k='tlm-qa-community-pending-v1';
   try{return await navigator.locks.request(k,async()=>{
    let p=JSON.parse(localStorage.getItem(k)||'null');
    if(p&&!recover){forumNotice('ယခင် Community သိမ်းဆည်းမှု အရင်ပြန်စစ်ပါ');return;}
    if(!p&&!recover){p={path,command:{...command,id:'QA-COMM-OP-'+crypto.randomUUID(),...(command.type==='create'?{itemId:'QA-COMM-'+crypto.randomUUID()}:{})}};localStorage.setItem(k,JSON.stringify(p));if(localStorage.getItem(k)!==JSON.stringify(p))throw Error('journal_unconfirmed');}
    if(!p){forumNotice('ပြန်စစ်ရန် မှတ်တမ်းမရှိပါ');return;}
    const r=await contentFetch(p.path,p.command);if(!r.ok||r.id!==p.command.itemId){if(r.code==='community_request_invalid')localStorage.removeItem(k);forumNotice(r.code||'community_save_unconfirmed');return;}
    localStorage.removeItem(k);forumNotice(r.status==='pending'?'Community စာသား သိမ်းပြီး · အတည်ပြုရန် စောင့်ဆိုင်းနေသည်':'Community အတည်ပြု သိမ်းပြီးပါပြီ');await refreshForum();return r;
   });}catch{forumNotice('community_save_unconfirmed');}
  };
  const renderForum=(admin=false)=>{
   const box=document.getElementById(admin?'adminCommunityPostsList':'communityPostsContainer');if(!box)return;
   const rows=admin?modRows:forumRows;box.replaceChildren();
   const label=document.createElement('p');label.id=admin?'qaCommunityAdminNotice':'qaCommunityNotice';label.textContent=forumNoticeText;box.append(label);const refresh=document.createElement('button');refresh.type='button';refresh.textContent='Community စာရင်းပြန်ဖတ်မည်';refresh.onclick=()=>refreshForum().catch(()=>forumNotice('community_list_unconfirmed'));box.append(refresh);
   const render=(row,parent)=>{
    const card=document.createElement('div');card.style.cssText='padding:8px;border:1px solid #334155;border-radius:8px;margin:5px 0;white-space:pre-wrap;overflow-wrap:anywhere';card.dataset.communityId=row.id;
    const head=document.createElement('b');head.textContent=row.parent_id?(row.role==='owner'?'Admin':'Anonymous'):(row.title||'');const body=document.createElement('p');body.textContent=row.body;card.append(head,body);
    if(admin){const status=document.createElement('small');status.textContent=row.status;card.append(status);for(const action of row.status==='pending'?['approved','archived']:row.status==='approved'?['archived']:[]){const b=document.createElement('button');b.type='button';b.textContent=action==='approved'?'Community အတည်ပြုမည်':'မှတ်တမ်းထဲ ရွှေ့မည်';b.onclick=()=>forumWrite('/api/community-admin',{type:'moderate',itemId:row.id,expectedVersion:row.version,status:action});card.append(b);}}
    if(!row.parent_id&&row.status==='approved'&&role.ok&&['owner','shopper','guest'].includes(role.role)){const input=document.createElement('input');input.placeholder='TEST reply';input.setAttribute('aria-label','TEST community reply');const b=document.createElement('button');b.type='button';b.textContent='Community ပြန်ဖြေမည်';b.onclick=async()=>{if(await forumWrite('/api/community-submit',{type:'create',parentId:row.id,title:'',body:input.value.trim()}))input.value='';};card.append(input,b);}
    parent.append(card);return card;
   };
   for(const row of rows.filter(x=>!x.parent_id&&(admin||x.status==='approved'))){const card=render(row,box);for(const reply of rows.filter(x=>x.parent_id===row.id))render(reply,card);}
   const count=document.getElementById('commTotalCountLabel');if(count&&!admin)count.textContent=String(rows.filter(x=>!x.parent_id).length)+' ခု';
  };
  const refreshForum=async()=>{forumRows=await forumList();renderForum();if(role.ok&&role.role==='owner'){modRows=await forumList(true);renderForum(true);}};
  const installForum=()=>{
   window.renderCommunityPostsUI=()=>refreshForum().catch(()=>forumNotice('community_list_unconfirmed'));window.renderAdminCommunityPosts=()=>refreshForum().catch(()=>forumNotice('community_list_unconfirmed'));
   window.submitCommunityPost=async()=>{if(!role.ok||!['owner','shopper','guest'].includes(role.role))return forumNotice('Community Test login လိုပါသည်');if(document.getElementById('commMediaFileInput')?.files.length)return forumNotice('TEST ONLY · Media upload မပြုပါ');const topic=document.getElementById('commTopicInput'),body=document.getElementById('commBodyInput');if(await forumWrite('/api/community-submit',{type:'create',parentId:null,title:topic.value.trim(),body:body.value.trim()})){topic.value='';body.value='';}};
   window.toggleAutoApproveCommunity=()=>{const el=document.getElementById('cfgAutoApproveCommunity');if(el)el.checked=false;forumNotice('TEST ONLY · ပိုင်ရှင်စစ်ဆေးပြီးမှ ပြသပါမည်');};
   const el=document.getElementById('cfgAutoApproveCommunity');if(el){el.checked=false;el.disabled=true;}
  };
  window.tlmApplyHostedForumControls=installForum;window.tlmRefreshHostedForum=refreshForum;installForum();
  if(role.ok&&role.initialized){button('Community Test စာရင်းပြန်ဖတ်မည်',()=>refreshForum().catch(()=>forumNotice('community_list_unconfirmed')));button('Community Test သိမ်းပြီးမှု ပြန်စစ်မည်',()=>forumWrite(null,null,true));}
  await refreshForum().catch(()=>{});
  if(!role.ok){info.textContent+='Test အကောင့်ဝင်ရန်လိုပါသည်';return;}
  info.textContent+=' · '+role.role;
  if(['shopper','guest'].includes(role.role)&&role.initialized){
   await window.tlmLegacyBoundedReady;
   // Exact-code lookup only; no public coupon catalog or browser-held uses.
   const promoUi=window.tlmLegacyBoundedReadUi;
   let activeCoupon=null,activeGiftPolicy=null,giftChoice=null,couponSequence=0;
   const refreshPromoPublic=async()=>{const x=await promoUi.ref('foc_campaign_settings').once('value').catch(()=>null);activeGiftPolicy=x?.val()??null;};
   await refreshPromoPublic();
   const calc=()=>{
     const sub=cart.reduce((n,i)=>n+Number(i.price||0)*Number(i.qty||0),0),m=window.tlmActiveMember||null;
     const memberDisc=Math.round(sub*(m?.discountPct||0)/100),town=String(document.getElementById('custTownshipInput')?.value||'').normalize('NFC').trim(),townKey=s=>s.normalize('NFC').trim().toLowerCase().replace(/(မြို့နယ်|မြို့)/g,'').trim();
     const comps=(deliveryConfig?.companies||[]).filter(c=>c.name===currentDeliveryService),towns=comps.length===1?(comps[0].townDetails||[]).filter(t=>townKey(t.name)===townKey(town)):[],fee=town&&towns.length===1?Number(towns[0].fee):0;
     const vipDeli=m?.freeDelivery?fee:0;
     const couponAmount=(n)=>activeCoupon?(activeCoupon.type==='percent'?Math.round(n*activeCoupon.val/100):activeCoupon.val):0;
     const couponItems=activeCoupon?.category==='discount'?Math.min(sub-memberDisc,couponAmount(sub)):0,couponDeli=activeCoupon?.category==='deli'?Math.min(fee-vipDeli,couponAmount(fee)):0;
     const merch=sub-memberDisc-couponItems,points=Number(typeof currentRedeemedPointsDiscount==='undefined'?0:currentRedeemedPointsDiscount)||0;
     const wallet=m&&document.getElementById('chkUseMemberWallet')?.checked?Math.min(m.walletCredit,Math.max(0,merch-points)):0;
     const rawDeli=Math.max(0,fee-vipDeli-couponDeli),discount=memberDisc+couponItems+wallet+points;
     return {sub,discount,rawDeli,grandTotal:Math.max(0,sub-discount)+rawDeli,hasTownship:!!town,isFreeDeli:!!town&&rawDeli===0,isTaxi:false,freeDeliTarget:0,eligibleMerch:merch-points,couponItems,couponDeli};
   };
   window.computeUnifiedCheckoutTotals=calc;
   window.applyDiscountCoupon=async()=>{
    const seq=++couponSequence,inp=document.getElementById('couponCodeInput'),code=inp?.value.trim().toUpperCase()||'',notice=document.getElementById('couponNotice');
    activeCoupon=null;window.currentAppliedCouponObj=null;window.currentAppliedCouponCode='';window.currentAppliedCouponCategory='';currentAppliedDiscount=0;
    const r=code?await promoUi.checkCoupon(code).catch(()=>null):null;if(seq!==couponSequence)return;
    if(r?.ok&&inp?.value.trim().toUpperCase()===code){activeCoupon=r.coupon;window.currentAppliedCouponObj=r.coupon;window.currentAppliedCouponCode=code;window.currentAppliedCouponCategory=r.coupon.category;const t=calc();currentAppliedDiscount=t.couponItems+t.couponDeli;}
    if(notice)notice.textContent=activeCoupon?'TEST Coupon အတည်ပြုပြီး '+code:'TEST Coupon အသုံးမပြုနိုင်ပါ';
    renderCartUI();updateCheckoutGrandTotal();
   };
   document.getElementById('couponCodeInput')?.addEventListener('input',()=>{if(activeCoupon&&document.getElementById('couponCodeInput').value.trim().toUpperCase()!==activeCoupon.code){++couponSequence;activeCoupon=null;window.currentAppliedCouponObj=null;window.currentAppliedCouponCode='';window.currentAppliedCouponCategory='';currentAppliedDiscount=0;updateCheckoutGrandTotal();}});
   const giftUi=()=>{
    const box=document.getElementById('checkoutFocContainer');if(!box)return;box.replaceChildren();currentCustomerSelectedFocGift=null;window.tlmSelectedFreeGift=null;
    const p=activeGiftPolicy,t=calc();if(!p?.enabled||!cart.length||t.eligibleMerch<p.minSpend||activeCoupon&&!p.allowWithPromo){box.style.display='none';return;}
    const tier=p.tier2MinSpend>0&&t.eligibleMerch>=p.tier2MinSpend?2:1,choices=p.gifts.filter(g=>g.tier===1||tier===2).filter(g=>{const prod=products.find(x=>x.id===g.productId),qty=g.variant?(prod?.colorVariants||[]).find(v=>v.color===g.variant)?.qty:prod?.stock;return Number(qty)>cart.filter(x=>x.id===g.productId&&(x.color||'')===g.variant).reduce((n,x)=>n+x.qty,0);});
    if(!choices.length){box.style.display='none';return;}
    box.style.display='block';const label=document.createElement('p');label.textContent='TEST ONLY · '+p.title;box.append(label);
    if(p.mode==='auto'||!choices.some(g=>g.id===giftChoice))giftChoice=choices[0].id;
    const setGift=id=>{const g=choices.find(x=>x.id===id);giftChoice=g?.id??null;window.tlmSelectedFreeGift=g?{configGiftId:g.id,id:g.productId,color:g.variant,qty:1}:null;};setGift(giftChoice);
    if(p.mode==='auto'){const e=document.createElement('p');e.textContent='TEST လက်ဆောင် '+(products.find(x=>x.id===choices[0].productId)?.name||choices[0].productId);box.append(e);}
    else{const sel=document.createElement('select');sel.id='qaGiftChoice';sel.setAttribute('aria-label','TEST လက်ဆောင် ရွေးပါ');for(const g of choices){const o=document.createElement('option');o.value=g.id;o.textContent=(products.find(x=>x.id===g.productId)?.name||g.productId)+(g.variant?' · '+g.variant:'');sel.append(o);}sel.value=giftChoice;sel.onchange=()=>setGift(sel.value);box.append(sel);}
   };
   renderCheckoutFocSection=giftUi;window.renderCheckoutFocSection=giftUi;
   window.tlmSelectedFreeGift=null;
   document.addEventListener('click',async e=>{if(e.target.closest?.('button[onclick*="openCart"], button[onclick*="cartModal"]')){await refreshPromoPublic();giftUi();}},true);

   const checkout=window.tlmLegacyCheckoutUi;
   let confirmedId=null;
   if(checkout){
    const present=result=>{
     if(result.ok){confirmedId=result.orderId;info.textContent='TEST ONLY · Order သိမ်းပြီးပါပြီ: '+result.orderId+' · '+result.total+' Ks';}
     else info.textContent='TEST ONLY · '+(result.reason||'order_not_confirmed');
     const b=document.getElementById('btnSubmitOrder');
     if(b){b.disabled=false;b.textContent='အော်ဒါ တင်လိုက်မည်';}
     return result;
    };
    window.tlmLegacyCheckoutUi=Object.freeze({...checkout,checkoutFromStorefront:async args=>present(await checkout.checkoutFromStorefront(args))});
    button('Test အော်ဒါ ပြန်စစ်မည်',async()=>present(await checkout.recover()));
    button('Test receipt အတည်ပြုပြီး ခြင်းရှင်းမည်',async()=>{
     if(!confirmedId){info.textContent='TEST ONLY · အော်ဒါ အရင်ပြန်စစ်ပါ';return;}
     const r=await checkout.acknowledgeReceipt(confirmedId);if(!r.ok){present(r);return;}
     confirmedId=null;activeCoupon=null;window.currentAppliedCouponObj=null;window.currentAppliedCouponCode='';window.currentAppliedCouponCategory='';currentAppliedDiscount=0;giftChoice=null;window.tlmSelectedFreeGift=null;cart=[];if(role.role==='shopper'&&typeof window.applyMemberOrReferralCode==='function')await window.applyMemberOrReferralCode();if(typeof saveCart==='function')saveCart();if(typeof updateCartBadge==='function')updateCartBadge();if(typeof renderCartUI==='function')renderCartUI();info.textContent='TEST ONLY · Receipt အတည်ပြုပြီးပါပြီ';
    });
   }
  }
  if(role.role==='owner'&&role.initialized){
   await window.tlmLegacyBoundedReady;
   let valuationRequest=0;
   const refreshValuation=async()=>{
    const generation=++valuationRequest,boxes=[];
    for(const id of ['productsTab','stockTab']){const tab=document.getElementById(id);if(!tab)continue;let box=document.getElementById('qaSupplierValuation-'+id);if(!box){box=document.createElement('div');box.id='qaSupplierValuation-'+id;box.style.cssText='margin:12px 0;padding:12px;background:#131a2b;border:1px solid #a88a4a;border-radius:12px;color:#ffe7a4';tab.prepend(box);}box.textContent='TEST ONLY · ဆိုင်အလိုက် စာရင်းပြန်ဖတ်နေပါသည်';boxes.push(box);}
    const result=await window.tlmLegacyBoundedReadUi?.loadSupplierValuation().catch(()=>null);if(generation!==valuationRequest)return;
    for(const box of boxes){box.replaceChildren();const h=document.createElement('h4');h.textContent='TEST ONLY · ဆိုင်အလိုက် လက်ကျန် / အရင်း / ခန့်မှန်းအမြတ်';box.append(h);const refresh=document.createElement('button');refresh.type='button';refresh.textContent='ဆိုင်စာရင်း ပြန်စစ်မည်';refresh.onclick=refreshValuation;box.append(refresh);
     if(!result?.ok){const msg=document.createElement('p');msg.textContent='စာရင်းအမှန် မရသေးပါ။ ထပ်စစ်ပါ။';box.append(msg);continue;}
     const fmt=(n)=>n.toLocaleString('en-US'),rowText=r=>r.items+' မျိုး · '+fmt(r.units)+' ခု · အရင်း '+fmt(r.knownCost)+' Ks'+(r.unknownCostUnits?' (အရင်းမသိ '+fmt(r.unknownCostUnits)+' ခု မပါ)':'')+' · ခန့်မှန်းအမြတ် '+fmt(r.knownProfit)+' Ks'+(r.unknownProfitUnits?' (တွက်မရ '+fmt(r.unknownProfitUnits)+' ခု မပါ)':'');
     const total=document.createElement('p');total.textContent='စုစုပေါင်း: '+rowText(result.report.total);box.append(total);
     const controls=document.createElement('div');const filter=(label,key)=>{const b=document.createElement('button');b.type='button';b.textContent=label;b.onclick=()=>window.setSupplierFilter?.(key);controls.append(b);};filter('ဆိုင်အားလုံး','ALL');filter('ဆိုင်မတပ်ရသေး','UNASSIGNED');
     const allSup=[...new Set(result.report.groups.flatMap(g=>g.labels))];for(const label of allSup)filter(label,label);box.append(controls);
     for(const group of result.report.groups){const line=document.createElement('p');line.textContent=(group.kind==='unassigned'?'ဆိုင်မတပ်ရသေး':group.kind==='multiple'?'ဆိုင်များတွဲတပ်ထား ('+group.labels.join(' / ')+')':group.labels[0])+': '+rowText(group);box.append(line);}
     const note=document.createElement('small');note.textContent='ဆိုင်များတွဲတပ်ထားသည့်ပစ္စည်းကို တစ်ကြိမ်တည်းတွက်ထားသည်။ ပျက်စီး/Archive မပါ။';box.append(note);
    }
   };
   window.tlmRefreshSupplierValuation=refreshValuation;
   const bridge=window.tlmLegacyAdminUi;
   if(bridge){
    const notice=msg=>{info.textContent='TEST ONLY · '+msg;const status=document.getElementById('qa-admin-status');if(status)status.textContent=info.textContent;};
    const settle=async(result)=>{
     if(!result.ok){notice('Stock မသိမ်းရသေးပါ: '+(result.reason||'save_unconfirmed'));return result;}
     // A confirmed write is not repeated when the following read fails.
     // Explicitly tell the owner it saved and require a refresh instead.
     const catalog=await window.tlmLegacyBoundedReadUi.loadCatalog({admin:true}).catch(()=>null);
     if(!catalog?.ok){notice('Stock သိမ်းပြီးပါပြီ။ စာရင်းပြန်စစ်ရန် Refresh လုပ်ပါ');return result;}
     products=catalog.rows;
     if(typeof renderAdminProducts==='function')renderAdminProducts();
     await refreshValuation();
     if(typeof renderCatalog==='function')renderCatalog();
     if(typeof closeModal==='function')closeModal('stockAdjustmentModal');
     notice('Stock အတည်ပြု သိမ်းပြီးပါပြီ။ စာရင်းအသစ် ပြထားပါသည်။');
     return result;
    };
    window.tlmLegacyAdminUi=Object.freeze({...bridge,
      confirmStockAdjustment:async args=>settle(await bridge.confirmStockAdjustment(args)),
      recoverPending:async()=>settle(await bridge.recoverPending())});
   }
  }
  if(role.role==='owner'&&!role.initialized)button('Test စတင်မည်',async()=>{const result=await rpc('/qa-original-setup',{type:'setup'});if(result.ok)location.reload();else info.textContent+=' · Test setup မအောင်မြင်ပါ';});
  if(role.role==='guest'&&role.initialized){
   // Explicit synthetic prepaid rehearsal, with no actual bank or wallet destination.
   // Stable per-session ID means a lost response or repeated click cannot double-order.
   let running=false;
   const guestRpc=async(path,body)=>{const r=await fetch(path,{method:'POST',credentials:'same-origin',redirect:'error',cache:'no-store',headers:{'Content-Type':'application/json',...(body.id?{'Idempotency-Key':body.id}:{})},body:JSON.stringify(body)});return r.json();};
   button('TEST ONLY · Prepaid Slip စစ်မည်',async()=>{
    if(running)return;running=true;
    try{
     const g=await guestRpc('/api/guest-session',{type:'status'});if(!g.ok||!/^QA_GUEST_[a-f0-9]{32}$/.test(g.sessionTag))throw Error('guest_session_required');
     const id='QA-SLIP-ORDER-'+g.sessionTag.slice(9),slipId='QA-SLIP-FILE-'+g.sessionTag.slice(9);
     if(g.pendingId&&g.pendingId!==id)throw Error('prior_guest_receipt_acknowledgement_required');
     let order=await guestRpc('/api/guest-checkout',{type:'lookup',id});
     if(!order.ok)order=await guestRpc('/api/guest-checkout',{type:'checkout',id,cart:[{id:'QA_ORIGINAL_PRODUCT',color:'',qty:1}],pricing:{shipping:{carrierId:'qa_deli',township:'ရန်ကုန်'},memberCode:null,useWallet:false,pointsUsed:0,payment:'KBZPay',couponCode:null,giftId:null},expectedTotal:63000,contact:{customer:'Synthetic receipt test',phone:'09000000000',address:'TEST ONLY DO NOT SHIP',specialNote:''}});
     if(!order.ok||order.orderId!==id)throw Error('test_order_unconfirmed');
     const data='iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aDBsAAAAASUVORK5CYII=';
     const saved=await guestRpc('/api/payment-slip',{type:'slip_send',orderId:id,id:slipId,mime:'image/png',data});
     if(!saved.ok||saved.paymentConfirmedByUpload!==false)throw Error('test_slip_unconfirmed');
     const restored=await guestRpc('/api/payment-slip',{type:'slip_read',orderId:id,id:slipId});
     if(!restored.ok||restored.data!==data)throw Error('test_slip_restore_unconfirmed');
     const ack=await guestRpc('/api/guest-checkout',{type:'ack',id});if(!ack.ok)throw Error('test_receipt_ack_unconfirmed');
     info.textContent='TEST ONLY · Prepaid Slip သိမ်းပြီး ပြန်ဖတ်နိုင်ပါပြီ · '+id+' · 63,000 Ks · ငွေမချေရသေးပါ';
    }catch(e){info.textContent='TEST ONLY · '+String(e.message||'test_slip_unconfirmed');}finally{running=false;}
   });
  }
  if(role.role==='shopper'&&role.initialized){
   // The isolated bundle deliberately omits the legacy VIP/referral script.
   // Reuse its existing controls through the authenticated member_self route.
   let verifiedMember=null;
   window.getValidatedActiveVipMember=()=>verifiedMember;
   const refreshMember=async(typed)=>{
    const status=document.getElementById('tlmCheckoutMemberStatus'),wallet=document.getElementById('tlmCheckoutWalletRow'),amount=document.getElementById('tlmAvailWalletText'),check=document.getElementById('chkUseMemberWallet');
    const member=await window.tlmLegacyBoundedReadUi?.loadMemberSelf(typed||undefined).catch(()=>null);
    const m=member?.ok?member.member:null;
    window.tlmActiveReferral=null;verifiedMember=m?{...m,wallet:Number(m.walletCredit)||0}:null;window.tlmActiveMember=verifiedMember;
    window.tlmIsVipSystemEnabled=()=>!!window.tlmActiveMember;
    if(m){window.tlmMemberConfig={...window.tlmMemberConfig,[m.tier.toLowerCase()+'Pct']:m.discountPct};const input=document.getElementById('tlmMemberCodeInput');if(input)input.value=m.code;}
    if(status)status.textContent=m?m.code+' · '+m.tier+' · '+m.discountPct+'% OFF':'TEST Member အတည်ပြုရန်လိုပါသည်';
    if(wallet)wallet.style.display=m&&m.walletCredit>0?'block':'none';
    if(amount)amount.textContent=m?Number(m.walletCredit||0).toLocaleString():'0';
    if(check&&!m?.walletCredit)check.checked=false;
    if(typeof renderCartUI==='function')renderCartUI();return m;
   };
   window.applyMemberOrReferralCode=()=>refreshMember(document.getElementById('tlmMemberCodeInput')?.value.trim().toUpperCase());
   await window.tlmLegacyBoundedReady;await refreshMember();
   const code=document.createElement('input');code.type='password';code.autocomplete='off';code.placeholder='Test Member invite code';code.setAttribute('aria-label','Test Member invite code');bar.append(code);
   button('Test Member ချိတ်မည်',async()=>{const r=await rpc('/api/member-enrollment',{type:'claim',code:code.value.trim()});code.value='';if(r.ok)await refreshMember();info.textContent=r.ok?'TEST ONLY · Member အတည်ပြုပြီးပါပြီ':'TEST ONLY · '+(r.code||'member_unconfirmed');});
  }
  if(role.role==='owner'&&role.initialized){
   const candidate=document.createElement('input');candidate.placeholder='Test shopper Firebase UID';candidate.setAttribute('aria-label','Test shopper Firebase UID');bar.append(candidate);
   button('Test shopper ခွင့်ပြုချက်စစ်မည်',async()=>{const r=await rpc('/api/member-enrollment',{type:'eligibility',uid:candidate.value.trim()});info.textContent=r.ok?(r.eligible?'TEST ONLY · Test shopper အခွင့်ပြုချက် မှန်ပါသည်':'TEST ONLY · Test shopper အခွင့်ပြုချက် မကိုက်ညီပါ'):'TEST ONLY · '+(r.code||'eligibility_unconfirmed');});
   button('TEST Member Invite ထုတ်မည်',async()=>{if(!confirm('TEST ONLY: သီးသန့် Test shopper အကောင့်အတွက် ပိုင်ရှင်စစ်ဆေးပြီးဖြစ်ပါသလား?'))return;const r=await rpc('/api/member-enrollment',{type:'issue',identityReviewed:true});if(!r.ok){info.textContent='TEST ONLY · '+(r.code||'member_unconfirmed');return;}const input=document.createElement('input');input.readOnly=true;input.value=r.code;input.setAttribute('aria-label','One-time Test Member invite code');bar.append(input);info.textContent='TEST ONLY · တစ်ကြိမ်သုံး Invite ကို Test shopper အတွက်သာ သုံးပါ';});
  }
  if(role.role==='owner'&&role.initialized){
   button('Guest Test စတင်မည်',async()=>{const r=await rpc('/qa-guest-enable',{type:'open'});if(!r.ok){info.textContent='TEST ONLY · '+(r.code||'Guest setup မအောင်မြင်ပါ');return;}sessionStorage.removeItem('tlm-stock-test-token');location.reload();});
   button('Telegram Test Group ရှာမည်',async()=>{
    const r=await rpc('/qa-telegram-notify',{type:'discover'});info.textContent=r.ok?'TEST ONLY · Group ID: '+r.groupId:'TEST ONLY · '+(r.code||'Test group မတွေ့ပါ');
   });
   button('Telegram Test အကောင့်စစ်မည်',async()=>{
    const r=await rpc('/qa-telegram-notify',{type:'verify'});info.textContent=r.ok?'TEST ONLY · Telegram Test bot/group အတည်ပြုပြီး':'TEST ONLY · '+(r.code||'Telegram connection မအောင်မြင်ပါ');
   });
   for(const kind of ['order','chat'])button('Telegram Test '+kind+' ပို့မည်',async()=>{
    const events=await rpc('/qa-telegram-notify',{type:'events'});
    const eventId=events[kind==='order'?'orders':'chats']?.[0];
    if(!events.ok||!eventId){info.textContent='TEST ONLY · '+(events.code||'Test event မရှိပါ');return;}
    const r=await rpc('/qa-telegram-notify',{type:'notify',eventKind:kind,eventId});
    info.textContent=r.ok?'TEST ONLY · Telegram '+kind+' အတည်ပြုပြီး'+(r.replayed?' (တစ်ကြိမ်သာ)':''):'TEST ONLY · '+(r.code||'Telegram မအောင်မြင်ပါ');
   });
  }
  if(role.role==='owner'&&role.initialized)button('Admin Test Dashboard',async()=>{
    const r=await rpc('/qa-original-role',{type:'role'});if(!r.ok||r.role!=='owner'||!r.initialized)return;
    await window.tlmLegacyBoundedReady;
    await window.ensureAdminScriptLoaded(true);window.tlmApplyHostedBotControls?.();window.tlmApplyHostedForumControls?.();
    // Versioned logistics policy: the same authoritative config rows used
    // by checkout. Existing admin controls remain, but never write RTDB.
    const logUi=window.tlmLegacyBoundedReadUi;
    let logistics=null;
    const policyJournal='tlm-qa-logistics-pending-v1';
    const logSay=m=>{info.textContent='TEST ONLY · '+m;for(const id of ['qaLogisticsStatus','qaStockPolicyStatus','qaCategoryPolicyStatus']){const e=document.getElementById(id);if(e)e.textContent=info.textContent;}};
    const policyField=id=>document.getElementById(id)?.value?.trim()??'';
    const policyNum=id=>{const x=policyField(id);return x===''?NaN:Number(x);};
    const applyLogistics=()=>{
     if(!logistics?.ok)return;
     const p=logistics.policy;
     Object.assign(botConfig,p.shop_stock_config);minOrderPresets=[...p.shop_min_order_presets.rows];categories=[...p.shop_categories.rows];
     window.deliveryStations=structuredClone(p.shop_delivery_stations.rows);
     window.stationTypes=structuredClone(p.shop_station_types.rows);
     deliveryConfig={companies:p.shop_delivery_config.companies.map(c=>({...structuredClone(c),townships:c.townDetails.map(t=>t.name),fee:c.townDetails[0]?.fee??0,days:c.townDetails[0]?.duration??'',isCod:c.townDetails.every(t=>t.cod)}))};
     syncStockAndMinOrderUI();renderCategoryUI();renderAdminCategoryChips();renderCategoryReorderList();
     if(typeof renderCatalog==='function')renderCatalog();
     if(typeof renderAdminDeliverySettings==='function')renderAdminDeliverySettings();
     if(typeof initTownshipDatalist==='function')initTownshipDatalist();
     if(typeof window.tlmRefreshGroupedDeli==='function')window.tlmRefreshGroupedDeli();
     if(typeof renderAdminStationTypesUI==='function')renderAdminStationTypesUI();
     if(typeof renderAdminStationsDirectory==='function')renderAdminStationsDirectory();
     if(typeof populateStationSelectOptions==='function')populateStationSelectOptions();
    };
    const reloadLogistics=async()=>{try{logistics=await logUi.loadLogistics();if(!logistics.ok)throw Error('logistics_read_unconfirmed');applyLogistics();return true;}catch{logistics=null;logSay('ပို့ဆောင်ရေးစာရင်း မရသေးပါ');return false;}};
    const saveLogistics=async(change,recover=false)=>{
     logSay('မူဝါဒ သိမ်းဆည်းမှု စစ်ဆေးနေပါသည်');
     try{return await navigator.locks.request('tlm-qa-logistics-write',async()=>{
      let pending=JSON.parse(localStorage.getItem(policyJournal)||'null');
      if(pending&&!recover){logSay('ယခင်ပြင်ဆင်ချက် ပြန်စစ်ရန် လိုပါသည်');return false;}
      if(!pending){if(recover||!logistics?.ok){logSay('ပြန်စစ်ရန် မရှိပါ သို့မဟုတ် စာရင်းမရပါ');return false;}const policy=structuredClone(logistics.policy);change(policy);pending={type:'logistics_save',id:'QA-LOG-'+crypto.randomUUID(),guards:logistics.guards,policy};const raw=JSON.stringify(pending);localStorage.setItem(policyJournal,raw);if(localStorage.getItem(policyJournal)!==raw)throw Error('journal_unconfirmed');}
      const r=await logUi.saveLogistics(pending);
      if(!r.ok||r.id!==pending.id){if(['invalid_logistics_policy','logistics_version_changed','logistics_policy_too_large'].includes(r.code)){localStorage.removeItem(policyJournal);await reloadLogistics();}logSay(r.code||'logistics_save_unconfirmed');return false;}
      localStorage.removeItem(policyJournal);const refreshed=await reloadLogistics();logSay(refreshed?'ဆိုင်မူဝါဒ အတည်ပြု သိမ်းပြီးပါပြီ':'သိမ်းပြီးပါပြီ။ စာရင်းပြန်ဖတ်ရန် လိုပါသည်');return true;
     });}catch{logSay('logistics_save_unconfirmed');return false;}
    };
    for(const [tab,id] of [['stockTab','qaStockPolicyStatus'],['productsTab','qaCategoryPolicyStatus'],['logisticsTab','qaLogisticsStatus']]){
     const root=document.getElementById(tab);if(root&&!document.getElementById(id)){const panel=document.createElement('div');panel.style.cssText='padding:10px;border:1px solid #917347;border-radius:7px;margin:5px 0';const status=document.createElement('p');status.id=id;status.setAttribute('role','status');status.textContent='TEST ONLY · မူဝါဒစာရင်း';panel.append(status);for(const [title,fn] of [['မူဝါဒစာရင်း ပြန်ဖတ်မည်',async()=>{if(await reloadLogistics())logSay('မူဝါဒစာရင်း ပြန်ဖတ်ပြီး');}],['မူဝါဒ သိမ်းပြီးမှု ပြန်စစ်မည်',()=>saveLogistics(null,true)]]){const b=document.createElement('button');b.type='button';b.textContent=title;b.onclick=fn;panel.append(b);}root.prepend(panel);}
    }
    window.saveStockAndMinOrderQuickSettings=()=>saveLogistics(p=>{const mode=policyField('cfgStockOutMode');p.shop_stock_config={minOrderAmount:policyNum('cfgMinOrderAmount'),stockOutMode:mode,autoHideOutOfStock:mode==='hide'};});
    window.addMinOrderPresetButton=async()=>{const n=policyNum('newMinOrderPresetInput');if(await saveLogistics(p=>{p.shop_min_order_presets.rows=[...new Set([...p.shop_min_order_presets.rows,n])].sort((a,b)=>a-b);}))document.getElementById('newMinOrderPresetInput').value='';};
    window.deleteMinOrderPreset=(event,idx)=>{event?.stopPropagation();if(minOrderPresets[idx]===0)return;return saveLogistics(p=>{p.shop_min_order_presets.rows.splice(idx,1);});};
    window.addNewCategoryFromAdmin=async()=>{const value=policyField('newCategoryQuickInput');if(value&&await saveLogistics(p=>{p.shop_categories.rows.push(value);}))document.getElementById('newCategoryQuickInput').value='';};
    window.deleteCategoryFromAdmin=(event,name)=>{event?.stopPropagation();if(confirm('TEST ONLY · အမျိုးအစားဖယ်ရှားမည်?'))return saveLogistics(p=>{p.shop_categories.rows=p.shop_categories.rows.filter(x=>x!==name);});};
    window.moveCategoryOrder=(idx,delta)=>saveLogistics(p=>{const a=p.shop_categories.rows,j=idx+delta;if(!Number.isInteger(idx)||j<0||j>=a.length)return;[a[idx],a[j]]=[a[j],a[idx]];});
    window.saveCategories=()=>saveLogistics(p=>{p.shop_categories.rows=[...categories];});
    window.addNewStationTypeConfig=async()=>{const name=policyField('newCustomTypeTitle'),prefix=policyField('newCustomTypePrefix')||'TEST';if(await saveLogistics(p=>p.shop_station_types.rows.push({id:'type_'+crypto.randomUUID(),name,prefix,badgeBg:'#f59e0b',badgeColor:'#000'}))){document.getElementById('newCustomTypeTitle').value='';document.getElementById('newCustomTypePrefix').value='';}};
    window.deleteStationTypeConfig=idx=>{if(confirm('TEST ONLY · အမျိုးအစားဖယ်ရှားမည်?'))return saveLogistics(p=>{p.shop_station_types.rows.splice(idx,1);});};
    window.saveNewDeliveryStationFromAdmin=async()=>{
      const idx=editingStationIdx,phone=[...document.querySelectorAll('#stationPhoneInputsContainer .station-phone-input')].map(i=>i.value.trim()).filter(Boolean).join(', '),township=policyField('newStationTownship');
      if(await saveLogistics(p=>{const old=p.shop_delivery_stations.rows[idx],row={id:old?.id||'st_'+crypto.randomUUID(),type:policyField('newStationTypeSelect'),name:policyField('newStationNameInput'),phone,address:policyField('newStationAddressInput'),township,destinations:township.split(/[,၊\n]/).map(x=>x.trim()).filter(Boolean),duration:policyField('newStationDuration'),deliFee:policyField('newStationDeliFee')===''?0:policyNum('newStationDeliFee'),deliNote:policyField('newStationDeliNote')};if(idx!==null&&old)p.shop_delivery_stations.rows[idx]=row;else p.shop_delivery_stations.rows.push(row);}))cancelStationEdit();
    };
    window.deleteDeliveryStation=idx=>{if(confirm('TEST ONLY · ဂိတ်စာရင်းမှ ဖယ်ရှားမည်?'))return saveLogistics(p=>{p.shop_delivery_stations.rows.splice(idx,1);});};
    window.saveDeliveryConfig=()=>saveLogistics(p=>{p.shop_delivery_config={companies:deliveryConfig.companies.map(c=>({id:c.id,name:c.name,townDetails:(c.townDetails||[]).map(t=>({name:t.name,fee:t.fee,cod:t.cod,...(t.duration!==undefined?{duration:t.duration}:{})}))}))};});
    window.addDeliveryCompany=()=>saveLogistics(p=>p.shop_delivery_config.companies.push({id:'qa_'+crypto.randomUUID(),name:'TEST delivery',townDetails:[{name:'TEST township',fee:0,cod:true}]}));
    window.addNewTownToCompany=async idx=>{const t={name:policyField('newTownName_'+idx),fee:policyNum('newTownFee_'+idx),duration:policyField('newTownDuration_'+idx),cod:!!document.getElementById('newTownCod_'+idx)?.checked};if(await saveLogistics(p=>{const a=p.shop_delivery_config.companies[idx].townDetails,i=a.findIndex(x=>x.name.normalize('NFC')===t.name.normalize('NFC'));if(i<0)a.push(t);else a[i]=t;}))document.getElementById('newTownName_'+idx).value='';};
    window.saveCentralSettings=()=>logSay('TEST ONLY · ဤမူဝါဒခလုတ်များဖြင့် သီးခြား သိမ်းပါ');
    window.saveLogisticsSettingsToCloud=()=>logSay('TEST ONLY · carrier မြို့နယ်နှုန်းထားကို သီးခြား သိမ်းပါ');
    await reloadLogistics();
    // Private CRM review. No note or phone-based balance is persisted to
    // localStorage or shared with a shopper; session journal is synthetic-only.
    let currentCustomer=null;
    const crmJournal='tlm-qa-customer-pending-v1';
    const crmStatus=m=>{info.textContent='TEST ONLY · '+m;const e=document.getElementById('qaCustomerStatus');if(e)e.textContent=info.textContent;};
    const loadCrm=async()=>{crmStatus('ဝယ်သူစာရင်း ပြန်ဖတ်နေပါသည်');try{const r=await logUi.loadCustomerRecords();if(!r.ok)throw Error('customer_read_unconfirmed');window.tlmQaCustomerNotes=Object.fromEntries(r.rows.map(x=>[x.phone,x.note]));window.tlmQaCustomerBalances=Object.fromEntries(r.rows.filter(x=>x.member).map(x=>[x.phone,x.member.points]));if(typeof renderAdminCustomers==='function')renderAdminCustomers();crmStatus('ဝယ်သူစာရင်း အတည်ပြုဖတ်ပြီး');return true;}catch{window.tlmQaCustomerNotes={};window.tlmQaCustomerBalances={};crmStatus('ဝယ်သူမှတ်တမ်း ပြန်ဖတ်၍မရပါ');return false;}};
    const crmPanel=document.createElement('div');crmPanel.id='qaCustomerPanel';crmPanel.style.cssText='padding:12px;border:1px solid #ad924e;border-radius:8px;color:#ffe7a4;margin:8px 0';
    const crmHead=document.createElement('h4');crmHead.textContent='TEST ONLY · ဝယ်သူ သီးသန့်မှတ်တမ်း / Points';crmPanel.append(crmHead);
    const crmInfo=document.createElement('p');crmInfo.id='qaCustomerStatus';crmInfo.setAttribute('role','status');crmInfo.textContent='ဝယ်သူကို ရွေးပါ';crmPanel.append(crmInfo);
    const crmField=(tag,id,label,type)=>{const l=document.createElement('label');l.textContent=label;const e=document.createElement(tag);e.id=id;if(type)e.type=type;e.setAttribute('aria-label',label);l.append(e);crmPanel.append(l,document.createElement('br'));return e;};
    const crmPhone=crmField('input','qaCustomerPhone','TEST ဝယ်သူ ဖုန်း','text');crmPhone.readOnly=true;
    const crmNote=crmField('textarea','qaCustomerNote','TEST သီးသန့် မှတ်ချက်');
    const crmRisk=crmField('input','qaCustomerRisk','TEST သတိပြုရန် (ပိုင်ရှင်သာ)','checkbox');
    const crmDelta=crmField('input','qaCustomerDelta','TEST Points တိုး/နှုတ်','number');crmDelta.step='1';
    const crmReason=crmField('input','qaCustomerReason','TEST အကြောင်းပြချက်','text');
    const crmBalance=document.createElement('p');crmBalance.id='qaCustomerBalance';crmPanel.append(crmBalance);
    const crmLoad=async phone=>{const p=String(phone||'').replace(/[^0-9]/g,'');const r=await logUi.loadCustomerRecord(p).catch(()=>null);currentCustomer=r?.ok?r.row:null;crmPhone.value=p;crmNote.value=currentCustomer?.note.note??'';crmRisk.checked=currentCustomer?.note.isRisk??false;crmDelta.value='';crmReason.value='';crmBalance.textContent=currentCustomer?.member?'Points လက်ကျန်: '+currentCustomer.member.points:currentCustomer?.memberReview?'Member ခွဲခြားရန် လိုပါသည်':'Member Points အတည်မပြုရသေးပါ';crmSayDisabled();if(!currentCustomer)crmStatus('ဝယ်သူမှတ်တမ်း မတွေ့ပါ');else crmStatus('သီးသန့်စာရင်း အတည်ပြုဖတ်ပြီး');};
    const crmSave=async(kind,recover=false)=>{
     crmStatus('သိမ်းဆည်းမှု စစ်ဆေးနေပါသည်');
     try{return await navigator.locks.request('tlm-qa-customer-write',async()=>{
      let pending=JSON.parse(sessionStorage.getItem(crmJournal)||'null');
      if(pending&&!recover){crmStatus('ယခင်သိမ်းဆည်းမှု အရင်ပြန်စစ်ပါ');return;}
      if(!pending){
       if(recover||!currentCustomer){crmStatus('ပြန်စစ်ရန် မှတ်တမ်းမရှိပါ');return;}
       const r=currentCustomer,m=r.member,delta=crmDelta.value===''?NaN:Number(crmDelta.value);
       if(kind==='points'&&(!m||!Number.isSafeInteger(delta)||!delta)){crmStatus('Points သတ်မှတ်ချက် ပြန်စစ်ပါ');return;}
       pending=kind==='note'?{type:'customer_note_save',id:'QA-CUSTOMER-'+crypto.randomUUID(),phone:r.phone,expectedVersion:r.note.version,note:crmNote.value.trim(),isRisk:crmRisk.checked}:{type:'customer_points_adjust',id:'QA-CUSTOMER-'+crypto.randomUUID(),phone:r.phone,memberCode:m.code,expectedVersion:m.version,before:m.points,after:m.points+delta,delta,reason:crmReason.value.trim()};
       const raw=JSON.stringify(pending);sessionStorage.setItem(crmJournal,raw);if(sessionStorage.getItem(crmJournal)!==raw)throw Error('customer_journal_unconfirmed');
      }
      const r=await logUi.saveCustomerRecord(pending);
      if(!r.ok||r.id!==pending.id){if(['invalid_customer_command','customer_version_changed','customer_not_found'].includes(r.code)){sessionStorage.removeItem(crmJournal);await crmLoad(pending.phone);}crmStatus(r.code||'customer_save_unconfirmed');return;}
      sessionStorage.removeItem(crmJournal);await loadCrm();await crmLoad(pending.phone);crmStatus('ဝယ်သူမှတ်တမ်း အတည်ပြု သိမ်းပြီးပါပြီ');
     });}catch{crmStatus('customer_save_unconfirmed');}
    };
    const crmButton=(name,fn)=>{const b=document.createElement('button');b.type='button';b.textContent=name;b.onclick=fn;crmPanel.append(b);return b;};
    const saveNote=crmButton('TEST မှတ်ချက် သိမ်းမည်',()=>crmSave('note'));
    const savePts=crmButton('TEST Points အတည်ပြုမည်',()=>crmSave('points'));
    crmButton('TEST သိမ်းပြီးမှု ပြန်စစ်မည်',()=>crmSave(null,true));
    crmButton('TEST ဝယ်သူစာရင်း ပြန်ဖတ်မည်',loadCrm);
    function crmSayDisabled(){saveNote.disabled=!currentCustomer;savePts.disabled=!currentCustomer?.member;crmDelta.disabled=!currentCustomer?.member;crmReason.disabled=!currentCustomer?.member;}
    crmSayDisabled();
    const crmRoot=document.getElementById('customersTab');document.getElementById('qaCustomerPanel')?.remove();crmRoot.prepend(crmPanel);
    const chooseCustomer=async phone=>{await crmLoad(phone);crmPanel.scrollIntoView({block:'start'});};
    window.toggleCustomerPeek=(expandId,chevId)=>{if(!/^custPeek_[0-9]+$/.test(expandId)||!/^custChev_[0-9]+$/.test(chevId))return;const box=document.getElementById(expandId),icon=document.getElementById(chevId);if(!box||!crmRoot.contains(box))return;const open=getComputedStyle(box).display==='none';box.style.display=open?'block':'none';if(icon)icon.style.transform=open?'rotate(180deg)':'';};
    window.editAdminCustomerNote=(phone)=>chooseCustomer(phone);
    window.openAdminPointAdjustModal=(phone)=>chooseCustomer(phone);
    window.tlmRefreshCustomerRecords=loadCrm;
    window.saveLoyaltySettingsToFirebase=()=>crmStatus('TEST ONLY · historical point calculation မဖွင့်ပါ၊ member ledger ကိုသာ သုံးထားသည်');
    window.toggleLoyaltyMasterSwitch=()=>crmStatus('TEST ONLY · historical point calculation မဖွင့်ပါ');
    await loadCrm();
    // Owner promotion tools: edit only metadata, never the server's use counter.
    const promoJournal='tlm-qa-promo-pending-v1';let promotion=null,editingCoupon=null;
    const promoRoot=document.getElementById('discountsTab'),promoPanel=document.createElement('div');promoPanel.id='qaPromoPolicyPanel';promoPanel.style.cssText='padding:12px;border:1px solid #917347;border-radius:8px;color:#ffe7a4;margin:8px 0';
    const promoStatus=document.createElement('p');promoStatus.id='qaPromoPolicyStatus';promoStatus.setAttribute('role','status');promoStatus.textContent='TEST ONLY · Coupon / အခမဲ့လက်ဆောင်';promoPanel.append(promoStatus);
    const promoSay=m=>{promoStatus.textContent='TEST ONLY · '+m;info.textContent=promoStatus.textContent;};
    const promoInput=(id,label,type)=>{const l=document.createElement('label');l.textContent=label;const v=document.createElement('input');v.id=id;v.type=type;v.setAttribute('aria-label',label);l.append(v);promoPanel.append(l,document.createElement('br'));return v;};
    const pe=promoInput('qaGiftEnabled','TEST Gift ဖွင့်မည်','checkbox'),pm=document.createElement('select');pm.id='qaGiftMode';for(const s of ['choice','auto']){const o=document.createElement('option');o.value=s;o.textContent=s;pm.append(o);}promoPanel.append(pm);
    const pmin=promoInput('qaGiftMinimum','TEST အနည်းဆုံးဝယ်ငွေ','number'),ptier=promoInput('qaGiftTier2','TEST အဆင့် ၂ ဝယ်ငွေ','number'),pallow=promoInput('qaGiftAllowPromo','TEST Coupon နှင့်တွဲခွင့်','checkbox'),ptitle=promoInput('qaGiftTitle','TEST လက်ဆောင်ခေါင်းစဉ်','text');
    const pg=document.createElement('select');pg.id='qaGiftProduct';pg.setAttribute('aria-label','TEST လက်ဆောင် Stock');promoPanel.append(pg);
    const giftList=document.createElement('div');giftList.id='qaAdminGiftList';promoPanel.append(giftList);
    let draftGifts=[];
    const btn=(label,fn,dest=promoPanel)=>{const b=document.createElement('button');b.type='button';b.textContent=label;b.onclick=fn;dest.append(b);return b;};
    const renderDraft=()=>{giftList.replaceChildren();for(const g of draftGifts){const p=document.createElement('p');p.textContent=(products.find(x=>x.id===g.productId)?.name||g.productId)+(g.variant?' · '+g.variant:'');btn('TEST ဖယ်ရှားမည်',()=>{draftGifts=draftGifts.filter(x=>x.id!==g.id);renderDraft();},p);giftList.append(p);}};
    btn('TEST Stock လက်ဆောင်ထည့်မည်',()=>{if(!pg.value)return;const [productId,variant]=JSON.parse(pg.value);if(draftGifts.some(g=>g.productId===productId&&g.variant===variant))return;draftGifts.push({id:'QA-GIFT-'+crypto.randomUUID(),type:'inventory',productId,variant,tier:Number(document.getElementById('qaGiftTierSelect')?.value||1)});renderDraft();});
    const tierSelect=document.createElement('select');tierSelect.id='qaGiftTierSelect';for(const t of [1,2]){const o=document.createElement('option');o.value=String(t);o.textContent='Tier '+t;tierSelect.append(o);}pg.after(tierSelect); // tier is set from the selector in the add handler below
    let reloadPromo,writePromo;
    const selectCoupon=row=>{editingCoupon=row;for(const [id,val] of Object.entries({newDiscountCode:row.code,newDiscountCategory:row.category,newDiscountType:row.type,newDiscountVal:row.val,newDiscountLimit:row.limit,newDiscountExpiry:row.expiry?row.expiry.split('-').reverse().join('/') : ''})){const el=document.getElementById(id);if(el)el.value=val;}promoSay('Coupon ပြင်ဆင်ရန် ရွေးထားပါသည်');};
    const renderCoupons=()=>{const box=document.getElementById('adminDiscountsList');if(!box)return;box.replaceChildren();for(const row of promotion?.coupons??[]){if(policyField('couponSearchInput')&&!row.code.includes(policyField('couponSearchInput').toUpperCase()))continue;const p=document.createElement('div');p.style.cssText='border:1px solid #334155;padding:8px;margin:5px 0';const t=document.createElement('span');t.textContent=row.code+' · '+row.category+' · '+row.val+' · used '+row.used+'/'+(row.limit||'∞')+(row.paused?' · paused':'');p.append(t);btn('TEST ပြင်မည်',()=>selectCoupon(row),p);btn(row.paused?'TEST ပြန်ဖွင့်မည်':'TEST ခေတ္တပိတ်မည်',()=>{const {used,version,...body}=row;return writePromo('coupon_save',version,{...body,paused:!row.paused});},p);box.append(p);}};
    reloadPromo=async()=>{const r=await logUi.loadPromoPolicy().catch(()=>null);if(!r?.ok){promotion=null;promoSay('Promotion စာရင်း မရသေးပါ');return false;}promotion=r;editingCoupon=null;const b=r.gift.body;pe.checked=b.enabled;pm.value=b.mode;pmin.value=b.minSpend;ptier.value=b.tier2MinSpend;pallow.checked=b.allowWithPromo;ptitle.value=b.title;draftGifts=structuredClone(b.gifts);pg.replaceChildren();for(const p of products.filter(x=>!x.stockArchived&&!x.isHidden)){for(const variant of (p.colors?.length?p.colors:[''])){const o=document.createElement('option');o.value=JSON.stringify([p.id,variant]);o.textContent=p.name+(variant?' · '+variant:'');pg.append(o);}}renderDraft();renderCoupons();promoSay('Promotion စာရင်း အတည်ပြုဖတ်ပြီး');return true;};
    writePromo=async(type,expectedVersion,body,recover=false)=>{
     promoSay('Promotion သိမ်းဆည်းမှု စစ်နေပါသည်');
     try{return await navigator.locks.request('tlm-qa-promo-write',async()=>{
      let pending=JSON.parse(sessionStorage.getItem(promoJournal)||'null');if(pending&&!recover){promoSay('ယခင်သိမ်းဆည်းမှု ပြန်စစ်ပါ');return false;}
      if(!pending){if(recover||!promotion){promoSay('စာရင်းပြန်ဖတ်ရန် လိုပါသည်');return false;}pending={type,id:'QA-PROMO-'+crypto.randomUUID(),expectedVersion,body};const raw=JSON.stringify(pending);sessionStorage.setItem(promoJournal,raw);if(sessionStorage.getItem(promoJournal)!==raw)throw Error('promo_journal_unconfirmed');}
      const r=await logUi.savePromoPolicy(pending);if(!r.ok||r.id!==pending.id){if(['invalid_promo_policy','promo_version_changed','coupon_limit_below_used','gift_product_unavailable'].includes(r.code)){sessionStorage.removeItem(promoJournal);await reloadPromo();}promoSay(r.code||'promo_save_unconfirmed');return false;}
      sessionStorage.removeItem(promoJournal);await reloadPromo();promoSay('Promotion အတည်ပြု သိမ်းပြီးပါပြီ');return true;
     });}catch{promoSay('promo_save_unconfirmed');return false;}
    };
    btn('TEST Gift အတည်ပြု သိမ်းမည်',()=>writePromo('gift_save',promotion?.gift.version,{enabled:pe.checked,mode:pm.value,minSpend:pmin.value===''?NaN:Number(pmin.value),tier2MinSpend:ptier.value===''?0:Number(ptier.value),allowWithPromo:pallow.checked,title:ptitle.value.trim(),gifts:draftGifts}));
    btn('TEST Promotion ပြန်ဖတ်မည်',reloadPromo);btn('TEST Promotion သိမ်းပြီးမှု ပြန်စစ်မည်',()=>writePromo(null,null,null,true));
    document.getElementById('qaPromoPolicyPanel')?.remove();promoRoot.prepend(promoPanel);
    const cat=document.getElementById('newDiscountCategory');if(cat){cat.replaceChildren();for(const name of ['discount','deli']){const o=document.createElement('option');o.value=name;o.textContent=name;cat.append(o);}}
    window.renderDiscountsList=renderCoupons;window.setCouponFilterTab=renderCoupons;window.addCustomCouponCategory=()=>promoSay('TEST ONLY · discount / deli သာ');window.deleteCustomCouponCategory=window.addCustomCouponCategory;
    window.addDiscountCode=async()=>{const exp=policyField('newDiscountExpiry'),parts=/^(\d{2})\/(\d{2})\/(\d{4})$/.exec(exp),code=policyField('newDiscountCode').toUpperCase();
     if(editingCoupon&&editingCoupon.code!==code||!editingCoupon&&promotion?.coupons.some(c=>c.code===code)){promoSay('ရှိပြီးသား coupon ကို ပြင်ရန် ရွေးပါ');return;}
     const b={code,category:policyField('newDiscountCategory'),type:policyField('newDiscountType'),val:policyNum('newDiscountVal'),limit:policyField('newDiscountLimit')===''?0:policyNum('newDiscountLimit'),expiry:parts?parts[3]+'-'+parts[2]+'-'+parts[1]:exp,paused:editingCoupon?.paused??false,active:editingCoupon?.active??true};
     if(await writePromo('coupon_save',editingCoupon?.version??-1,b))document.getElementById('newDiscountCode').value='';
    };
    window.saveDiscounts=()=>promoSay('TEST ONLY · versioned Coupon ခလုတ် သုံးပါ');
    window.saveFocCampaignSettings=()=>promoSay('TEST ONLY · Gift အတည်ပြုသိမ်းမည် ခလုတ်သုံးပါ');window.addCustomManualFocGiftWithMedia=()=>promoSay('TEST ONLY · Stock ရှိသော လက်ဆောင်သာ');
    window.sendSmartCouponCard=async()=>{
     if(!await reloadPromo())return;const r=promotion.coupons.filter(c=>c.active&&!c.paused&&(!c.limit||c.used<c.limit)&&(!c.expiry||c.expiry>=new Date().toISOString().slice(0,10)));
     const input=document.getElementById('adminChatReplyInput');if(!input||!r.length){promoSay('TEST အသုံးပြုနိုင်သော Coupon မရှိပါ');return;}
     document.getElementById('qaChatCouponDraft')?.remove();const box=document.createElement('div');box.id='qaChatCouponDraft';box.style.cssText='padding:8px;border:1px solid #917347';const sel=document.createElement('select');sel.setAttribute('aria-label','TEST Coupon ရွေးပါ');for(const c of r){const o=document.createElement('option');o.value=c.code;o.textContent=c.code+' · '+c.val+(c.type==='percent'?'%':' Ks');sel.append(o);}box.append(sel);btn('TEST Coupon စာသားဖြည့်မည်',()=>{const c=r.find(x=>x.code===sel.value);if(c){input.value='TEST ONLY · Coupon '+c.code+' · '+c.val+(c.type==='percent'?'%':' Ks');input.dispatchEvent(new Event('input',{bubbles:true}));box.remove();}},box);input.before(box);
    };
    window.dispatchChatCoupon=()=>promoSay('TEST ONLY · သီးခြား Coupon စာသားဖြည့်ခလုတ် သုံးပါ');
    window.sendSmartProductCard=(_session,p)=>{const input=document.getElementById('adminChatReplyInput');if(input&&p){input.value='TEST ONLY · '+String(p.name||'')+' · '+Number(p.price||0)+' Ks';input.dispatchEvent(new Event('input',{bubbles:true}));}};
    const chatDraftInput=document.getElementById('adminChatReplyInput');if(chatDraftInput&&!document.getElementById('qaChatDraftTools')){const tools=document.createElement('div');tools.id='qaChatDraftTools';tools.style.cssText='display:flex;gap:6px;flex-wrap:wrap';btn('TEST Coupon စာသားရွေးမည်',()=>window.sendSmartCouponCard(),tools);btn('TEST KBZPay စာသား',()=>window.sendSmartQrCard(null,'kpay'),tools);btn('TEST WavePay စာသား',()=>window.sendSmartQrCard(null,'wave'),tools);chatDraftInput.before(tools);}
    window.tlmRefreshPromoPolicy=reloadPromo;
    await reloadPromo();
    // Replace legacy RTDB inbox observers with the authenticated private list.
    // The original conversation detail and reply controls reuse the bounded UI.
    let inboxMode='active';
    const renderPrivateInbox=async()=>{
      const list=document.getElementById('adminChatSessionsListContainer'),ui=window.tlmLegacyPrivateChatUi;
      if(!list||!ui)return;
      const r=await ui.list().catch(()=>null);list.replaceChildren();
      const status=document.createElement('p');
      if(!r?.ok){status.textContent='Test Inbox ဖတ်၍မရပါ';list.append(status);return;}
      _adminChatsCache=Object.fromEntries(r.rows.map(x=>[x.id,{lastUpdate:x.last_update,status:x.status==='closed'?'done':'active',version:x.version}]));
      const rows=r.rows.filter(x=>inboxMode==='done'?x.status==='closed':x.status==='open');
      if(!rows.length){status.textContent='စမ်းသပ် စကားဝိုင်း မရှိသေးပါ';list.append(status);return;}
      for(const row of rows){
       const b=document.createElement('button');b.type='button';b.style.cssText='display:block;width:100%;padding:8px;margin:4px 0;overflow-wrap:anywhere;white-space:normal;color:#ffe7a4;background:#1e293b;border:1px solid #475569;border-radius:6px;text-align:left';b.textContent=row.id;b.dataset.chatSession=row.id;b.onclick=()=>selectAdminChatSession(row.id);list.append(b);
      }
    };
    window.renderAdminChatSessionsList=renderPrivateInbox;window.fastRenderAdminChatList=renderPrivateInbox;
    window.setAdminChatFilter=mode=>{inboxMode=mode==='done'?'done':'active';return renderPrivateInbox();};
    const catalog=await window.tlmLegacyBoundedReadUi.loadCatalog({admin:true});
    if(!catalog.ok)return;products=catalog.rows;
    const history=await window.fetchAdminOrdersWithPin();
    if(!history.ok)return;
    bar.style.zIndex='1';window.openModal('adminModal');if(typeof renderAdminProducts==='function')renderAdminProducts();if(typeof renderAdminOrders==='function')renderAdminOrders();
    // Legacy performance wrappers can leave the initially opened product tab
    // visible because important display overrides survive the normal switch.
    const admin=document.getElementById('adminModal');
    if(!document.getElementById('qa-admin-status')){
     const status=document.createElement('div');status.id='qa-admin-status';status.setAttribute('role','status');status.style.cssText='padding:8px;color:#ffe7a4;background:#702d15;text-align:center';status.textContent='TEST ONLY · စမ်းသပ် Admin';
     (admin.querySelector('.modal-content')||admin).prepend(status);
    }
    await window.tlmRefreshSupplierValuation?.();
    if(!admin.dataset.qaTabsBound){
     admin.dataset.qaTabsBound='1';
     admin.addEventListener('click',async e=>{
      const nav=e.target.closest?.('button.admin-nav-btn');if(!nav)return;
      const m=/switchAdminTab\('([A-Za-z0-9_]+)'/.exec(nav.getAttribute('onclick')||'');if(!m)return;
      const selected=admin.querySelector('#'+m[1]+'.admin-tab');if(!selected)return;
      e.preventDefault();e.stopImmediatePropagation();
      const who=await rpc('/qa-original-role',{type:'role'});if(!who.ok||who.role!=='owner')return;
      for(const t of admin.querySelectorAll('.admin-tab')){t.classList.toggle('active',t===selected);t.style.setProperty('display',t===selected?'block':'none','important');}
      for(const b of admin.querySelectorAll('.admin-nav-btn'))b.classList.toggle('active',b===nav);
      if(m[1]==='ordersTab'){await window.fetchAdminOrdersWithPin();if(typeof renderAdminOrders==='function')renderAdminOrders();}
      else if(m[1]==='productsTab'&&typeof renderAdminProducts==='function'){renderAdminProducts();await window.tlmRefreshSupplierValuation?.();}
      else if(m[1]==='customersTab'&&typeof renderAdminCustomers==='function'){await window.tlmRefreshCustomerRecords?.();}
      else if(m[1]==='liveChatAdminTab'&&typeof renderAdminChatSessionsList==='function')renderAdminChatSessionsList();
      else if(m[1]==='stockTab'&&typeof renderStockTable==='function'){renderStockTable();await window.tlmRefreshSupplierValuation?.();}
      else if(m[1]==='analyticsTab'&&typeof renderAnalytics==='function')renderAnalytics();
      else if(m[1]==='discountsTab')await window.tlmRefreshPromoPolicy?.();
      else if(m[1]==='communityTab')await window.tlmRefreshHostedForum?.().catch(()=>{});
      else if(['articleTab','newsTab','autoReplyTab'].includes(m[1]))await window.tlmRefreshHostedContent?.().catch(()=>{});
     },true);
    }
  });
 });
})();
