import * as fs from 'fs';
import {
  JsonValue,
  JsonSchema,
  JsonSchemaType,
  SchemaValidationError,
  SchemaState,
  TreeState,
  NodeType,
} from './types';
import { getValueType } from './jsonParser';

const DRAFT_07_URL = 'http://json-schema.org/draft-07/schema#';

function jsonTypeToSchemaType(type: NodeType): JsonSchemaType {
  switch (type) {
    case 'string':
      return 'string';
    case 'number':
      return 'number';
    case 'boolean':
      return 'boolean';
    case 'null':
      return 'null';
    case 'array':
      return 'array';
    case 'object':
      return 'object';
    default:
      return 'string';
  }
}

function getUniqueValues(values: JsonValue[]): JsonValue[] {
  const seen = new Set<string>();
  const unique: JsonValue[] = [];

  for (const v of values) {
    const key = JSON.stringify(v);
    if (!seen.has(key)) {
      seen.add(key);
      unique.push(v);
    }
  }

  return unique;
}

function isInteger(value: number): boolean {
  return Number.isInteger(value);
}

function inferSchemaForValue(
  value: JsonValue,
  visited: Set<string> = new Set()
): JsonSchema {
  const type = getValueType(value);
  const schemaType = jsonTypeToSchemaType(type);
  const schema: JsonSchema = { type: schemaType };

  switch (type) {
    case 'string': {
      const strValue = value as string;
      if (strValue.length > 0) {
        const datePattern = /^\d{4}-\d{2}-\d{2}$/;
        const dateTimePattern = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(.\d+)?Z?$/;
        const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        const uriPattern = /^(https?:\/\/|mailto:|tel:)/i;

        if (datePattern.test(strValue)) {
          schema.format = 'date';
        } else if (dateTimePattern.test(strValue)) {
          schema.format = 'date-time';
        } else if (emailPattern.test(strValue)) {
          schema.format = 'email';
        } else if (uriPattern.test(strValue)) {
          schema.format = 'uri';
        }
      }
      break;
    }
    case 'number': {
      const numValue = value as number;
      if (isInteger(numValue)) {
        schema.type = 'integer';
      }
      break;
    }
    case 'array': {
      const arrValue = value as JsonValue[];
      if (arrValue.length > 0) {
        const elementTypes = arrValue.map((v) => getValueType(v));
        const uniqueTypes = [...new Set(elementTypes)];

        if (uniqueTypes.length === 1) {
          const elementValues = arrValue.filter(
            (v) => getValueType(v) === 'string'
          );
          if (elementValues.length >= 2 && elementValues.length <= 50) {
            const uniqueVals = getUniqueValues(elementValues);
            if (uniqueVals.length === elementValues.length && uniqueVals.length <= 10) {
              const itemSchema = inferSchemaForValue(arrValue[0], visited);
              itemSchema.enum = uniqueVals;
              schema.items = itemSchema;
            } else {
              schema.items = inferSchemaForValue(arrValue[0], visited);
            }
          } else {
            schema.items = inferSchemaForValue(arrValue[0], visited);
          }
        } else {
          schema.items = arrValue.map((v) => inferSchemaForValue(v, visited));
        }
        schema.minItems = arrValue.length > 0 ? 0 : undefined;
      }
      break;
    }
    case 'object': {
      const objValue = value as Record<string, JsonValue>;
      const keys = Object.keys(objValue);

      if (keys.length > 0) {
        const valueId = JSON.stringify(value);
        if (visited.has(valueId)) {
          return schema;
        }
        visited.add(valueId);

        schema.properties = {};
        schema.required = [];

        for (const key of keys) {
          const propValue = objValue[key];
          schema.properties[key] = inferSchemaForValue(propValue, new Set(visited));
          if (propValue !== undefined && propValue !== null) {
            schema.required.push(key);
          }
        }

        schema.additionalProperties = false;
      }
      break;
    }
  }

  return schema;
}

export function inferSchema(value: JsonValue): JsonSchema {
  const schema = inferSchemaForValue(value);
  schema.$schema = DRAFT_07_URL;
  schema.$id = 'inferred-schema.json';
  schema.title = 'Inferred JSON Schema';
  schema.description = 'Auto-generated JSON Schema (draft-07)';
  return schema;
}

