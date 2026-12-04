// Transform proxies for park interactions. The visible model is loaded by avatar-model.
import { normalizeLook } from './avatar-look.mjs';
export { normalizeLook };

export function buildPerson(T, parent, value, kind) {
  const look = normalizeLook(value, kind), g = new T.Group();
  parent.add(g);
  g.scale.setScalar(look.height / 100);
  function joint(parent, x, y, z = 0) {
    const group = new T.Group();
    group.position.set(x, y, z);
    parent.add(group);
    return group;
  }
  const hips = joint(g, 0, .63);
  const head = joint(hips, 0, .81);
  const legs = [], knees = [], arms = [], elbows = [], hands = [];
  for (const x of [-.14, .14]) {
    const leg = joint(g, x, .62);
    legs.push(leg);
    knees.push(joint(leg, 0, -.25));
    const arm = joint(hips, x * 2, .46);
    arms.push(arm);
    const elbow = joint(arm, 0, -.20);
    elbows.push(elbow);
    hands.push(joint(elbow, 0, -.225));
  }
  return { g, hips, head, legs, knees, arms, elbows, hands, phase: 0, look,
    dispose() { g.removeFromParent(); } };
}
