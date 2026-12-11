import {test} from 'node:test';
import assert from 'node:assert/strict';
import {startPhoneAccount} from './phone-account.mjs';
const key='be-phone-session-v1',modeKey='be-phone-account-mode-v1';
function setup(responses){
 const values=new Map([[key,'test-token'],[modeKey,'legacy']]);
 globalThis.location={hash:''};
 globalThis.localStorage={getItem:k=>values.get(k)??null,setItem:(k,v)=>values.set(k,v),removeItem:k=>values.delete(k)};
 globalThis.document={createElement:()=>({textContent:'',type:'',onclick:null})};
 const requests=[];
 globalThis.fetch=async(url,opts)=>{requests.push({url,opts});const answer=responses.shift();if(answer instanceof Error)throw answer;return {status:answer.status,ok:answer.status===200,json:async()=>answer.data}};
 const shell={children:[],replaceChildren(){this.children=[]},append(...nodes){this.children.push(...nodes)}};
 return {values,shell,requests};
}
test('network loss preserves token and retries validation without asking for password',async()=>{
 const {values,shell,requests}=setup([new Error('network unavailable'),{status:200,data:{id:'owner',username:'test',owner:true}}]);
 const pending=startPhoneAccount(shell);
 await new Promise(r=>setImmediate(r));
 assert.equal(values.get(key),'test-token');
 assert.match(shell.children[1].textContent,/无需重新输入密码/);
 shell.children[1].onclick();
 const result=await pending;
 assert.equal(result.user.id,'owner');assert.equal(result.getToken(),'test-token');
 assert.equal(requests.length,2);assert.equal(requests[1].opts.headers.Authorization,'Bearer test-token');
});
test('an invalid non-JSON 401 is treated as service failure rather than deleting login',async()=>{
 const {values,shell}=setup([{status:401,data:null},{status:200,data:{id:'owner',username:'test',owner:true}}]);
 const pending=startPhoneAccount(shell);
 await new Promise(r=>setImmediate(r));assert.equal(values.get(key),'test-token');shell.children[1].onclick();
 assert.equal((await pending).user.id,'owner');
});
