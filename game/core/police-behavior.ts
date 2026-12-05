/** Small reactive behavior trees. Conditions are reevaluated from the root on
 * every tick; action leaves perform the work and return its actual status. */
export type BehaviorStatus = 'success' | 'failure' | 'running';
export type BehaviorNode<C> =
  | { id: string; kind: 'condition'; test(context: C): boolean }
  | { id: string; kind: 'action'; run(context: C): BehaviorStatus }
  | { id: string; kind: 'sequence' | 'selector'; children: readonly BehaviorNode<C>[] };
export interface BehaviorTraceEntry {
  id: string; kind: BehaviorNode<unknown>['kind']; status: BehaviorStatus; depth: number;
}
export interface BehaviorTick {
  status: BehaviorStatus;
  activeLeaf: string | null;
  path: string[];
  trace: BehaviorTraceEntry[];
  budgetExhausted: boolean;
}
export function behaviorCondition<C>(id: string, test: (context: C) => boolean): BehaviorNode<C> {
  return { id, kind: 'condition', test };
}
export function behaviorAction<C>(id: string, run: (context: C) => BehaviorStatus): BehaviorNode<C> {
  return { id, kind: 'action', run };
}
export function behaviorSequence<C>(id: string, children: readonly BehaviorNode<C>[]): BehaviorNode<C> {
  return { id, kind: 'sequence', children };
}
export function behaviorSelector<C>(id: string, children: readonly BehaviorNode<C>[]): BehaviorNode<C> {
  return { id, kind: 'selector', children };
}
/** A successful earlier condition cannot keep a stale branch alive. Navigation,
 * scanning and combat remain interruptible by the next higher priority branch. */
export function tickBehaviorTree<C>(root: BehaviorNode<C>, context: C, budget = 96): BehaviorTick {
  const result: BehaviorTick = { status: 'failure', activeLeaf: null, path: [], trace: [], budgetExhausted: false };
  let remaining = Math.max(1, Math.min(256, Math.floor(budget)));
  const visit = (node: BehaviorNode<C>, ancestors: readonly string[]): BehaviorStatus => {
    if (remaining-- <= 0) { result.budgetExhausted = true; return 'failure'; }
    const path = [...ancestors, node.id];
    let status: BehaviorStatus;
    if (node.kind === 'condition') status = node.test(context) ? 'success' : 'failure';
    else if (node.kind === 'action') {
      status = node.run(context);
      if (status !== 'failure') { result.activeLeaf = node.id; result.path = path; }
    } else if (node.kind === 'sequence') {
      status = 'success';
      for (const child of node.children) {
        status = visit(child, path);
        if (status !== 'success' || result.budgetExhausted) break;
      }
    } else {
      status = 'failure';
      for (const child of node.children) {
        status = visit(child, path);
        if (status !== 'failure' || result.budgetExhausted) break;
      }
    }
    result.trace.push({ id: node.id, kind: node.kind, status, depth: ancestors.length });
    return status;
  };
  result.status = visit(root, []);
  if (result.status === 'failure') { result.activeLeaf = null; result.path = []; }
  return result;
}
