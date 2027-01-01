// Attach provenance to records already owned by a scoped event or app store.
// Provenance states who had access to the record, never whether every claim in it is true.
export function experienceSource({id,source,scope,occurredAt,recordedAt=occurredAt,visibility,evidenceKind}){
 return {
  source,id,scope:{roleId:scope.roleId,maskId:scope.maskId,branchId:scope.branchId},
  occurredAt,recordedAt,visibility,evidenceKind,
 };
}

export function experienceSourceKey({source,id,scope}){
 return JSON.stringify([scope.roleId,scope.maskId,scope.branchId,source,id]);
}

export function readableExperienceSource(provenance,scope,cutoff,{historical=false,sharedOnly=false}={}){
 if(!provenance?.id||!provenance.source||!provenance.scope)return false;
 const owner=provenance.scope;
 if(scope&&(owner.roleId!==scope.roleId||owner.maskId!==scope.maskId||owner.branchId!==scope.branchId))return false;
 if(sharedOnly&&provenance.visibility!=='shared')return false;
 const occurred=Date.parse(provenance.occurredAt),recorded=Date.parse(provenance.recordedAt);
 if(historical&&provenance.recordedAt&&!Number.isFinite(recorded))return false;
 return (Number.isFinite(occurred)?occurred<=cutoff:!historical)&&(!Number.isFinite(recorded)||recorded<=cutoff);
}

const claimTypes={
 'recorded-conversation':'recorded-speech','published-voice-note':'recorded-speech',
 'published-post':'reported-statement','published-answer':'reported-statement',
 'published-letter':'reported-statement','shared-room-record':'reported-statement',
 'revealed-ticket':'recorded-offer','recorded-plan':'recorded-plan','status-mark':'status-mark',
 'interpretation':'interpretation','stored-role-record':'reported-record',
 'role-experience':'first-person-account','private-draft':'draft','observed':'observation',
};
export function recallEvidence(provenance,kind){
 const {source,evidenceKind,visibility}=provenance;
 const claimType=Object.hasOwn(claimTypes,evidenceKind)?claimTypes[evidenceKind]:
  kind==='plan'?'recorded-plan':kind==='reported'||kind==='subjective'?'reported-record':'saved-record';
 return {source,evidenceKind,visibility,claimType};
}

export function eventExperienceSource(event,scope,recordedAt=new Date().toISOString()){
 const source=event.source;
 const visibility=source==='inspectphone'||source==='offstage'?'role-only':
  source==='reflection'?'derived':event.visibility==='participated'?'shared':'role-perceived';
 const evidenceKind=source==='reflection'?'interpretation':
  source==='inspectphone'?'stored-role-record':
  source==='offstage'?'role-experience':'observed';
 return experienceSource({id:event.id,source,scope,occurredAt:event.time,recordedAt,visibility,evidenceKind});
}
