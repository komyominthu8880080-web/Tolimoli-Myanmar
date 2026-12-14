import {validateEnvironment,environmentBlocked} from '../../lib/environment.js';
import {createPreviewFetch} from '../../lib/preview-fetch.js';
import {verifyQaIdentity,ownsRecord} from '../../lib/qa-identity.js';
import {planQaChatMessage} from '../../lib/qa-chat-access.js';
const reply=(data,status=200)=>new Response(JSON.stringify(data),{status,headers:{'Content-Type':'application/json','Cache-Control':'no-store'}});
export async function onRequest(context){
 const {request,env}=context;
 const validated=validateEnvironment(request,env);
 if(!validated||validated.production)return environmentBlocked();
 if(!['GET','POST'].includes(request.method))return reply({error:'Method not allowed'},405);
 const identity=await verifyQaIdentity(request,env.TEST_FIREBASE_API_KEY);
 if(!identity)return reply({error:'Unauthorized'},401);
 const id=new URL(request.url).searchParams.get('id');
 if(!id||!/^[A-Za-z0-9_-]{1,128}$/.test(id))return reply({error:'Invalid session'},400);
 const dbFetch=createPreviewFetch(validated,env.TEST_FIREBASE_SERVICE_ACCOUNT);
 try{
 const sessionRes=await dbFetch(validated.db+'/support_chats/'+id+'.json');
 if(!sessionRes.ok)return reply({error:'Chat unavailable'},502);
 const session=await sessionRes.json();
 if(!ownsRecord(identity,session))return reply({error:'Chat unavailable'},404);
 if(request.method==='GET')return reply({id,ownerUid:session.ownerUid});
 const input=await request.json();
 let message;
 try{message=planQaChatMessage(session,identity,input,Date.now());}catch{return reply({error:'Invalid message'},400);}
 // Conditional write on session protects ownership changes during message creation.
 const url=validated.db+'/support_chats/'+id+'.json';
 const current=await dbFetch(url,{headers:{'X-Firebase-ETag':'true'}});
 if(!current.ok||!current.headers.get('ETag'))return reply({error:'Chat unavailable'},502);
 const latest=await current.json();
 if(!ownsRecord(identity,latest)||latest.ownerUid!==session.ownerUid)return reply({error:'Chat unavailable'},404);
 const messageId=crypto.randomUUID();
 const next={...latest,messages:{...latest.messages,[messageId]:message}};
 const written=await dbFetch(url,{method:'PUT',headers:{'Content-Type':'application/json','If-Match':current.headers.get('ETag')},body:JSON.stringify(next)});
 if(written.status===412)return reply({error:'Chat changed; retry'},409);
 if(!written.ok)return reply({error:'Chat unavailable'},502);
 return reply({id:messageId},201);
 }catch{return reply({error:'Chat unavailable'},502);}
}
