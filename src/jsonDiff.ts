import {
  JsonValue,
  NodeType,
  DiffNode,
  DiffState,
  DiffStatus,
  TreeState,
} from './types';
import { getValueType, parseJsonFile, getVisibleNodes } from './jsonParser';

export function compareJsonValues(
  left: JsonValue,
  right: JsonValue
): boolean {
  return JSON.stringify(left) === JSON.stringify(right);
}

export function computeDiff(
  leftValue: JsonValue,
  rightValue: JsonValue
): {
  diffNodes: Map<string, DiffNode>;
  diffList: string[];
  stats: { added: number; removed: number; changed: number; unchanged: number };
} {
  const diffNodes = new Map<string, DiffNode>();
  const diffList: string[] = [];
  const stats = { added: 0, removed: 0, changed: 0, unchanged: 0 };

  function traverse(
    left: JsonValue | undefined,
    right: JsonValue | undefined,
    path: string,
    leftType: NodeType | undefined,
    rightType: NodeType | undefined
  ): void {
    const hasLeft = left !== undefined;
    const hasRight = right !== undefined;

    if (!hasLeft && hasRight) {
      const status: DiffStatus = 'added';
      diffNodes.set(path, {
        path,
        status,
        rightValue: right,
        rightType: rightType,
      });
      diffList.push(path);
      stats.added++;
      return;
    }

    if (hasLeft && !hasRight) {
      const status: DiffStatus = 'removed';
      diffNodes.set(path, {
        path,
        status,
        leftValue: left,
        leftType: leftType,
      });
      diffList.push(path);
      stats.removed++;
      return;
    }

    if (!hasLeft || !hasRight || leftType === undefined || rightType === undefined) {
      return;
    }

    if (leftType !== rightType) {
      const status: DiffStatus = 'changed';
      diffNodes.set(path, {
        path,
        status,
        leftValue: left,
        rightValue: right,
        leftType,
        rightType,
      });
      diffList.push(path);
      stats.changed++;
      return;
    }

    if (leftType === 'object' && rightType === 'object') {
      const leftObj = left as Record<string, JsonValue>;
      const rightObj = right as Record<string, JsonValue>;
      const allKeys = new Set([...Object.keys(leftObj), ...Object.keys(rightObj)]);

      let hasChanges = false;

      for (const key of allKeys) {
        const childPath = path === '' ? key : `${path}.${key}`;
        const childLeft = leftObj[key];
        const childRight = rightObj[key];
        const childLeftType = childLeft !== undefined ? getValueType(childLeft) : undefined;
        const childRightType = childRight !== undefined ? getValueType(childRight) : undefined;

        traverse(childLeft, childRight, childPath, childLeftType, childRightType);

        const childDiff = diffNodes.get(childPath);
        if (childDiff && childDiff.status !== 'unchanged') {
          hasChanges = true;
        }
      }

      if (hasChanges) {
        if (!diffNodes.has(path)) {
          const status: DiffStatus = 'changed';
          diffNodes.set(path, {
            path,
            status,
            leftValue: left,
            rightValue: right,
            leftType,
            rightType,
          });
        }
      } else {
        const status: DiffStatus = 'unchanged';
        diffNodes.set(path, {
          path,
          status,
          leftValue: left,
          rightValue: right,
          leftType,
          rightType,
        });
        stats.unchanged++;
      }
    } else if (leftType === 'array' && rightType === 'array') {
      const leftArr = left as JsonValue[];
      const rightArr = right as JsonValue[];
      const maxLen = Math.max(leftArr.length, rightArr.length);

      let hasChanges = false;

      for (let i = 0; i < maxLen; i++) {
        const childPath = `${path}[${i}]`;
        const childLeft = leftArr[i];
        const childRight = rightArr[i];
        const childLeftType = childLeft !== undefined ? getValueType(childLeft) : undefined;
        const childRightType = childRight !== undefined ? getValueType(childRight) : undefined;

        traverse(childLeft, childRight, childPath, childLeftType, childRightType);

        const childDiff = diffNodes.get(childPath);
        if (childDiff && childDiff.status !== 'unchanged') {
          hasChanges = true;
        }
      }

      if (hasChanges) {
        if (!diffNodes.has(path)) {
          const status: DiffStatus = 'changed';
          diffNodes.set(path, {
            path,
            status,
            leftValue: left,
            rightValue: right,
            leftType,
            rightType,
          });
        }
      } else {
        const status: DiffStatus = 'unchanged';
        diffNodes.set(path, {
          path,
          status,
          leftValue: left,
          rightValue: right,
          leftType,
          rightType,
        });
        stats.unchanged++;
      }
    } else {
      if (compareJsonValues(left, right)) {
        const status: DiffStatus = 'unchanged';
        diffNodes.set(path, {
          path,
          status,
          leftValue: left,
          rightValue: right,
          leftType,
          rightType,
        });
        stats.unchanged++;
      } else {
        const status: DiffStatus = 'changed';
        diffNodes.set(path, {
          path,
          status,
          leftValue: left,
          rightValue: right,
          leftType,
          rightType,
        });
        diffList.push(path);
        stats.changed++;
      }
    }
  }

  const leftType = getValueType(leftValue);
  const rightType = getValueType(rightValue);
  traverse(leftValue, rightValue, '', leftType, rightType);

  diffList.sort((a, b) => {
    const aDepth = a.split(/[.[\]]/).filter(Boolean).length;
    const bDepth = b.split(/[.[\]]/).filter(Boolean).length;
    if (aDepth !== bDepth) return aDepth - bDepth;
    return a.localeCompare(b);
  });

  return { diffNodes, diffList, stats };
}