export function inferSchemaFromTreeState(treeState: TreeState): JsonSchema | null {
  const root = treeState.nodes.get(treeState.rootId);
  if (!root) return null;
  return inferSchema(root.value);
}

export function validateValue(
  value: JsonValue,
  schema: JsonSchema,
  path: string = '',
  errors: SchemaValidationError[] = []
): SchemaValidationError[] {
  if (schema.type !== undefined) {
    const valueType = getValueType(value);
    const schemaTypes = Array.isArray(schema.type) ? schema.type : [schema.type];

    let typeMatch = false;
    for (const st of schemaTypes) {
      if (st === 'integer') {
        if (valueType === 'number' && isInteger(value as number)) {
          typeMatch = true;
          break;
        }
      } else if (jsonTypeToSchemaType(valueType) === st) {
        typeMatch = true;
        break;
      }
    }

    if (!typeMatch) {
      errors.push({
        path: path || '<root>',
        message: `Expected type ${schemaTypes.join(' or ')}, got ${valueType}`,
        expectedType: schemaTypes.join(' or '),
        actualType: valueType,
      });
      return errors;
    }
  }

  if (schema.enum !== undefined) {
    const valueStr = JSON.stringify(value);
    const match = schema.enum.some((e) => JSON.stringify(e) === valueStr);
    if (!match) {
      errors.push({
        path: path || '<root>',
        message: `Value ${JSON.stringify(value)} not in enum [${schema.enum.map((e) => JSON.stringify(e)).join(', ')}]`,
      });
    }
  }

  if (schema.const !== undefined) {
    if (JSON.stringify(value) !== JSON.stringify(schema.const)) {
      errors.push({
        path: path || '<root>',
        message: `Value must equal ${JSON.stringify(schema.const)}`,
      });
    }
  }

  const valueType = getValueType(value);

  if (valueType === 'string') {
    const strValue = value as string;

    if (schema.minLength !== undefined && strValue.length < schema.minLength) {
      errors.push({
        path: path || '<root>',
        message: `String length ${strValue.length} is less than minLength ${schema.minLength}`,
      });
    }

    if (schema.maxLength !== undefined && strValue.length > schema.maxLength) {
      errors.push({
        path: path || '<root>',
        message: `String length ${strValue.length} is greater than maxLength ${schema.maxLength}`,
      });
    }

    if (schema.pattern !== undefined) {
      const regex = new RegExp(schema.pattern);
      if (!regex.test(strValue)) {
        errors.push({
          path: path || '<root>',
          message: `String "${strValue}" does not match pattern "${schema.pattern}"`,
        });
      }
    }

    if (schema.format !== undefined) {
      const formatErrors = validateFormat(strValue, schema.format, path);
      if (formatErrors) {
        errors.push(formatErrors);
      }
    }
  }

  if (valueType === 'number') {
    const numValue = value as number;

    if (schema.multipleOf !== undefined) {
      if (numValue % schema.multipleOf !== 0) {
        errors.push({
          path: path || '<root>',
          message: `${numValue} is not a multiple of ${schema.multipleOf}`,
        });
      }
    }

    if (schema.minimum !== undefined) {
      if (numValue < schema.minimum) {
        errors.push({
          path: path || '<root>',
          message: `${numValue} is less than minimum ${schema.minimum}`,
        });
      }
    }

    if (schema.exclusiveMinimum !== undefined) {
      if (numValue <= schema.exclusiveMinimum) {
        errors.push({
          path: path || '<root>',
          message: `${numValue} is not greater than exclusiveMinimum ${schema.exclusiveMinimum}`,
        });
      }
    }

    if (schema.maximum !== undefined) {
      if (numValue > schema.maximum) {
        errors.push({
          path: path || '<root>',
          message: `${numValue} is greater than maximum ${schema.maximum}`,
        });
      }
    }

    if (schema.exclusiveMaximum !== undefined) {
      if (numValue >= schema.exclusiveMaximum) {
        errors.push({
          path: path || '<root>',
          message: `${numValue} is not less than exclusiveMaximum ${schema.exclusiveMaximum}`,
        });
      }
    }
  }

  if (valueType === 'array') {
    const arrValue = value as JsonValue[];

    if (schema.minItems !== undefined && arrValue.length < schema.minItems) {
      errors.push({
        path: path || '<root>',
        message: `Array length ${arrValue.length} is less than minItems ${schema.minItems}`,
      });
    }

    if (schema.maxItems !== undefined && arrValue.length > schema.maxItems) {
      errors.push({
        path: path || '<root>',
        message: `Array length ${arrValue.length} is greater than maxItems ${schema.maxItems}`,
      });
    }

    if (schema.uniqueItems) {
      const seen = new Set<string>();
      for (let i = 0; i < arrValue.length; i++) {
        const key = JSON.stringify(arrValue[i]);
        if (seen.has(key)) {
          errors.push({
            path: `${path}[${i}]`,
            message: `Duplicate item at index ${i}`,
          });
          break;
        }
        seen.add(key);
      }
    }

    if (schema.items !== undefined) {
      if (Array.isArray(schema.items)) {
        for (let i = 0; i < schema.items.length && i < arrValue.length; i++) {
          validateValue(arrValue[i], schema.items[i], `${path}[${i}]`, errors);
        }
        if (schema.additionalItems === false && arrValue.length > schema.items.length) {
          errors.push({
            path: path || '<root>',
            message: `Array has ${arrValue.length} items, but only ${schema.items.length} are allowed`,
          });
        } else if (
          typeof schema.additionalItems === 'object' &&
          arrValue.length > schema.items.length
        ) {
          for (let i = schema.items.length; i < arrValue.length; i++) {
            validateValue(
              arrValue[i],
              schema.additionalItems,
              `${path}[${i}]`,
              errors
            );
          }
        }
      } else {
        for (let i = 0; i < arrValue.length; i++) {
          validateValue(arrValue[i], schema.items, `${path}[${i}]`, errors);
        }
      }
    }

    if (schema.contains !== undefined) {
      let found = false;
      for (const item of arrValue) {
        const itemErrors: SchemaValidationError[] = [];
        validateValue(item, schema.contains, '', itemErrors);
        if (itemErrors.length === 0) {
          found = true;
          break;
        }
      }
      if (!found) {
        errors.push({
          path: path || '<root>',
          message: 'Array does not contain a matching item',
        });
      }
    }
  }

  if (valueType === 'object') {
    const objValue = value as Record<string, JsonValue>;
    const keys = Object.keys(objValue);

    if (schema.minProperties !== undefined && keys.length < schema.minProperties) {
      errors.push({
        path: path || '<root>',
        message: `Object has ${keys.length} properties, less than minProperties ${schema.minProperties}`,
      });
    }

    if (schema.maxProperties !== undefined && keys.length > schema.maxProperties) {
      errors.push({
        path: path || '<root>',
        message: `Object has ${keys.length} properties, greater than maxProperties ${schema.maxProperties}`,
      });
    }

    if (schema.required !== undefined) {
      for (const req of schema.required) {
        if (!(req in objValue) || objValue[req] === undefined) {
          errors.push({
            path: path ? `${path}.${req}` : req,
            message: `Missing required property: ${req}`,
          });
        }
      }
    }

    if (schema.properties !== undefined) {
      for (const [propName, propSchema] of Object.entries(schema.properties)) {
        if (propName in objValue) {
          const propPath = path ? `${path}.${propName}` : propName;
          validateValue(objValue[propName], propSchema, propPath, errors);
        }
      }
    }

    if (schema.patternProperties !== undefined) {
      for (const [pattern, propSchema] of Object.entries(schema.patternProperties)) {
        const regex = new RegExp(pattern);
        for (const key of keys) {
          if (regex.test(key)) {
            const propPath = path ? `${path}.${key}` : key;
            validateValue(objValue[key], propSchema, propPath, errors);
          }
        }
      }
    }

    if (schema.additionalProperties === false) {
      const allowedProps = new Set([
        ...(schema.properties ? Object.keys(schema.properties) : []),
        ...(schema.patternProperties
          ? keys.filter((k) =>
              Object.keys(schema.patternProperties!).some((p) => new RegExp(p).test(k))
            )
          : []),
      ]);

      for (const key of keys) {
        if (!allowedProps.has(key)) {
          errors.push({
            path: path ? `${path}.${key}` : key,
            message: `Additional property "${key}" is not allowed`,
          });
        }
      }
    } else if (typeof schema.additionalProperties === 'object') {
      const definedProps = new Set(
        schema.properties ? Object.keys(schema.properties) : []
      );
      const patternProps = schema.patternProperties
        ? Object.keys(schema.patternProperties)
        : [];

      for (const key of keys) {
        if (definedProps.has(key)) continue;
        const matchesPattern = patternProps.some((p) => new RegExp(p).test(key));
        if (matchesPattern) continue;

        const propPath = path ? `${path}.${key}` : key;
        validateValue(
          objValue[key],
          schema.additionalProperties,
          propPath,
          errors
        );
      }
    }

    if (schema.propertyNames !== undefined) {
      for (const key of keys) {
        const nameErrors: SchemaValidationError[] = [];
        validateValue(key, schema.propertyNames, '', nameErrors);
        if (nameErrors.length > 0) {
          errors.push({
            path: path ? `${path}.${key}` : key,
            message: `Property name "${key}" is invalid: ${nameErrors[0].message}`,
          });
        }
      }
    }

    if (schema.dependencies !== undefined) {
      for (const [prop, dep] of Object.entries(schema.dependencies)) {
        if (prop in objValue) {
          if (Array.isArray(dep)) {
            for (const requiredProp of dep) {
              if (!(requiredProp in objValue)) {
                errors.push({
                  path: path ? `${path}.${requiredProp}` : requiredProp,
                  message: `Property "${requiredProp}" is required when "${prop}" is present`,
                });
              }
            }
          } else {
            validateValue(value, dep, path, errors);
          }
        }
      }
    }
  }

  if (schema.allOf !== undefined) {
    for (let i = 0; i < schema.allOf.length; i++) {
      validateValue(value, schema.allOf[i], path, errors);
    }
  }

  if (schema.anyOf !== undefined) {
    let anyMatch = false;
    for (const subSchema of schema.anyOf) {
      const subErrors: SchemaValidationError[] = [];
      validateValue(value, subSchema, '', subErrors);
      if (subErrors.length === 0) {
        anyMatch = true;
        break;
      }
    }
    if (!anyMatch) {
      errors.push({
        path: path || '<root>',
        message: 'Value does not match any of the "anyOf" schemas',
      });
    }
  }

  if (schema.oneOf !== undefined) {
    let matchCount = 0;
    for (const subSchema of schema.oneOf) {
      const subErrors: SchemaValidationError[] = [];
      validateValue(value, subSchema, '', subErrors);
      if (subErrors.length === 0) {
        matchCount++;
      }
    }
    if (matchCount !== 1) {
      errors.push({
        path: path || '<root>',
        message: `Value matches ${matchCount} of the "oneOf" schemas, expected exactly 1`,
      });
    }
  }

  if (schema.not !== undefined) {
    const notErrors: SchemaValidationError[] = [];
    validateValue(value, schema.not, '', notErrors);
    if (notErrors.length === 0) {
      errors.push({
        path: path || '<root>',
        message: 'Value matches the "not" schema, but should not',
      });
    }
  }

  if (schema.if !== undefined) {
    const ifErrors: SchemaValidationError[] = [];
    validateValue(value, schema.if, '', ifErrors);
    if (ifErrors.length === 0 && schema.then !== undefined) {
      validateValue(value, schema.then, path, errors);
    } else if (ifErrors.length > 0 && schema.else !== undefined) {
      validateValue(value, schema.else, path, errors);
    }
  }

  return errors;
}

