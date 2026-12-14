// QA adapter: session and messages share a single conditional-write boundary.
export function createQaChatAdapter({read,compareAndSwap,newId=()=>crypto.randomUUID()}){
 const valid=id=>typeof id==='string'&&/^[A-Za-z0-9_-]{1,128}$/.test(id)&&!['__proto__','constructor','prototype'].includes(id);
 return {
 async readSession(id){if(!valid(id))throw Error('Invalid session');return (await read(id)).value;},
 async appendMessage(id,owner,message){
 if(!valid(id)||typeof owner!=='string'||!owner||message?.ownerUid!==owner)throw Error('Invalid append');
 const key=newId();if(!valid(key))throw Error('Invalid message key');
 for(let attempt=0;attempt<3;attempt++){
 const {value,version}=await read(id);
 if(!value||value.ownerUid!==owner)return false;
 if(!version)throw Error('Missing version');
 const next=structuredClone(value);
 next.messages??={};
 if(Object.hasOwn(next.messages,key))throw Error('Duplicate message key');
 Object.defineProperty(next.messages,key,{value:structuredClone(message),enumerable:true,writable:true,configurable:true});
 const result=await compareAndSwap(id,version,next);
 if(result===true)return true;
 if(result!==false)throw Error('Ambiguous write');
 }
 return false;
 }
 };
}
