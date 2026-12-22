// Collect only node dependencies that the VRM runtime actually uses. The
// GLTF parser and its binary/accessor/image caches must not survive decoding.
export async function collectAvatarNodes(parser,vrm){
 const ids=new Set(Object.values(vrm.humanoid.humanBones).map(b=>b.node));
 for(const e of Object.values(vrm.expressions?.preset??{}))for(const b of e.morphTargetBinds??[])ids.add(b.node);
 const nodes=new Map();for(const id of ids)nodes.set(id,await parser.getDependency('node',id));
 return nodes;
}
