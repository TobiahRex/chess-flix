// Node ids are stable for the lifetime of the study. Children retain discovery order.
export function emptyTree() {
  return { nodes: [], active: null, order: 'breadth' };
}

export function traverse(nodes, order = 'breadth') {
  if (!nodes.length) return [];
  const result = [];
  const frontier = [0];
  let head = 0;
  const breadth = order === 'breadth';
  while (breadth ? head < frontier.length : frontier.length > 0) {
    const id = breadth ? frontier[head++] : frontier.pop();
    const { children } = nodes[id];
    result.push(id);
    if (breadth) {
      for (const child of children) frontier.push(child);
    } else {
      for (let i = children.length - 1; i >= 0; i--) frontier.push(children[i]);
    }
  }
  return result;
}

// The move prefix distinguishes repetitions and transpositions reached along different paths.
export function samePosition(node, study, ply) {
  if (!node || node.ply !== ply || node.study.start !== study.start) return false;
  if (node.study === study) return true;
  for (let index = 0; index < ply; index++) {
    if (node.study.history[index].lan !== study.history[index].lan) return false;
  }
  return true;
}
