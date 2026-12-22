import {createLegacyPrivateChatUi} from './legacy-private-chat-ui.mjs';
// One isolated Test runtime connects the existing website entrypoints to the
// exact same bounded API. An authenticated Test identity provider is required.
import {FENCE_TEST_ORIGIN} from './legacy-writer-fence.mjs';
import {createLegacyAdminUi} from './legacy-admin-ui.mjs';
import {createLegacyAdminStatusUi} from './legacy-admin-status-ui.mjs';
import {createLegacyBoundedReadUi} from './legacy-bounded-read-ui.mjs';
import {createLegacyCatalogUi} from './legacy-catalog-ui.mjs';
import {createLegacyCheckoutUi} from './legacy-checkout-ui.mjs';
import {createLegacyFullProductUi} from './legacy-full-product-ui.mjs';
import {createLegacyOrderEditUi} from './legacy-order-edit-ui.mjs';
export function installLegacyBoundedUi({target,origin,tokenProvider,fetcher,storage,locks,callbacks={}}){
 if(origin!==FENCE_TEST_ORIGIN||target?.location?.origin!==origin||typeof tokenProvider!=='function'||typeof fetcher!=='function'||!storage||!locks?.request)return null;
 const send=async c=>{
  const token=await tokenProvider();if(typeof token!=='string'||!token.trim())return {ok:false,status:401,code:'test_identity_required'};
  const res=await fetcher(origin+'/api/stock-v2-command',{method:'POST',redirect:'error',headers:{'Content-Type':'application/json',Authorization:'Bearer '+token,...(c.id?{'Idempotency-Key':c.id}:{})},body:JSON.stringify(c)});
  return {status:res.status,...await res.json()};
 };
 const common={origin,storage,locks,send,newId:()=> 'QA-'+crypto.randomUUID(),onConfirmed:callbacks.onConfirmed};
 const ui={
  tlmLegacyBoundedReadUi:createLegacyBoundedReadUi(common),
  tlmLegacyAdminUi:createLegacyAdminUi({...common,openModal:callbacks.openModal,onNotice:callbacks.onNotice}),
  tlmLegacyAdminStatusUi:createLegacyAdminStatusUi({...common,confirmPreview:callbacks.confirmPreview}),
  tlmLegacyCatalogUi:createLegacyCatalogUi({...common,renderInline:callbacks.renderInline,confirmCount:callbacks.confirmCount}),
  tlmLegacyCheckoutUi:createLegacyCheckoutUi({...common,onReceipt:callbacks.onReceipt}),
  tlmLegacyFullProductUi:createLegacyFullProductUi({...common,confirmCount:callbacks.confirmCount}),
  tlmLegacyOrderEditUi:createLegacyOrderEditUi(common),
  tlmLegacyPrivateChatUi:createLegacyPrivateChatUi(common)
 };
 if(Object.values(ui).some(x=>!x))return null;
 Object.assign(target,ui);return Object.freeze({...ui,send});
}