export function loadDiffState(
  leftFilePath: string,
  rightFilePath: string
): DiffState | null {
  try {
    const leftResult = parseJsonFile(leftFilePath);
    const rightResult = parseJsonFile(rightFilePath);

    const leftRoot = leftResult.treeState.nodes.get(leftResult.treeState.rootId);
    const rightRoot = rightResult.treeState.nodes.get(rightResult.treeState.rootId);

    if (!leftRoot || !rightRoot) {
      return null;
    }

    const { diffNodes, diffList, stats } = computeDiff(
      leftRoot.value,
      rightRoot.value
    );

    applyDiffToTree(leftResult.treeState, diffNodes, 'left');
    applyDiffToTree(rightResult.treeState, diffNodes, 'right');

    return {
      enabled: true,
      leftFilePath,
      rightFilePath,
      leftTreeState: leftResult.treeState,
      rightTreeState: rightResult.treeState,
      diffNodes,
      diffList,
      currentDiffIndex: 0,
      showOnlyDiff: false,
      layout: 'horizontal',
      stats,
    };
  } catch (error) {
    console.error('Diff load error:', error);
    return null;
  }
}

function applyDiffToTree(
  treeState: TreeState,
  diffNodes: Map<string, DiffNode>,
  side: 'left' | 'right'
): void {
  for (const node of treeState.nodes.values()) {
    const diff = diffNodes.get(node.path);
    if (diff) {
      node.diffStatus = diff.status;

      if (side === 'left' && diff.status === 'added') {
        node.isFiltered = true;
      }
      if (side === 'right' && diff.status === 'removed') {
        node.isFiltered = true;
      }
    } else {
      if (side === 'left') {
        node.diffStatus = 'removed';
      } else {
        node.diffStatus = 'added';
      }
    }
  }
}

export function applyDiffFilter(
  diffState: DiffState,
  showOnlyDiff: boolean
): void {
  diffState.showOnlyDiff = showOnlyDiff;

  function filterTree(treeState: TreeState, side: 'left' | 'right'): void {
    for (const node of treeState.nodes.values()) {
      if (showOnlyDiff) {
        const diff = diffState.diffNodes.get(node.path);
        if (diff && diff.status === 'unchanged') {
          node.isFiltered = true;
        } else {
          node.isFiltered = false;
        }

        if (side === 'left' && node.diffStatus === 'added') {
          node.isFiltered = true;
        }
        if (side === 'right' && node.diffStatus === 'removed') {
          node.isFiltered = true;
        }
      } else {
        node.isFiltered = false;

        if (side === 'left' && node.diffStatus === 'added') {
          node.isFiltered = true;
        }
        if (side === 'right' && node.diffStatus === 'removed') {
          node.isFiltered = true;
        }
      }
    }
  }

  filterTree(diffState.leftTreeState, 'left');
  filterTree(diffState.rightTreeState, 'right');
}

export function goToNextDiff(diffState: DiffState): {
  success: boolean;
  path: string;
  index: number;
} {
  if (diffState.diffList.length === 0) {
    return { success: false, path: '', index: -1 };
  }

  diffState.currentDiffIndex = (diffState.currentDiffIndex + 1) % diffState.diffList.length;
  const path = diffState.diffList[diffState.currentDiffIndex];

  return {
    success: true,
    path,
    index: diffState.currentDiffIndex,
  };
}

export function goToPrevDiff(diffState: DiffState): {
  success: boolean;
  path: string;
  index: number;
} {
  if (diffState.diffList.length === 0) {
    return { success: false, path: '', index: -1 };
  }

  diffState.currentDiffIndex =
    (diffState.currentDiffIndex - 1 + diffState.diffList.length) % diffState.diffList.length;
  const path = diffState.diffList[diffState.currentDiffIndex];

  return {
    success: true,
    path,
    index: diffState.currentDiffIndex,
  };
}

export function toggleDiffLayout(diffState: DiffState): void {
  diffState.layout = diffState.layout === 'horizontal' ? 'vertical' : 'horizontal';
}

export function getDiffSummary(diffState: DiffState): string {
  const { added, removed, changed, unchanged } = diffState.stats;
  const total = added + removed + changed;
  return `${total} differences: +${added} added, -${removed} removed, ~${changed} changed`;
}

export function selectDiffNode(
  treeState: TreeState,
  path: string,
  viewportHeight: number
): boolean {
  const visible = getVisibleNodes(treeState);
  const nodeIndex = visible.findIndex((n) => n.path === path);

  if (nodeIndex >= 0) {
    treeState.selectedIndex = nodeIndex;
    const contentHeight = viewportHeight - 3;
    if (nodeIndex < treeState.scrollOffset) {
      treeState.scrollOffset = nodeIndex;
    } else if (nodeIndex >= treeState.scrollOffset + contentHeight) {
      treeState.scrollOffset = Math.max(0, nodeIndex - contentHeight + 1);
    }
    return true;
  }

  const partialMatches = visible
    .filter((n) => path.startsWith(n.path) || n.path.startsWith(path))
    .sort((a, b) => b.path.length - a.path.length);

  if (partialMatches.length > 0) {
    const closest = partialMatches[0];
    const closestIndex = visible.findIndex((n) => n.id === closest.id);
    if (closestIndex >= 0) {
      treeState.selectedIndex = closestIndex;
      const contentHeight = viewportHeight - 3;
      if (closestIndex < treeState.scrollOffset) {
        treeState.scrollOffset = closestIndex;
      } else if (closestIndex >= treeState.scrollOffset + contentHeight) {
        treeState.scrollOffset = Math.max(0, closestIndex - contentHeight + 1);
      }
      return true;
    }
  }

  return false;
}
