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
  isModified?: boolean;
  diffStatus?: DiffStatus;
  schemaError?: string;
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

export type DiffStatus = 'added' | 'removed' | 'changed' | 'unchanged';

export interface DiffNode {
  path: string;
  status: DiffStatus;
  leftValue?: JsonValue;
  rightValue?: JsonValue;
  leftType?: NodeType;
  rightType?: NodeType;
}

export interface DiffState {
  enabled: boolean;
  leftFilePath: string;
  rightFilePath: string;
  leftTreeState: TreeState;
  rightTreeState: TreeState;
  diffNodes: Map<string, DiffNode>;
  diffList: string[];
  currentDiffIndex: number;
  showOnlyDiff: boolean;
  layout: 'horizontal' | 'vertical';
  stats: {
    added: number;
    removed: number;
    changed: number;
    unchanged: number;
  };
}

export type EditMode = 'normal' | 'insert' | 'append' | 'newKey' | 'rename';

export interface EditState {
  mode: EditMode;
  editBuffer: string;
  editNodeId: string | null;
  editField: 'value' | 'key';
  hasUnsavedChanges: boolean;
}

export interface UndoStackEntry {
  type: 'edit' | 'delete' | 'append' | 'rename' | 'newKey';
  nodeId: string;
  path: string;
  beforeValue: JsonValue;
  afterValue: JsonValue;
  beforeKey?: string;
  afterKey?: string;
  beforeChildren?: TreeNode[];
  afterChildren?: TreeNode[];
  beforeType?: NodeType;
  afterType?: NodeType;
  timestamp: number;
}

export interface UndoStack {
  entries: UndoStackEntry[];
  currentIndex: number;
  maxSize: number;
}

export type JsonSchemaType = 'string' | 'number' | 'integer' | 'boolean' | 'null' | 'array' | 'object';

export interface JsonSchema {
  $schema?: string;
  $id?: string;
  type?: JsonSchemaType | JsonSchemaType[];
  title?: string;
  description?: string;
  default?: JsonValue;
  examples?: JsonValue[];
  enum?: JsonValue[];
  const?: JsonValue;
  multipleOf?: number;
  maximum?: number;
  exclusiveMaximum?: number;
  minimum?: number;
  exclusiveMinimum?: number;
  maxLength?: number;
  minLength?: number;
  pattern?: string;
  format?: string;
  items?: JsonSchema | JsonSchema[];
  additionalItems?: boolean | JsonSchema;
  maxItems?: number;
  minItems?: number;
  uniqueItems?: boolean;
  contains?: JsonSchema;
  maxProperties?: number;
  minProperties?: number;
  required?: string[];
  properties?: Record<string, JsonSchema>;
  patternProperties?: Record<string, JsonSchema>;
  additionalProperties?: boolean | JsonSchema;
  propertyNames?: JsonSchema;
  dependencies?: Record<string, string[] | JsonSchema>;
  oneOf?: JsonSchema[];
  anyOf?: JsonSchema[];
  allOf?: JsonSchema[];
  not?: JsonSchema;
  if?: JsonSchema;
  then?: JsonSchema;
  else?: JsonSchema;
}

export interface SchemaValidationError {
  path: string;
  message: string;
  expectedType?: string;
  actualType?: string;
}

export interface SchemaState {
  enabled: boolean;
  schema: JsonSchema | null;
  schemaFilePath: string | null;
  errors: SchemaValidationError[];
  errorPaths: Set<string>;
}

export interface ParsedCommand {
  command: string;
  args: string[];
  raw: string;
}

export type CommandMode = 'none' | 'colon';

export interface CommandState {
  mode: CommandMode;
  buffer: string;
  cursor: number;
  history: string[];
  historyIndex: number;
}

export interface FileState {
  filePath: string;
  originalContent: string;
  currentContent: string;
}
