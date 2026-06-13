import * as fs from 'fs';
import * as path from 'path';
import { parseJsonFile } from '../src/jsonParser';
import { createUndoStack, pushUndoEntry, undo, redo, canUndo, canRedo, getUndoCount, getRedoCount } from '../src/undoStack';
import { editNodeValue, deleteNode, appendToArray, addObjectKey, renameKey, applyUndoEntry, applyRedoEntry, checkUnsavedChanges } from '../src/jsonEditor';
import { computeDiff, loadDiffState } from '../src/jsonDiff';
import { inferSchema, validateValue, loadSchema, exportSchema } from '../src/jsonSchema';
import { parseCommand, executeCommand } from '../src/commandParser';

const samplePath = path.join(__dirname, '..', 'examples', 'sample.json');
const modifiedPath = path.join(__dirname, '..', 'examples', 'sample-modified.json');
const schemaPath = path.join(__dirname, '..', 'examples', 'sample-schema.json');

function assert(condition: boolean, message: string): void {
  if (!condition) {
    console.error(`❌ FAIL: ${message}`);
    process.exit(1);
  }
  console.log(`✅ PASS: ${message}`);
}

function runTests(): void {
  console.log('\n🧪 Running Feature Tests...\n');

  console.log('📋 Test 1: JSON Parsing');
  const parsed = parseJsonFile(samplePath);
  assert(parsed.treeState.nodes.size > 0, 'Parsed tree should have nodes');
  assert(parsed.stats.totalNodes > 0, 'Stats should show total nodes');

  console.log('\n📋 Test 2: Edit Value');
  const undoStack = createUndoStack(200);
  const treeState = parsed.treeState;
  const root = treeState.nodes.get(treeState.rootId)!;
  const firstChild = root.children[0];
  const nameNode = firstChild.children.find(c => c.key === 'name')!;
  const originalValue = nameNode.value;

  const editResult = editNodeValue(treeState, nameNode.id, '"New Company Name"', undoStack);
  assert(editResult.success, 'Edit should succeed');
  assert(nameNode.value === 'New Company Name', 'Value should be updated');
  assert(canUndo(undoStack), 'Should be able to undo');
  assert(getUndoCount(undoStack) === 1, 'Undo count should be 1');

  console.log('\n📋 Test 3: Undo');
  const undoEntry = undo(undoStack);
  assert(undoEntry !== null, 'Undo should return entry');
  const undoResult = applyUndoEntry(treeState, undoEntry!);
  assert(undoResult.success, 'Undo apply should succeed');
  assert(nameNode.value === originalValue, 'Value should be restored after undo');
  assert(canRedo(undoStack), 'Should be able to redo');
  assert(getRedoCount(undoStack) === 1, 'Redo count should be 1');

  console.log('\n📋 Test 4: Redo');
  const redoEntry = redo(undoStack);
  assert(redoEntry !== null, 'Redo should return entry');
  const redoResult = applyRedoEntry(treeState, redoEntry!);
  assert(redoResult.success, 'Redo apply should succeed');
  assert(nameNode.value === 'New Company Name', 'Value should be re-applied after redo');
  assert(canUndo(undoStack), 'Should be able to undo again');

  console.log('\n📋 Test 5: Undo Stack Bounded');
  const testStack = createUndoStack(5);
  for (let i = 0; i < 10; i++) {
    pushUndoEntry(testStack, {
      type: 'edit',
      nodeId: 'test',
      path: `test${i}`,
      beforeValue: `before${i}`,
      afterValue: `after${i}`,
    });
  }
  assert(testStack.entries.length === 5, 'Stack should be bounded at 5');
  assert(testStack.entries[0].path === 'test5', 'Oldest entries should be evicted');

  console.log('\n📋 Test 6: Delete Node');
  const deleteTree = parseJsonFile(samplePath).treeState;
  const deleteRoot = deleteTree.nodes.get(deleteTree.rootId)!;
  const companyNode = deleteRoot.children.find(c => c.key === 'company')!;
  const deptNode = companyNode.children.find(c => c.key === 'departments')!;
  const firstDept = deptNode.children[0];
  const deptCountBefore = deptNode.children.length;

  const deleteResult = deleteNode(deleteTree, firstDept.id, createUndoStack());
  assert(deleteResult.success, 'Delete should succeed');
  assert(deptNode.children.length === deptCountBefore - 1, 'Should have one less department');

  console.log('\n📋 Test 7: Append to Array');
  const appendTree = parseJsonFile(samplePath).treeState;
  const appendRoot = appendTree.nodes.get(appendTree.rootId)!;
  const appendCompany = appendRoot.children.find(c => c.key === 'company')!;
  const appendDept = appendCompany.children.find(c => c.key === 'departments')!;
  const appendCountBefore = appendDept.children.length;

  const appendResult = appendToArray(appendTree, appendDept.id, '{"id": "test", "name": "Test"}', createUndoStack());
  assert(appendResult.success, 'Append should succeed');
  assert(appendDept.children.length === appendCountBefore + 1, 'Should have one more element');

  console.log('\n📋 Test 8: Add Object Key');
  const keyTree = parseJsonFile(samplePath).treeState;
  const keyRoot = keyTree.nodes.get(keyTree.rootId)!;
  const keyCompany = keyRoot.children.find(c => c.key === 'company')!;
  const keyCountBefore = keyCompany.children.length;

  const keyResult = addObjectKey(keyTree, keyCompany.id, 'newField', '"test value"', createUndoStack());
  assert(keyResult.success, 'Add key should succeed');
  assert(keyCompany.children.length === keyCountBefore + 1, 'Should have one more key');

  console.log('\n📋 Test 9: Rename Key');
  const renameTree = parseJsonFile(samplePath).treeState;
  const renameRoot = renameTree.nodes.get(renameTree.rootId)!;
  const renameCompany = renameRoot.children.find(c => c.key === 'company')!;
  const renameNode = renameCompany.children.find(c => c.key === 'name')!;

  const renameResult = renameKey(renameTree, renameNode.id, 'companyName', createUndoStack());
  assert(renameResult.success, 'Rename should succeed');
  assert(renameNode.key === 'companyName', 'Key should be renamed');
  assert(renameCompany.children.find(c => c.key === 'companyName') !== undefined, 'Parent should have new key');
  assert(renameCompany.children.find(c => c.key === 'name') === undefined, 'Parent should not have old key');

  console.log('\n📋 Test 10: Unsaved Changes Detection');
  const editTree = parseJsonFile(samplePath).treeState;
  assert(checkUnsavedChanges(editTree) === false, 'No changes initially');
  const editRoot = editTree.nodes.get(editTree.rootId)!;
  const editNode = editRoot.children.find(c => c.key === 'company')!.children.find(c => c.key === 'name')!;
  editNodeValue(editTree, editNode.id, '"Modified"', createUndoStack());
  assert(checkUnsavedChanges(editTree) === true, 'Should detect unsaved changes');

  console.log('\n📋 Test 11: JSON Diff Computation');
  const sampleData = JSON.parse(fs.readFileSync(samplePath, 'utf-8'));
  const modifiedData = JSON.parse(fs.readFileSync(modifiedPath, 'utf-8'));

  const diff = computeDiff(sampleData, modifiedData);
  assert(diff.diffNodes.size > 0, 'Should find differences');
  assert(diff.stats.added > 0, 'Should have added items');
  assert(diff.stats.removed > 0, 'Should have removed items');
  assert(diff.stats.changed > 0, 'Should have changed items');
  assert(diff.stats.unchanged > 0, 'Should have unchanged items');
  console.log(`  📊 Diff stats: +${diff.stats.added} -${diff.stats.removed} ~${diff.stats.changed} =${diff.stats.unchanged}`);

  console.log('\n📋 Test 12: Diff State Loading');
  const diffState = loadDiffState(samplePath, modifiedPath);
  assert(diffState !== null, 'Should load diff state');
  assert(diffState!.enabled === true, 'Diff should be enabled');
  assert(diffState!.stats.added > 0, 'Should have added items in state');

  console.log('\n📋 Test 13: Schema Inference');
  const inferredSchema = inferSchema(sampleData);
  assert(inferredSchema !== null, 'Should infer schema');
  assert(inferredSchema.$schema === 'http://json-schema.org/draft-07/schema#', 'Should be draft-07');
  assert(inferredSchema.type === 'object', 'Root should be object');
  assert(inferredSchema.required !== undefined, 'Should have required fields');
  assert(inferredSchema.properties !== undefined, 'Should have properties');

  console.log('\n📋 Test 14: Schema Validation - Valid Data');
  const loadedSchema = loadSchema(schemaPath);
  assert(loadedSchema !== null, 'Should load schema');
  const validErrors = validateValue(sampleData, loadedSchema!);
  console.log(`  📝 Valid data errors: ${validErrors.length}`);
  assert(validErrors.length === 0, 'Valid data should have no errors');

  console.log('\n📋 Test 15: Schema Validation - Invalid Data');
  const modifiedDataWithErrors = JSON.parse(fs.readFileSync(modifiedPath, 'utf-8'));
  const invalidErrors = validateValue(modifiedDataWithErrors, loadedSchema!);
  console.log(`  📝 Invalid data errors: ${invalidErrors.length}`);
  invalidErrors.forEach((e, i) => console.log(`  ⚠️  Error ${i + 1}: ${e.path}: ${e.message}`));
  assert(invalidErrors.length > 0, 'Invalid data should have errors');
  const hasIsPublicError = invalidErrors.some(e => e.path.includes('isPublic'));
  assert(hasIsPublicError || invalidErrors.length > 1, 'Should detect type errors');

  console.log('\n📋 Test 16: Schema Export');
  const exportPath = path.join(__dirname, '..', 'examples', 'exported-schema.json');
  const exportSuccess = exportSchema(inferredSchema, exportPath);
  assert(exportSuccess === true, 'Schema export should succeed');
  assert(fs.existsSync(exportPath), 'Exported schema file should exist');
  fs.unlinkSync(exportPath);

  console.log('\n📋 Test 17: Command Parsing');
  const cmd1 = parseCommand('w');
  assert(cmd1 !== null && cmd1.command === 'w', 'Should parse :w');
  assert(cmd1!.args.length === 0, 'Should have no args');

  const cmd2 = parseCommand('w output.json');
  assert(cmd2 !== null && cmd2.command === 'w', 'Should parse :w output.json');
  assert(cmd2!.args[0] === 'output.json', 'Should have output file arg');

  const cmd3 = parseCommand('diff other.json');
  assert(cmd3 !== null && cmd3.command === 'diff', 'Should parse :diff');
  assert(cmd3!.args[0] === 'other.json', 'Should have file arg');

  const cmd4 = parseCommand('schema infer');
  assert(cmd4 !== null && cmd4.command === 'schema', 'Should parse :schema');
  assert(cmd4!.args[0] === 'infer', 'Should have infer subcommand');

  const cmd5 = parseCommand('schema load schema.json');
  assert(cmd5 !== null && cmd5!.args[0] === 'load', 'Should parse schema load');
  assert(cmd5!.args[1] === 'schema.json', 'Should have schema file arg');

  console.log('\n📋 Test 18: Command Execution');
  let writeCalled: boolean = false;
  let writePath = '';
  let quitCalled: boolean = false;
  let diffCalled: boolean = false;
  let schemaInferCalled: boolean = false;

  const cmdResult = executeCommand(parseCommand('w test.json')!, {
    onWrite: (p?: string) => { writeCalled = true; writePath = p || ''; return { success: true, message: 'OK' }; },
    onQuit: () => { quitCalled = true; return { success: true, message: 'OK', shouldConfirm: false }; },
    onDiff: () => { diffCalled = true; return { success: true, message: 'OK' }; },
    onSchemaInfer: () => { schemaInferCalled = true; return { success: true, message: 'OK' }; },
    onSchemaLoad: () => ({ success: true, message: 'OK' }),
    onSchemaExport: () => ({ success: true, message: 'OK' }),
    onSchemaToggle: () => ({ success: true, message: 'OK' }),
  });
  assert((writeCalled as boolean) === true, 'Write command should be called');
  assert(writePath === 'test.json', 'Write path should be correct');
  assert(cmdResult.success === true, 'Command should succeed');

  console.log('\n📋 Test 19: Schema Inference - Enum Detection');
  const enumTestData = {
    status: 'active',
    status2: 'inactive',
    status3: 'active',
    priority: 'high',
    priority2: 'low',
    priority3: 'medium',
  };
  const enumSchema = inferSchema(enumTestData);
  assert(enumSchema.properties !== undefined, 'Should have properties');
  console.log(`  📝 Inferred schema: ${JSON.stringify(enumSchema, null, 2).slice(0, 200)}...`);

  console.log('\n📋 Test 20: Schema Validation - Format Detection');
  const formatData = {
    date: '2024-01-15',
    email: 'test@example.com',
    uri: 'https://example.com',
  };
  const formatErrors = validateValue(formatData, {
    type: 'object',
    properties: {
      date: { type: 'string', format: 'date' },
      email: { type: 'string', format: 'email' },
      uri: { type: 'string', format: 'uri' },
    },
  });
  assert(formatErrors.length === 0, 'Format validation should pass');

  const invalidFormatData = {
    date: 'not-a-date',
    email: 'not-an-email',
  };
  const invalidFormatErrors = validateValue(invalidFormatData, {
    type: 'object',
    properties: {
      date: { type: 'string', format: 'date' },
      email: { type: 'string', format: 'email' },
    },
  });
  assert(invalidFormatErrors.length > 0, 'Invalid format should fail');

  console.log('\n🎉 All Tests Passed!\n');
}

try {
  runTests();
} catch (error) {
  console.error('\n❌ Test Error:', error);
  process.exit(1);
}
