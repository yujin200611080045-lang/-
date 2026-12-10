const bytes=x=>new TextEncoder().encode(x);
export const hex=array=>Array.from(new Uint8Array(array),x=>x.toString(16).padStart(2,'0')).join('');
export const randomHex=n=>hex(crypto.getRandomValues(new Uint8Array(n)));
export const digest=async x=>hex(await crypto.subtle.digest('SHA-256',bytes(x)));
export const codeDigest=async(key,code)=>{
 const k=await crypto.subtle.importKey('raw',bytes(key),{name:'HMAC',hash:'SHA-256'},false,['sign']);
 return hex(await crypto.subtle.sign('HMAC',k,bytes(code)));
};
export function equal(a,b){
 if(typeof a!=='string'||typeof b!=='string'||a.length!==b.length)return false;
 let mismatch=0;for(let i=0;i<a.length;i++)mismatch|=a.charCodeAt(i)^b.charCodeAt(i);return mismatch===0;
}
const alphabet='ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export function activationCode(){return Array.from(crypto.getRandomValues(new Uint8Array(8)),n=>alphabet[n&31]).join('')}
export async function passwordHash(password,salt){
 const key=await crypto.subtle.importKey('raw',bytes(password),'PBKDF2',false,['deriveBits']);
 return hex(await crypto.subtle.deriveBits({name:'PBKDF2',hash:'SHA-256',salt:bytes(salt),iterations:100000},key,256));
}
