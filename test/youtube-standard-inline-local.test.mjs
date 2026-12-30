import test from 'node:test';import assert from 'node:assert/strict';import vm from 'node:vm';import {readFile} from 'node:fs/promises';
const root=new URL('../',import.meta.url), source=await readFile(new URL('original/runtime.mjs',root),'utf8'),headers=await readFile(new URL('_headers',root),'utf8');
const css=await readFile(new URL('original/css/luxury-theme.css',root),'utf8'),origin='https://www.tolimolimyanmar.com';
const selector=source.slice(source.indexOf('function publicVideo(x){'),source.indexOf('\nfunction details(p){'));
const branchStart=source.indexOf(' else if(item.video){const player=mediaPlayer(item.video);const startEmbed='),branchEnd=source.indexOf('\n else {const zoom=',branchStart);
assert.ok(branchStart>0&&branchEnd>branchStart);
const branch=source.slice(branchStart,branchEnd).replace(/^ else if/,'if');
const fake='FIXTUREabcd';
function selectorFor(origin){const c={URL,location:{origin}};vm.runInNewContext(selector+';globalThis.select=(x)=>{const u=publicVideo(x);return u?mediaPlayer(u):null};',c);return c.select;}
await test('only canonical production, strict validated YouTube ID, exact origin and one-tap parameters',()=>{
 for(const site of [origin,'https://tolimolimyanmar.com','https://example.invalid','http://www.tolimolimyanmar.com','https://www.tolimolimyanmar.com.evil.invalid']){
  const choose=selectorFor(site),approved=site===origin||site==='https://tolimolimyanmar.com';
  for(const input of ['https://youtu.be/'+fake,'https://www.youtube.com/watch?v='+fake+'&t=30','https://m.youtube.com/shorts/'+fake,'https://youtube.com/embed/'+fake]){
   const p=choose(input),u=new URL(p.embed);assert.equal(p.standardYoutube,approved);assert.equal(u.origin,approved?'https://www.youtube.com':'https://www.youtube-nocookie.com');assert.equal(u.pathname,'/embed/'+fake);assert.equal(u.searchParams.get('origin'),approved?site:null);assert.equal(u.searchParams.get('autoplay'),approved?'1':'0');assert.equal(u.searchParams.get('playsinline'),approved?'1':null);assert.equal(p.referrerPolicy,approved?'strict-origin-when-cross-origin':'no-referrer');assert.doesNotMatch(u.href,/t=30|v=|https%3A%2F%2Fexample/);
  }
  for(const input of ['http://www.youtube.com/watch?v='+fake,'https://www.youtube.com/watch?v='+fake+'&token=PRIVATE','https://u:p@youtube.com/watch?v='+fake,'https://www.youtube.com/watch?v='+fake+'#private'])assert.equal(choose(input),null);
  for(const input of ['https://youtube.com.evil.invalid/watch?v='+fake,'https://youtu.be/'+fake+'/x','https://youtube.com/watch?v=short'])assert.equal(choose(input)?.standardYoutube,undefined);
 }
});
function setup({trusted=true,playRequested=true,muted=false,blur=false,notice=false,input='https://youtu.be/'+fake}={}){
 const nodes=[],created=[],notes=[];const media={children:[],querySelector(s){return this.children.find(n=>'.'+n.className===s);},replaceChildren(){this.children=[];},classList:{add(){}},append(f){this.children.push(f);}};
 const mk=tag=>({tag,className:'',attrs:{},setAttribute(k,v){this.attrs[k]=v;},remove(){media.children=media.children.filter(x=>x!==this);}});
 const add=(root,tag,label,cls='')=>{const n=mk(tag);n.text=label;n.className=cls;root.children.push(n);nodes.push(n);return n;};
 const button=(root,label,fn)=>{const b=add(root,'button',label);b.onclick=fn;return b;};
 const ctx={URL,location:{origin},document:{body:{classList:{contains:()=>blur}},createElement(tag){assert.equal(tag,'iframe');const f=mk(tag);Object.defineProperty(f,'src',{set(value){assert.equal(f.referrerPolicy, input.includes('youtu')?'strict-origin-when-cross-origin':'no-referrer');assert.equal(f.attrs.sandbox,'allow-scripts allow-same-origin allow-presentation');f.url=value;},get(){return f.url;}});created.push(f);return f;}},
 media,add,button,shopVideoMuted:muted,youtubeNotice:{id:'shopYouTubeConsent',hidden:notice},note:m=>notes.push(m),tr:(my,en)=>my,setVideoMuted:v=>ctx.shopVideoMuted=v,p:{videoOrientation:'9:16'},item:{video:new URL(input)},playRequested,gesture:{isTrusted:trusted}};
 vm.runInNewContext(selector+';'+branch,ctx);
 return {created,media,nodes,notes,ctx,click:trusted=>nodes.find(n=>n.className==='shop-video-play')?.onclick({isTrusted:trusted})};
}
await test('real provider branch constructs exactly one sandboxed iframe from trusted one-tap only',()=>{
 const f=setup();assert.equal(f.created.length,1);const v=f.created[0];assert.equal(v.src,'https://www.youtube.com/embed/'+fake+'?autoplay=1&playsinline=1&origin=https%3A%2F%2Fwww.tolimolimyanmar.com');assert.equal(v.attrs.allow,'fullscreen; encrypted-media; autoplay');assert.equal(v.allowFullscreen,true);assert.equal(f.media.children.filter(n=>n.tag==='iframe').length,1);const fallback=f.media.children.find(n=>n.className==='shop-video-link');assert.equal(fallback.rel,'noopener noreferrer');assert.equal(fallback.target,'_blank');
 for(const options of [{trusted:false},{notice:true},{muted:true},{blur:true},{playRequested:false}])assert.equal(setup(options).created.length,0);
 const z=setup({playRequested:false});assert.equal(z.created.length,0);z.click(false);assert.equal(z.created.length,0);z.click(true);assert.equal(z.created.length,1);
});
await test('other existing provider branch unchanged: explicit button, no autoplay permission, no referer',()=>{
 for(const input of ['https://iframe.mediadelivery.net/embed/123/aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee','https://vimeo.com/12345678']){
  const f=setup({input,playRequested:false});assert.equal(f.created.length,0);f.click(true);assert.equal(f.created.length,1);const v=f.created[0];assert.equal(v.attrs.allow,'fullscreen; encrypted-media');assert.equal(v.referrerPolicy,'no-referrer');assert.match(v.src,/autoplay=(0|false)$/);
 }
});
await test('notice is inserted before thumbnail list, linked to standard selection and guarded native event; direct path unchanged',()=>{
 assert.ok(source.indexOf("youtubeNotice.id='shopYouTubeConsent'")<source.indexOf("thumbs.id='detailGalleryThumbs'"));
 assert.match(source,/youtubeNotice\.hidden=!items\.some/);assert.match(source,/နှိပ်ခြင်းဖြင့် သဘောတူပါသည်/);
 assert.match(source,/event=>selectMedia\(i,Boolean\(player.direct\|\|player.standardYoutube\),event\)/);
 assert.match(source,/if\(player.standardYoutube\)b.setAttribute\('aria-describedby',youtubeNotice.id\)/);assert.match(source,/event\?\.isTrusted/);
 assert.match(source,/v\.playsInline=true/);assert.match(source,/result=v\.play\(\)/);assert.match(source,/if\(playRequested\)start\(\)/);
 assert.match(css,/shop-youtube-consent\[hidden\]\{display:none!important\}/);
});
await test('explicit customer routes only; exact prior global frame-src, no wildcard addition or owner grant',()=>{
 const blocks=headers.trim().split(/\n(?=\/)/g),first=blocks[0],policy=first.match(/Content-Security-Policy: (.+)/)[1];const expanded=policy.replace('https://www.youtube-nocookie.com','https://www.youtube-nocookie.com https://www.youtube.com');
 assert.doesNotMatch(first,/https:\/\/www\.youtube\.com(?:;|\s)/);assert.match(first,/Referrer-Policy: no-referrer/);
 const names=['/','/index.html','/original/','/original/index.html'];
 for(const path of names){const selected=blocks.filter(b=>b.split('\n')[0]===path);assert.equal(selected.length,1);assert.equal(selected[0].trim(),path+'\n  ! Content-Security-Policy\n  Content-Security-Policy: '+expanded);}
 assert.equal(blocks.filter(x=>x.includes('https://www.youtube.com ')).length,4);
});
