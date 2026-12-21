// Budget extra geometry, never the structural shell, openings or collision.
export function createDetailBudget({mobile=false,recovery=false,preview=false}={}){
 let remaining=recovery?0:mobile?(preview?700:0):preview?2500:5000;
 return {take(count,cost=1){const n=Math.ceil(count*cost);if(!Number.isFinite(n)||n<0||n>remaining)return false;remaining-=n;return true},get remaining(){return remaining}};
}
