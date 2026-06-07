import React, { useState, useEffect, useRef } from 'react';
import { Box, Text, useInput } from 'ink';
import { FilterOptions, NodeType } from '../types';

interface FilterPanelProps {
  isVisible: boolean;
  onApply: (filter: FilterOptions) => void;
  onClear: () => void;
  onClose: () => void;
}

const ALL_TYPES: NodeType[] = ['object', 'array', 'string', 'number', 'boolean', 'null'];
const TYPE_LABELS: Record<NodeType, string> = {
  object: 'Object',
  array: 'Array',
  string: 'String',
  number: 'Number',
  boolean: 'Boolean',
  null: 'Null',
};

type FilterField = 'types' | 'key' | 'value' | 'min' | 'max' | 'apply' | 'clear';

export const FilterPanel: React.FC<FilterPanelProps> = ({
  isVisible,
  onApply,
  onClear,
  onClose,
}) => {
  const [selectedTypes, setSelectedTypes] = useState<NodeType[]>([]);
  const [keyPattern, setKeyPattern] = useState('');
  const [valuePattern, setValuePattern] = useState('');
  const [minValue, setMinValue] = useState('');
  const [maxValue, setMaxValue] = useState('');
  const [activeField, setActiveField] = useState<FilterField>('types');
  const [typeCursor, setTypeCursor] = useState(0);
  const keyInputRef = useRef('');
  const valueInputRef = useRef('');
  const minInputRef = useRef('');
  const maxInputRef = useRef('');

  const stateRef = useRef({
    isVisible,
    activeField,
    typeCursor,
    selectedTypes,
    keyPattern,
    valuePattern,
    minValue,
    maxValue,
  });

  useEffect(() => {
    stateRef.current = {
      isVisible,
      activeField,
      typeCursor,
      selectedTypes,
      keyPattern,
      valuePattern,
      minValue,
      maxValue,
    };
  }, [isVisible, activeField, typeCursor, selectedTypes, keyPattern, valuePattern, minValue, maxValue]);

  useEffect(() => {
    if (isVisible) {
      setSelectedTypes([]);
      setKeyPattern('');
      setValuePattern('');
      setMinValue('');
      setMaxValue('');
      setActiveField('types');
      setTypeCursor(0);
      keyInputRef.current = '';
      valueInputRef.current = '';
      minInputRef.current = '';
      maxInputRef.current = '';
    }
  }, [isVisible]);

  const handleInput = (input: string, ref: React.MutableRefObject<string>, setter: (v: string) => void) => {
    ref.current += input;
    setter(ref.current);
  };

  const handleBackspace = (ref: React.MutableRefObject<string>, setter: (v: string) => void) => {
    ref.current = ref.current.slice(0, -1);
    setter(ref.current);
  };

  useInput((input, key) => {
    const state = stateRef.current;
    if (!state.isVisible) return;

    if (key.escape) {
      onClose();
      return;
    }

    if (state.activeField === 'types') {
      if (key.return) {
        setActiveField('key');
        return;
      }
      if (input === 'j' || key.downArrow) {
        setTypeCursor((c) => Math.min(c + 1, ALL_TYPES.length - 1));
        return;
      }
      if (input === 'k' || key.upArrow) {
        setTypeCursor((c) => Math.max(c - 1, 0));
        return;
      }
      if (input === ' ') {
        const t = ALL_TYPES[state.typeCursor];
        setSelectedTypes((prev) => {
          if (prev.includes(t)) {
            return prev.filter((x) => x !== t);
          }
          return [...prev, t];
        });
        return;
      }
      if (input === 'a' || input === 'A') {
        setSelectedTypes([...ALL_TYPES]);
        return;
      }
    }

    if (state.activeField === 'key' || state.activeField === 'value' || state.activeField === 'min' || state.activeField === 'max') {
      const refs: Record<string, React.MutableRefObject<string>> = {
        key: keyInputRef,
        value: valueInputRef,
        min: minInputRef,
        max: maxInputRef,
      };
      const setters: Record<string, (v: string) => void> = {
        key: setKeyPattern,
        value: setValuePattern,
        min: setMinValue,
        max: setMaxValue,
      };

      if (key.return) {
        const order: FilterField[] = ['types', 'key', 'value', 'min', 'max', 'apply', 'clear'];
        const currentIdx = order.indexOf(state.activeField);
        setActiveField(order[currentIdx + 1] || 'apply');
        return;
      }

      if (key.backspace || key.delete) {
        handleBackspace(refs[state.activeField], setters[state.activeField]);
        return;
      }

      if (key.tab) {
        const order: FilterField[] = ['types', 'key', 'value', 'min', 'max', 'apply', 'clear'];
        const currentIdx = order.indexOf(state.activeField);
        setActiveField(order[(currentIdx + 1) % order.length]);
        return;
      }

      if (!key.ctrl && !key.meta && input) {
        handleInput(input, refs[state.activeField], setters[state.activeField]);
      }
      return;
    }

    if (state.activeField === 'apply') {
      if (key.return || input === ' ') {
        const filter: FilterOptions = {
          types: state.selectedTypes,
          keyPattern: state.keyPattern || null,
          valuePattern: state.valuePattern || null,
          minValue: state.minValue ? parseFloat(state.minValue) : null,
          maxValue: state.maxValue ? parseFloat(state.maxValue) : null,
        };
        onApply(filter);
        onClose();
        return;
      }
      if (key.tab || input === 'j' || key.downArrow) {
        setActiveField('clear');
        return;
      }
    }

    if (state.activeField === 'clear') {
      if (key.return || input === ' ') {
        onClear();
        onClose();
        return;
      }
      if (key.tab || input === 'k' || key.upArrow) {
        setActiveField('apply');
        return;
      }
    }

    if (key.tab) {
      const order: FilterField[] = ['types', 'key', 'value', 'min', 'max', 'apply', 'clear'];
      const currentIdx = order.indexOf(state.activeField);
      setActiveField(order[(currentIdx + 1) % order.length]);
    }
  });

  if (!isVisible) return null;

  return (
    <Box
      flexDirection="column"
      padding={1}
      borderStyle="round"
      borderColor="green"
    >
      <Text bold color="green">
        🔍 Filter Options
      </Text>
      <Text> </Text>

      <Text bold={activeField === 'types'} color={activeField === 'types' ? 'cyan' : 'gray'}>
        Types (Space to toggle, a to select all, Enter to next):
      </Text>
      {ALL_TYPES.map((t, i) => (
        <Text key={t} color={typeCursor === i ? 'white' : 'gray'}>
          <Text backgroundColor={typeCursor === i ? 'blue' : undefined}>
            {typeCursor === i ? '> ' : '  '}
            {selectedTypes.includes(t) ? '[✓]' : '[ ]'} {TYPE_LABELS[t]}
          </Text>
        </Text>
      ))}
      <Text> </Text>

      <Text bold={activeField === 'key'} color={activeField === 'key' ? 'cyan' : 'gray'}>
        Key pattern (regex): {activeField === 'key' ? '> ' : ''}{keyPattern || '(none)'}
      </Text>
      <Text bold={activeField === 'value'} color={activeField === 'value' ? 'cyan' : 'gray'}>
        Value pattern (regex): {activeField === 'value' ? '> ' : ''}{valuePattern || '(none)'}
      </Text>
      <Text> </Text>

      <Text bold={activeField === 'min'} color={activeField === 'min' ? 'cyan' : 'gray'}>
        Min number value: {activeField === 'min' ? '> ' : ''}{minValue || '(none)'}
      </Text>
      <Text bold={activeField === 'max'} color={activeField === 'max' ? 'cyan' : 'gray'}>
        Max number value: {activeField === 'max' ? '> ' : ''}{maxValue || '(none)'}
      </Text>
      <Text> </Text>

      <Box>
        <Text
          bold={activeField === 'apply'}
          backgroundColor={activeField === 'apply' ? 'green' : undefined}
          color={activeField === 'apply' ? 'black' : 'green'}
        >
          [ Apply Filter ]
        </Text>
        <Text>  </Text>
        <Text
          bold={activeField === 'clear'}
          backgroundColor={activeField === 'clear' ? 'red' : undefined}
          color={activeField === 'clear' ? 'black' : 'red'}
        >
          [ Clear Filter ]
        </Text>
      </Box>
      <Text> </Text>
      <Text dimColor>Tab to switch fields, Esc to close</Text>
    </Box>
  );
};
