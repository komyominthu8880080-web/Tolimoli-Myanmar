import {verifyQaIdentity,ownsRecord} from './qa-identity.js';
import {planQaChatMessage} from './qa-chat-access.js';
// Dependency-injected QA handler; not exposed by production routing.
export async function handleQaChat(request,{identity,readSession,appendMessage,now=Date.now}){
 const reply=(body,status)=>new Response(JSON.stringify(body),{status,headers:{'Content-Type':'application/json','Cache-Control':'no-store'}});
 if(!identity?.uid)return reply({error:'Unauthorized'},401);
 if(request.method!=='POST')return reply({error:'Method not allowed'},405);
 let input;
 try{input=await request.json();}catch{return reply({error:'Invalid JSON'},400);}
 if(typeof input?.sessionId!=='string'||!/^[A-Za-z0-9_-]{1,128}$/.test(input.sessionId))return reply({error:'Invalid session'},400);
 try{
 const session=await readSession(input.sessionId);
 if(!ownsRecord(identity,session))return reply({error:'Forbidden'},403);
 let message;
 try{message=planQaChatMessage(session,identity,input,now());}catch{return reply({error:'Invalid message'},400);}
 // Adapter must enforce unchanged ownership atomically with append.
 const result=await appendMessage(input.sessionId,session.ownerUid,message);
 if(result!==true)return reply({error:'Chat changed'},409);
 return reply({success:true},201);
 }catch{return reply({error:'Chat unavailable'},503);}
}

// Entry boundary: never accept identity from request JSON or caller-supplied headers alone.
export async function handleAuthenticatedQaChat(request,{apiKey,transport=fetch,readSession,appendMessage,now=Date.now}){
 const identity=await verifyQaIdentity(request,apiKey,transport);
 return handleQaChat(request,{identity,readSession,appendMessage,now});
}
