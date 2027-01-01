// Attach provenance to records already owned by a scoped event or app store.
// Provenance states who had access to the record, never whether every claim in it is true.
export function experienceSource({id,source,scope,occurredAt,recordedAt=occurredAt,visibility,evidenceKind}){
 return {
  source,id,scope:{roleId:scope.roleId,maskId:scope.maskId,branchId:scope.branchId},
  occurredAt,recordedAt,visibility,evidenceKind,
 };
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
