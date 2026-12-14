import {verifyQaIdentity} from './qa-identity.js';
import {commitQaChatCommand} from './qa-chat-command.js';
export async function handleQaChatCommand(request,{adapter,apiKey,transport=fetch,now=Date.now}){
 const reply=(body,status)=>Response.json(body,{status,headers:{'Cache-Control':'no-store'}});
 if(request.method!=='POST')return reply({error:'Method not allowed'},405);
 const identity=await verifyQaIdentity(request,apiKey,transport);
 if(!identity)return reply({error:'Unauthorized'},401);
 let input;
 try{const raw=await request.text();if(raw.length>32000)return reply({error:'Too large'},413);input=JSON.parse(raw);}catch{return reply({error:'Invalid request'},400);}
 try{
 const ok=await commitQaChatCommand(adapter,identity,input,now());
 return ok?reply({success:true},200):reply({error:'Conflict'},409);
 }catch{return reply({error:'Command rejected'},400);}
}
