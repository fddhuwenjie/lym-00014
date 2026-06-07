import * as fs from 'fs';
import * as path from 'path';
import { TreeNode } from './types';
import { getSubtreeJson } from './jsonParser';

export function exportSubtree(node: TreeNode, outputPath?: string): string {
  const subtree = getSubtreeJson(node);
  const jsonStr = JSON.stringify(subtree, null, 2);

  let finalPath = outputPath;
  if (!finalPath) {
    const safeName = node.path ? node.path.replace(/[^a-zA-Z0-9_.-]/g, '_') : 'root';
    finalPath = path.join(process.cwd(), `export_${safeName}_${Date.now()}.json`);
  }

  fs.writeFileSync(finalPath, jsonStr, 'utf-8');
  return finalPath;
}

export function exportSubtreeMinified(node: TreeNode, outputPath?: string): string {
  const subtree = getSubtreeJson(node);
  const jsonStr = JSON.stringify(subtree);

  let finalPath = outputPath;
  if (!finalPath) {
    const safeName = node.path ? node.path.replace(/[^a-zA-Z0-9_.-]/g, '_') : 'root';
    finalPath = path.join(process.cwd(), `export_${safeName}_min_${Date.now()}.json`);
  }

  fs.writeFileSync(finalPath, jsonStr, 'utf-8');
  return finalPath;
}

export function getExportSuggestedName(node: TreeNode): string {
  const safeName = node.path ? node.path.replace(/[^a-zA-Z0-9_.-]/g, '_') : 'root';
  return `export_${safeName}.json`;
}
