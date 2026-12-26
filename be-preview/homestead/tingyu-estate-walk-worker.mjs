import {auditFurnishedEstate} from './tingyu-estate-walk.mjs?v=1';
self.onmessage=()=>{try{self.postMessage({ok:true,result:auditFurnishedEstate()});}catch(error){self.postMessage({ok:false,error:error?.message||String(error)});}};
