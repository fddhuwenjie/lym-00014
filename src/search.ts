import { TreeNode, TreeState, SearchResult, FilterOptions, NodeType } from './types';
import { getVisibleNodes, expandToNode } from './jsonParser';

export function searchByPath(treeState: TreeState, query: string): SearchResult[] {
  const results: SearchResult[] = [];
  const lowerQuery = query.toLowerCase();

  for (const node of treeState.nodes.values()) {
    node.isHighlighted = false;

    if (node.path.toLowerCase().includes(lowerQuery)) {
      results.push({
        nodeId: node.id,
        path: node.path,
        matchType: 'path',
      });
      node.isHighlighted = true;
    } else if (node.key.toLowerCase().includes(lowerQuery)) {
      results.push({
        nodeId: node.id,
        path: node.path,
        matchType: 'key',
      });
      node.isHighlighted = true;
    } else if (
      (node.type === 'string' || node.type === 'number' || node.type === 'boolean') &&
      String(node.value).toLowerCase().includes(lowerQuery)
    ) {
      results.push({
        nodeId: node.id,
        path: node.path,
        matchType: 'value',
      });
      node.isHighlighted = true;
    }
  }

  return results;
}

export function clearSearch(treeState: TreeState): void {
  for (const node of treeState.nodes.values()) {
    node.isHighlighted = false;
  }
}

export function goToSearchResult(
  treeState: TreeState,
  results: SearchResult[],
  index: number
): { node: TreeNode; visibleIndex: number } | null {
  if (results.length === 0) return null;

  const result = results[index % results.length];
  const node = treeState.nodes.get(result.nodeId);
  if (!node) return null;

  expandToNode(treeState, node);

  const visible = getVisibleNodes(treeState);
  const visibleIndex = visible.findIndex((n) => n.id === node.id);

  if (visibleIndex >= 0) {
    treeState.selectedIndex = visibleIndex;
    return { node, visibleIndex };
  }

  return null;
}

export function evaluateJsonPath(treeState: TreeState, jsonPath: string): SearchResult[] {
  const results: SearchResult[] = [];
  let normalizedPath = jsonPath.startsWith('$') ? jsonPath.slice(1) : jsonPath;
  if (normalizedPath.startsWith('.')) {
    normalizedPath = normalizedPath.slice(1);
  }

  const parts: string[] = [];
  let current = '';
  let inBracket = false;

  for (let i = 0; i < normalizedPath.length; i++) {
    const char = normalizedPath[i];
    if (char === '[') {
      if (current) {
        parts.push(current);
        current = '';
      }
      inBracket = true;
      current = '[';
    } else if (char === ']') {
      current += ']';
      parts.push(current);
      current = '';
      inBracket = false;
    } else if (char === '.' && !inBracket) {
      if (current) {
        parts.push(current);
        current = '';
      }
    } else {
      current += char;
    }
  }
  if (current) parts.push(current);

  for (const node of treeState.nodes.values()) {
    node.isHighlighted = false;

    if (matchesPathPattern(node.path, parts)) {
      results.push({
        nodeId: node.id,
        path: node.path,
        matchType: 'path',
      });
      node.isHighlighted = true;
    }
  }

  return results;
}

function hasWildcard(patternParts: string[]): boolean {
  for (const p of patternParts) {
    if (p === '*' || p === '[*]') return true;
  }
  return false;
}

function matchesPathPattern(nodePath: string, patternParts: string[]): boolean {
  const nodeParts = parsePath(nodePath);

  if (patternParts.length === 0) return nodePath === '';
  if (hasWildcard(patternParts)) {
    return matchesWildcard(nodeParts, patternParts);
  }
  if (patternParts.includes('..')) {
    return matchesDeepScan(nodeParts, patternParts);
  }

  return nodePath === patternParts.join('.').replace(/\.\[/g, '[');
}

function parsePath(path: string): string[] {
  const parts: string[] = [];
  let current = '';
  for (let i = 0; i < path.length; i++) {
    const char = path[i];
    if (char === '[') {
      if (current) {
        parts.push(current);
        current = '';
      }
      let j = i;
      while (j < path.length && path[j] !== ']') j++;
      parts.push(path.slice(i, j + 1));
      i = j;
    } else if (char === '.') {
      if (current) {
        parts.push(current);
        current = '';
      }
    } else {
      current += char;
    }
  }
  if (current) parts.push(current);
  return parts;
}

function isArrayIndex(part: string): boolean {
  return part.startsWith('[') && part.endsWith(']');
}

function matchesWildcard(nodeParts: string[], patternParts: string[]): boolean {
  if (nodeParts.length !== patternParts.length) return false;
  for (let i = 0; i < patternParts.length; i++) {
    const pattern = patternParts[i];
    const node = nodeParts[i];
    if (pattern === '*') continue;
    if (pattern === '[*]' && isArrayIndex(node)) continue;
    if (pattern !== node) return false;
  }
  return true;
}

function matchesDeepScan(nodeParts: string[], patternParts: string[]): boolean {
  const searchParts = patternParts.filter((p) => p !== '..');
  const nodeStr = nodeParts.join('.');
  const searchStr = searchParts.join('.');
  return nodeStr.endsWith(searchStr) || nodeStr.includes(searchStr);
}

export function applyFilter(treeState: TreeState, filter: FilterOptions): void {
  const hasTypeFilter = filter.types.length > 0;
  const hasKeyFilter = filter.keyPattern !== null;
  const hasValueFilter = filter.valuePattern !== null;
  const hasRangeFilter = filter.minValue !== null || filter.maxValue !== null;

  const keyRegex = hasKeyFilter ? new RegExp(filter.keyPattern!, 'i') : null;
  const valueRegex = hasValueFilter ? new RegExp(filter.valuePattern!, 'i') : null;

  for (const node of treeState.nodes.values()) {
    node.isFiltered = false;

    if (hasTypeFilter && !filter.types.includes(node.type)) {
      node.isFiltered = true;
      continue;
    }

    if (hasKeyFilter && keyRegex && !keyRegex.test(node.key)) {
      node.isFiltered = true;
      continue;
    }

    if (hasValueFilter && valueRegex) {
      const valStr = String(node.value);
      if (!valueRegex.test(valStr)) {
        node.isFiltered = true;
        continue;
      }
    }

    if (hasRangeFilter && (node.type === 'number')) {
      const val = node.value as number;
      if (filter.minValue !== null && val < filter.minValue) {
        node.isFiltered = true;
        continue;
      }
      if (filter.maxValue !== null && val > filter.maxValue) {
        node.isFiltered = true;
        continue;
      }
    }
  }

  for (const node of treeState.nodes.values()) {
    if (!node.isFiltered) {
      unfilterParents(treeState, node);
    }
  }
}

function unfilterParents(treeState: TreeState, node: TreeNode): void {
  let currentId = node.parentId;
  while (currentId) {
    const parent = treeState.nodes.get(currentId);
    if (parent) {
      parent.isFiltered = false;
      currentId = parent.parentId;
    } else {
      break;
    }
  }
}

export function clearFilter(treeState: TreeState): void {
  for (const node of treeState.nodes.values()) {
    node.isFiltered = false;
  }
}
