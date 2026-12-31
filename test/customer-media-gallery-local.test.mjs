import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFile} from 'node:fs/promises';
import {setStorefrontImage,storefrontImagePlaceholder} from '../client/existing-storefront-ui.mjs';
const src=await readFile(new URL('../original/runtime.mjs',import.meta.url),'utf8'),css=await readFile(new URL('../original/css/luxury-theme.css',import.meta.url),'utf8');
const eventBranch=src.slice(src.indexOf('for(const surface of [media,mediaNav]){'),src.indexOf('\nconst videoActions=add(gallery'));
assert.ok(eventBranch.startsWith('for(const surface'));
function surface(){
 const listeners={};
 return {listeners,addEventListener(type,fn){listeners[type]=fn;},setPointerCapture(){},fire(type,e={}){listeners[type]({...e,target:e.target??this});},closest(){return null;}};
}
function gestureFixture(){
 const media=surface(),mediaNav=surface(),steps=[];
 vm.runInNewContext(eventBranch,{media,mediaNav,galleryStep:d=>steps.push(d)});
 function swipe(s,x,y,opts={}){s.fire('pointerdown',{isPrimary:true,button:0,pointerId:1,clientX:180,clientY:120,...opts});s.fire('pointerup',{pointerId:1,clientX:180+x,clientY:120+y});}
 return {media,mediaNav,steps,swipe};
}
test('left and right horizontal swipes navigate the photo/video strip; vertical, small movement and controls do not',()=>{
 const {media,mediaNav,steps,swipe}=gestureFixture();
 swipe(media,-72,5);swipe(mediaNav,70,-1);assert.deepEqual(steps,[1,-1]);
 swipe(media,-20,1);swipe(media,50,65);swipe(media,-150,2,{target:{closest:()=>({})}});swipe(media,100,1,{button:2});
 assert.deepEqual(steps,[1,-1]);
 media.fire('pointerdown',{isPrimary:true,button:0,pointerId:1,clientX:0,clientY:0});media.fire('pointercancel');media.fire('pointerup',{pointerId:1,clientX:100,clientY:0});
 media.fire('pointerdown',{isPrimary:true,button:0,pointerId:1,clientX:0,clientY:0});media.fire('pointerdown',{isPrimary:false,button:0,pointerId:2,clientX:0,clientY:0});media.fire('pointerup',{pointerId:1,clientX:100,clientY:0});
 media.fire('pointerdown',{isPrimary:true,button:0,pointerId:1,clientX:0,clientY:0});media.fire('lostpointercapture');media.fire('pointerup',{pointerId:1,clientX:100,clientY:0});assert.deepEqual(steps,[1,-1]);
});
test('arrow keys are limited to the focused gallery surface, never the player or modifier keys',()=>{
 const {media,mediaNav,steps}=gestureFixture();let prevented=0;const p=()=>prevented++;
 media.fire('keydown',{key:'ArrowRight',preventDefault:p});mediaNav.fire('keydown',{key:'ArrowLeft',preventDefault:p});
 media.fire('keydown',{key:'ArrowRight',altKey:true,preventDefault:p});media.fire('keydown',{key:'ArrowLeft',target:{},preventDefault:p});media.fire('keydown',{key:'ArrowDown',preventDefault:p});
 assert.deepEqual(steps,[1,-1]);assert.equal(prevented,2);
});
test('failed image has one static local placeholder, descriptive alt, no referrer and no repeated external requests',()=>{
 const attributes={},handlers={};let src='',writes=0;
 const img={dataset:{},addEventListener(k,fn,options){handlers[k]=()=>{if(options.once)delete handlers[k];fn();};},getAttribute:k=>attributes[k],set src(v){writes++;src=attributes.src=v;},get src(){return src;}};
 setStorefrontImage(img,'https://fixture.invalid/synthetic.png','Fixture','Missing photo');
 assert.equal(img.src,'https://fixture.invalid/synthetic.png');assert.equal(img.referrerPolicy,'no-referrer');assert.equal(img.draggable,false);assert.equal(img.alt,'Fixture');
 handlers.error();assert.equal(img.src,storefrontImagePlaceholder);assert.equal(img.dataset.imageMissing,'true');assert.equal(img.alt,'Fixture · Missing photo');assert.equal(handlers.error,undefined);assert.equal(writes,2);
 assert.ok(storefrontImagePlaceholder.startsWith('data:image/svg+xml,'));
 assert.doesNotMatch(decodeURIComponent(storefrontImagePlaceholder),/<script|<image|onerror|href=/i);
});
test('no-image records use the placeholder immediately without guessing an external asset',()=>{
 let writes=0;const image={dataset:{},addEventListener(){},getAttribute(){return this.value},set src(v){writes++;this.value=v;}};
 setStorefrontImage(image,storefrontImagePlaceholder,'Fixture');assert.equal(image.value,storefrontImagePlaceholder);assert.equal(image.dataset.imageMissing,'true');assert.equal(writes,1);
});
test('gallery navigation is boundary-limited and selects without provider playback consent',()=>{
 const branch=src.slice(src.indexOf('let selectedMedia=0;'),src.indexOf('\n function selectMedia(i,playRequested'));
 const calls=[];const items=[{}, {video:{}}];const detailModal={classList:{contains:()=>true}};const ctx={items,detailModal,galleryStep:()=>{},selectMedia:(...a)=>calls.push(a)};
 vm.runInNewContext(branch+';globalThis.changeIndex=i=>selectedMedia=i;',ctx);
 ctx.galleryStep(-1);ctx.galleryStep(1);assert.deepEqual(calls,[[1]]);
 ctx.changeIndex(1);ctx.galleryStep(1);ctx.galleryStep(-1);assert.deepEqual(calls,[[1],[0]]);
 assert.match(src,/if\(player.standardYoutube&&\(!event\?\.isTrusted\|\|youtubeNotice.hidden\)\)return/);
});
test('current photo stage, video portrait and navigation use stable bounded geometry and separate external link row',()=>{
 assert.match(css,/body\.tlm-shop-lux #productDetailModal #detailMediaContainer\.shop-detail-media\{[^}]*max-height:min\(480px,54dvh\)!important;aspect-ratio:4\/3!important/);
 assert.match(css,/body\.tlm-shop-lux #productDetailModal #detailMediaContainer\.shop-detail-media>img\{[^}]*width:100%!important;height:100%!important;max-width:none!important;max-height:none!important;[^}]*object-fit:contain!important;object-position:center!important/);
 assert.match(css,/shop-video-embed>iframe\{[^}]*grid-row:2/);
 assert.match(css,/shop-video-embed>\.shop-video-link\{[^}]*position:static!important;grid-row:1/);
 assert.match(css,/shop-video-embed\.shop-video-portrait>iframe\{[^}]*aspect-ratio:9\/16/);
 assert.match(src,/media\.classList\.remove\('shop-video-portrait','shop-video-active','shop-video-embed','shop-detail-zoom'\)/);
 assert.match(src,/selectMedia\(i,playRequested=false,gesture=null\)/);
 assert.match(src,/previousMedia\.disabled=i===0;nextMedia\.disabled=i===items.length-1/);
});