function validateFormat(
  value: string,
  format: string,
  path: string
): SchemaValidationError | null {
  const formats: Record<string, RegExp> = {
    'date': /^\d{4}-\d{2}-\d{2}$/,
    'date-time': /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(.\d+)?Z?$/,
    'time': /^\d{2}:\d{2}:\d{2}(.\d+)?$/,
    'email': /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
    'idn-email': /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
    'hostname': /^[a-zA-Z0-9]([a-zA-Z0-9-]*[a-zA-Z0-9])?(\.[a-zA-Z0-9]([a-zA-Z0-9-]*[a-zA-Z0-9])?)*$/,
    'idn-hostname': /^[a-zA-Z0-9]([a-zA-Z0-9-]*[a-zA-Z0-9])?(\.[a-zA-Z0-9]([a-zA-Z0-9-]*[a-zA-Z0-9])?)*$/,
    'ipv4': /^(\d{1,3}\.){3}\d{1,3}$/,
    'ipv6': /^([0-9a-fA-F]{1,4}:){7}[0-9a-fA-F]{1,4}$/,
    'uri': /^(https?:\/\/|mailto:|tel:|urn:)/i,
    'uri-reference': /^(\w+:\/\/|mailto:|tel:|urn:|\/|\.\/|\.\.\/)/i,
    'iri': /^(https?:\/\/|mailto:|tel:|urn:)/i,
    'iri-reference': /^(\w+:\/\/|mailto:|tel:|urn:|\/|\.\/|\.\.\/)/i,
    'uri-template': /^(https?:\/\/|mailto:|tel:|urn:).*\{.*\}/i,
    'json-pointer': /^(\/([^~\/]|~[01])*)*$/,
    'relative-json-pointer': /^\d+(\/([^~\/]|~[01])*)*$/,
    'regex': /^\/.*\/[gimsuy]*$/,
    'uuid': /^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$/,
  };

  const regex = formats[format];
  if (regex && !regex.test(value)) {
    return {
      path: path || '<root>',
      message: `String "${value}" is not a valid ${format}`,
    };
  }

  return null;
}

