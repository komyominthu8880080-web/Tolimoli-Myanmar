import {validateEnvironment,environmentBlocked,TEST_DB} from '../../lib/environment.js';
import {createPreviewFetch} from '../../lib/preview-fetch.js';
import {createQaChatAdapter} from '../../lib/qa-chat-adapter.js';
import {handleAuthenticatedQaChat} from '../../lib/qa-chat-handler.js';
// Preview only, synthetic isolated subtree. Global middleware remains closed.
export async function onRequest({request,env}){
 const validated=validateEnvironment(request,env);
 if(!validated||validated.production||env.QA_CHAT_ENABLED!=='true'||!env.TEST_FIREBASE_WEB_API_KEY)return environmentBlocked();
 const transport=createPreviewFetch(validated,env.TEST_FIREBASE_SERVICE_ACCOUNT);
 const url=TEST_DB+'/qa_chat_fixture.json';
 const adapter={
 async read(){
 const res=await transport(url,{headers:{'X-Firebase-ETag':'true'}});
 if(!res.ok||!res.headers.get('ETag'))throw new Error('QA read failed');
 return {snapshot:await res.json(),version:res.headers.get('ETag')};
 },
 async compareAndSwap(version,next){
 const res=await transport(url,{method:'PUT',headers:{'If-Match':version,'Content-Type':'application/json'},body:JSON.stringify(next)});
 if(res.status===412)return false;
 if(!res.ok)throw new Error('QA write failed');
 return true;
 }
 };
 return handleAuthenticatedQaChat(request,{apiKey:env.TEST_FIREBASE_WEB_API_KEY,...createQaChatAdapter(adapter)});
}
