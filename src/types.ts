export type JsonValue =
  | string
  | number
  | boolean
  | null
  | { [key: string]: JsonValue }
  | JsonValue[];

export type NodeType =
  | 'object'
  | 'array'
  | 'string'
  | 'number'
  | 'boolean'
  | 'null';

export interface TreeNode {
  id: string;
  key: string;
  path: string;
  type: NodeType;
  value: JsonValue;
  depth: number;
  parentId: string | null;
  children: TreeNode[];
  isCollapsed: boolean;
  isFiltered: boolean;
  isHighlighted: boolean;
  size: number;
}

export interface TreeState {
  nodes: Map<string, TreeNode>;
  rootId: string;
  flatList: TreeNode[];
  visibleList: TreeNode[];
  selectedIndex: number;
  scrollOffset: number;
}

export interface SearchResult {
  nodeId: string;
  path: string;
  matchType: 'path' | 'key' | 'value';
}

export interface FilterOptions {
  types: NodeType[];
  keyPattern: string | null;
  valuePattern: string | null;
  minValue: number | null;
  maxValue: number | null;
}

export interface Statistics {
  totalNodes: number;
  maxDepth: number;
  typeCounts: Record<NodeType, number>;
  maxArrayLength: number;
  maxObjectKeys: number;
  fileSize: number;
}

export interface AppState {
  treeState: TreeState;
  searchQuery: string;
  searchResults: SearchResult[];
  searchIndex: number;
  filter: FilterOptions;
  showStats: boolean;
  showHelp: boolean;
  showFilter: boolean;
  showSearch: boolean;
  statusMessage: string;
  viewportHeight: number;
}
