import { ParsedCommand, CommandState, CommandMode } from './types';

export function createCommandState(): CommandState {
  return {
    mode: 'none',
    buffer: '',
    cursor: 0,
    history: [],
    historyIndex: -1,
  };
}

export function startCommandMode(state: CommandState): void {
  state.mode = 'colon';
  state.buffer = '';
  state.cursor = 0;
  state.historyIndex = -1;
}

export function cancelCommandMode(state: CommandState): void {
  state.mode = 'none';
  state.buffer = '';
  state.cursor = 0;
  state.historyIndex = -1;
}

export function addToCommandBuffer(state: CommandState, char: string): void {
  if (state.mode !== 'colon') return;
  state.buffer = state.buffer.slice(0, state.cursor) + char + state.buffer.slice(state.cursor);
  state.cursor++;
}

export function backspaceCommandBuffer(state: CommandState): void {
  if (state.mode !== 'colon') return;
  if (state.cursor > 0) {
    state.buffer = state.buffer.slice(0, state.cursor - 1) + state.buffer.slice(state.cursor);
    state.cursor--;
  }
}

export function moveCursorLeft(state: CommandState): void {
  if (state.mode !== 'colon') return;
  state.cursor = Math.max(0, state.cursor - 1);
}

export function moveCursorRight(state: CommandState): void {
  if (state.mode !== 'colon') return;
  state.cursor = Math.min(state.buffer.length, state.cursor + 1);
}

export function moveCursorHome(state: CommandState): void {
  if (state.mode !== 'colon') return;
  state.cursor = 0;
}

export function moveCursorEnd(state: CommandState): void {
  if (state.mode !== 'colon') return;
  state.cursor = state.buffer.length;
}

export function historyPrev(state: CommandState): void {
  if (state.mode !== 'colon' || state.history.length === 0) return;
  if (state.historyIndex < state.history.length - 1) {
    state.historyIndex++;
    state.buffer = state.history[state.historyIndex];
    state.cursor = state.buffer.length;
  }
}

export function historyNext(state: CommandState): void {
  if (state.mode !== 'colon') return;
  if (state.historyIndex > 0) {
    state.historyIndex--;
    state.buffer = state.history[state.historyIndex];
    state.cursor = state.buffer.length;
  } else if (state.historyIndex === 0) {
    state.historyIndex = -1;
    state.buffer = '';
    state.cursor = 0;
  }
}

export function addToHistory(state: CommandState, command: string): void {
  if (!command.trim()) return;
  if (state.history[0] !== command.trim()) {
    state.history.unshift(command.trim());
    if (state.history.length > 100) {
      state.history = state.history.slice(0, 100);
    }
  }
  state.historyIndex = -1;
}

export function parseCommand(input: string): ParsedCommand | null {
  const trimmed = input.trim();
  if (!trimmed) return null;

  const parts: string[] = [];
  let current = '';
  let inQuotes = false;
  let quoteChar = '';

  for (let i = 0; i < trimmed.length; i++) {
    const char = trimmed[i];

    if (inQuotes) {
      if (char === quoteChar) {
        inQuotes = false;
        quoteChar = '';
      } else {
        current += char;
      }
    } else {
      if (char === '"' || char === "'") {
        inQuotes = true;
        quoteChar = char;
      } else if (char === ' ') {
        if (current) {
          parts.push(current);
          current = '';
        }
      } else {
        current += char;
      }
    }
  }

  if (current) {
    parts.push(current);
  }

  if (parts.length === 0) return null;

  return {
    command: parts[0].toLowerCase(),
    args: parts.slice(1),
    raw: trimmed,
  };
}

export function executeCommand(
  parsed: ParsedCommand,
  context: {
    onWrite: (path?: string) => { success: boolean; message: string };
    onQuit: () => { success: boolean; message: string; shouldConfirm: boolean };
    onDiff: (path: string) => { success: boolean; message: string };
    onSchemaInfer: () => { success: boolean; message: string };
    onSchemaLoad: (path: string) => { success: boolean; message: string };
    onSchemaExport: (path: string) => { success: boolean; message: string };
    onSchemaToggle: (enabled: boolean) => { success: boolean; message: string };
  }
): { success: boolean; message: string; shouldExit?: boolean; shouldConfirmExit?: boolean } {
  switch (parsed.command) {
    case 'w': {
      const result = context.onWrite(parsed.args[0]);
      return { success: result.success, message: result.message };
    }
    case 'wq': {
      const writeResult = context.onWrite();
      if (writeResult.success) {
        const quitResult = context.onQuit();
        return {
          success: true,
          message: 'Saved and quit',
          shouldExit: true,
        };
      }
      return { success: false, message: writeResult.message };
    }
    case 'q': {
      const result = context.onQuit();
      return {
        success: result.success,
        message: result.message,
        shouldExit: !result.shouldConfirm,
        shouldConfirmExit: result.shouldConfirm,
      };
    }
    case 'q!': {
      return {
        success: true,
        message: 'Quit without saving',
        shouldExit: true,
      };
    }
    case 'diff': {
      if (parsed.args.length === 0) {
        return { success: false, message: 'Usage: :diff <file.json>' };
      }
      const result = context.onDiff(parsed.args[0]);
      return { success: result.success, message: result.message };
    }
    case 'schema': {
      if (parsed.args.length === 0) {
        return { success: false, message: 'Usage: :schema <infer|load|export|on|off> [args]' };
      }
      const subcommand = parsed.args[0].toLowerCase();
      switch (subcommand) {
        case 'infer':
          return context.onSchemaInfer();
        case 'load':
          if (parsed.args.length < 2) {
            return { success: false, message: 'Usage: :schema load <schema.json>' };
          }
          return context.onSchemaLoad(parsed.args[1]);
        case 'export':
          if (parsed.args.length < 2) {
            return { success: false, message: 'Usage: :schema export <output.json>' };
          }
          return context.onSchemaExport(parsed.args[1]);
        case 'on':
          return context.onSchemaToggle(true);
        case 'off':
          return context.onSchemaToggle(false);
        default:
          return { success: false, message: `Unknown schema subcommand: ${subcommand}` };
      }
    }
    case 'help':
      return {
        success: true,
        message:
          'Commands: :w [path] - save | :q - quit | :q! - force quit | :wq - save and quit | :diff <file> - compare | :schema infer|load|export|on|off',
      };
    default:
      return { success: false, message: `Unknown command: ${parsed.command}. Type :help for help.` };
  }
}

export function getCommandDisplay(state: CommandState): string {
  if (state.mode === 'none') return '';
  const prefix = ':';
  const before = state.buffer.slice(0, state.cursor);
  const after = state.buffer.slice(state.cursor);
  return `${prefix}${before}|${after}`;
}