export function validateTreeState(
  treeState: TreeState,
  schema: JsonSchema
): SchemaValidationError[] {
  const root = treeState.nodes.get(treeState.rootId);
  if (!root) return [];

  const errors = validateValue(root.value, schema);

  const errorPaths = new Set<string>();
  for (const error of errors) {
    errorPaths.add(error.path);
  }

  for (const node of treeState.nodes.values()) {
    if (errorPaths.has(node.path)) {
      const nodeErrors = errors.filter((e) => e.path === node.path);
      node.schemaError = nodeErrors.map((e) => e.message).join('; ');
    } else {
      node.schemaError = undefined;
    }
  }

  return errors;
}

export function loadSchema(filePath: string): JsonSchema | null {
  try {
    const content = fs.readFileSync(filePath, 'utf-8');
    const schema = JSON.parse(content) as JsonSchema;
    return schema;
  } catch (error) {
    console.error('Failed to load schema:', error);
    return null;
  }
}

export function exportSchema(schema: JsonSchema, filePath: string): boolean {
  try {
    const content = JSON.stringify(schema, null, 2);
    fs.writeFileSync(filePath, content, 'utf-8');
    return true;
  } catch (error) {
    console.error('Failed to export schema:', error);
    return false;
  }
}

export function createSchemaState(): SchemaState {
  return {
    enabled: false,
    schema: null,
    schemaFilePath: null,
    errors: [],
    errorPaths: new Set<string>(),
  };
}

export function updateSchemaValidation(
  schemaState: SchemaState,
  treeState: TreeState
): void {
  if (!schemaState.enabled || !schemaState.schema) {
    for (const node of treeState.nodes.values()) {
      node.schemaError = undefined;
    }
    schemaState.errors = [];
    schemaState.errorPaths.clear();
    return;
  }

  const errors = validateTreeState(treeState, schemaState.schema);
  schemaState.errors = errors;
  schemaState.errorPaths = new Set(errors.map((e) => e.path));
}

export function getSchemaErrorSummary(schemaState: SchemaState): string {
  if (!schemaState.enabled || schemaState.errors.length === 0) {
    return 'Schema validation: OK';
  }
  return `${schemaState.errors.length} schema validation error(s)`;
}
