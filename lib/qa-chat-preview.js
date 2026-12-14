import {validateEnvironment,environmentBlocked,TEST_DB} from './environment.js';
import {createPreviewFetch} from './preview-fetch.js';
import {handleQaChatCommand} from './qa-chat-command-handler.js';
import {createQaChatAdapter} from './qa-chat-adapter.js';
import {handleAuthenticatedQaChat} from './qa-chat-handler.js';
// Preview-only composition. Not routed until isolation and compatibility review.
export async function handlePreviewChat(request,env,transport=fetch,command=false){
 const validated=validateEnvironment(request,env);
 if(!validated||validated.production||validated.db!==TEST_DB)return environmentBlocked();
 const dbFetch=createPreviewFetch(validated,env.TEST_FIREBASE_SERVICE_ACCOUNT,transport);
 const url=TEST_DB+'/qa_chat_fixture.json';
 const adapter={
 async read(){
 const res=await dbFetch(url,{headers:{'X-Firebase-ETag':'true'}});
 if(!res.ok||!res.headers.get('ETag'))throw new Error('QA read failed');
 return {snapshot:await res.json(),version:res.headers.get('ETag')};
 },
 async compareAndSwap(version,next){
 const res=await dbFetch(url,{method:'PUT',headers:{'Content-Type':'application/json','If-Match':version},body:JSON.stringify(next)});
 if(res.status===412)return false;
 if(!res.ok)throw new Error('QA write failed');
 return true;
 }
 };
 if(command)return handleQaChatCommand(request,{adapter,apiKey:env.TEST_FIREBASE_API_KEY,transport});
 return handleAuthenticatedQaChat(request,{...createQaChatAdapter(adapter),apiKey:env.TEST_FIREBASE_API_KEY,transport});
}
