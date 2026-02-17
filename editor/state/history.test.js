import { describe, it, expect, beforeEach } from 'vitest';
import { HistoryManager } from './history.js';

describe('HistoryManager', () => {
  let history;
  let mockConfig1;
  let mockConfig2;
  let mockConfig3;

  beforeEach(() => {
    history = new HistoryManager();
    mockConfig1 = { rooms: [{ id: 'living', name: 'Living' }], entities: [] };
    mockConfig2 = { rooms: [{ id: 'living', name: 'Living' }, { id: 'kitchen', name: 'Kitchen' }], entities: [] };
    mockConfig3 = { rooms: [{ id: 'bedroom', name: 'Bedroom' }], entities: [{ entity_id: 'light.bedroom' }] };
  });

  describe('Constructor', () => {
    it('should initialize with empty stacks', () => {
      expect(history.undoStack).toEqual([]);
      expect(history.redoStack).toEqual([]);
      expect(history.maxSize).toBe(30);
    });

    it('should accept custom maxSize', () => {
      const customHistory = new HistoryManager(50);
      expect(customHistory.maxSize).toBe(50);
    });

    it('should handle maxSize of 1', () => {
      const tinyHistory = new HistoryManager(1);
      expect(tinyHistory.maxSize).toBe(1);
    });
  });

  describe('pushState', () => {
    it('should push state to undo stack', () => {
      history.pushState(mockConfig1);
      expect(history.undoStack).toHaveLength(1);
      expect(JSON.parse(history.undoStack[0])).toEqual(mockConfig1);
    });

    it('should serialize config to JSON string', () => {
      history.pushState(mockConfig1);
      expect(typeof history.undoStack[0]).toBe('string');
    });

    it('should clear redo stack on new push', () => {
      history.pushState(mockConfig1);
      history.undo(mockConfig2);
      expect(history.redoStack).toHaveLength(1);
      
      history.pushState(mockConfig3);
      expect(history.redoStack).toEqual([]);
    });

    it('should limit stack size to maxSize', () => {
      const smallHistory = new HistoryManager(3);
      smallHistory.pushState({ id: 1 });
      smallHistory.pushState({ id: 2 });
      smallHistory.pushState({ id: 3 });
      smallHistory.pushState({ id: 4 });
      
      expect(smallHistory.undoStack).toHaveLength(3);
      expect(JSON.parse(smallHistory.undoStack[0])).toEqual({ id: 2 });
      expect(JSON.parse(smallHistory.undoStack[2])).toEqual({ id: 4 });
    });

    it('should handle complex nested config', () => {
      const complexConfig = {
        rooms: [{ id: 'living', points: [[0,0], [100,0], [100,100], [0,100]] }],
        entities: [{ entity_id: 'light.1', room: 'living', type: 'light', x: 50, z: 50 }],
        doors: [{ x: 100, z: 50, w: 90, h: 210, rot: 90, swing: 'in' }]
      };
      
      history.pushState(complexConfig);
      const restored = JSON.parse(history.undoStack[0]);
      expect(restored).toEqual(complexConfig);
    });

    it('should handle empty config', () => {
      history.pushState({});
      expect(JSON.parse(history.undoStack[0])).toEqual({});
    });
  });

  describe('undo', () => {
    it('should return null when undo stack is empty', () => {
      const result = history.undo(mockConfig1);
      expect(result).toBeNull();
    });

    it('should return previous state', () => {
      history.pushState(mockConfig1);
      const result = history.undo(mockConfig2);
      expect(result).toEqual(mockConfig1);
    });

    it('should push current config to redo stack', () => {
      history.pushState(mockConfig1);
      history.undo(mockConfig2);
      
      expect(history.redoStack).toHaveLength(1);
      expect(JSON.parse(history.redoStack[0])).toEqual(mockConfig2);
    });

    it('should pop from undo stack', () => {
      history.pushState(mockConfig1);
      history.pushState(mockConfig2);
      expect(history.undoStack).toHaveLength(2);
      
      history.undo(mockConfig3);
      expect(history.undoStack).toHaveLength(1);
    });

    it('should handle multiple undos', () => {
      history.pushState(mockConfig1);
      history.pushState(mockConfig2);
      history.pushState(mockConfig3);
      
      const result1 = history.undo({ current: 1 });
      expect(result1).toEqual(mockConfig3);
      
      const result2 = history.undo({ current: 2 });
      expect(result2).toEqual(mockConfig2);
      
      const result3 = history.undo({ current: 3 });
      expect(result3).toEqual(mockConfig1);
      
      const result4 = history.undo({ current: 4 });
      expect(result4).toBeNull();
    });

    it('should preserve object structure through serialization', () => {
      const configWithNulls = { rooms: null, entities: [], title: undefined };
      history.pushState(configWithNulls);
      const result = history.undo({});
      
      // JSON.stringify removes undefined, null is preserved
      expect(result).toEqual({ rooms: null, entities: [] });
    });
  });

  describe('redo', () => {
    it('should return null when redo stack is empty', () => {
      const result = history.redo(mockConfig1);
      expect(result).toBeNull();
    });

    it('should return next state after undo', () => {
      history.pushState(mockConfig1);
      history.undo(mockConfig2);
      
      const result = history.redo(mockConfig1);
      expect(result).toEqual(mockConfig2);
    });

    it('should push current config to undo stack', () => {
      history.pushState(mockConfig1);
      history.undo(mockConfig2);
      history.redo(mockConfig1);
      
      expect(history.undoStack).toHaveLength(1);
      expect(JSON.parse(history.undoStack[0])).toEqual(mockConfig1);
    });

    it('should pop from redo stack', () => {
      history.pushState(mockConfig1);
      history.undo(mockConfig2);
      expect(history.redoStack).toHaveLength(1);
      
      history.redo(mockConfig1);
      expect(history.redoStack).toEqual([]);
    });

    it('should handle multiple redos', () => {
      history.pushState(mockConfig1);
      history.pushState(mockConfig2);
      
      history.undo({ step: 1 });
      history.undo({ step: 2 });
      
      expect(history.redoStack).toHaveLength(2);
      
      const result1 = history.redo({ current: 1 });
      expect(JSON.parse(history.redoStack[0])).toEqual({ step: 1 });
      
      const result2 = history.redo({ current: 2 });
      expect(history.redoStack).toEqual([]);
    });
  });

  describe('canUndo', () => {
    it('should return false when undo stack is empty', () => {
      expect(history.canUndo()).toBe(false);
    });

    it('should return true when undo stack has items', () => {
      history.pushState(mockConfig1);
      expect(history.canUndo()).toBe(true);
    });

    it('should update after undo', () => {
      history.pushState(mockConfig1);
      expect(history.canUndo()).toBe(true);
      
      history.undo(mockConfig2);
      expect(history.canUndo()).toBe(false);
    });
  });

  describe('canRedo', () => {
    it('should return false when redo stack is empty', () => {
      expect(history.canRedo()).toBe(false);
    });

    it('should return true after undo', () => {
      history.pushState(mockConfig1);
      history.undo(mockConfig2);
      expect(history.canRedo()).toBe(true);
    });

    it('should return false after new push clears redo', () => {
      history.pushState(mockConfig1);
      history.undo(mockConfig2);
      expect(history.canRedo()).toBe(true);
      
      history.pushState(mockConfig3);
      expect(history.canRedo()).toBe(false);
    });
  });

  describe('getUndoCount', () => {
    it('should return 0 for empty stack', () => {
      expect(history.getUndoCount()).toBe(0);
    });

    it('should return count of undo states', () => {
      history.pushState(mockConfig1);
      history.pushState(mockConfig2);
      expect(history.getUndoCount()).toBe(2);
    });

    it('should update after undo', () => {
      history.pushState(mockConfig1);
      history.pushState(mockConfig2);
      history.undo(mockConfig3);
      expect(history.getUndoCount()).toBe(1);
    });
  });

  describe('getRedoCount', () => {
    it('should return 0 for empty stack', () => {
      expect(history.getRedoCount()).toBe(0);
    });

    it('should return count of redo states', () => {
      history.pushState(mockConfig1);
      history.pushState(mockConfig2);
      history.undo({});
      history.undo({});
      expect(history.getRedoCount()).toBe(2);
    });

    it('should update after redo', () => {
      history.pushState(mockConfig1);
      history.undo(mockConfig2);
      expect(history.getRedoCount()).toBe(1);
      
      history.redo(mockConfig1);
      expect(history.getRedoCount()).toBe(0);
    });
  });

  describe('clear', () => {
    it('should clear both stacks', () => {
      history.pushState(mockConfig1);
      history.pushState(mockConfig2);
      history.undo(mockConfig3);
      
      expect(history.undoStack.length).toBeGreaterThan(0);
      expect(history.redoStack.length).toBeGreaterThan(0);
      
      history.clear();
      
      expect(history.undoStack).toEqual([]);
      expect(history.redoStack).toEqual([]);
    });

    it('should make canUndo and canRedo return false', () => {
      history.pushState(mockConfig1);
      history.undo(mockConfig2);
      
      history.clear();
      
      expect(history.canUndo()).toBe(false);
      expect(history.canRedo()).toBe(false);
    });

    it('should reset counts to 0', () => {
      history.pushState(mockConfig1);
      history.undo(mockConfig2);
      
      history.clear();
      
      expect(history.getUndoCount()).toBe(0);
      expect(history.getRedoCount()).toBe(0);
    });
  });

  describe('Integration scenarios', () => {
    it('should handle typical edit session', () => {
      // Initial state
      history.pushState(mockConfig1);
      expect(history.getUndoCount()).toBe(1);
      
      // Edit 1
      history.pushState(mockConfig2);
      expect(history.getUndoCount()).toBe(2);
      
      // Undo
      const state1 = history.undo({ current: 'config3' });
      expect(state1).toEqual(mockConfig2);
      expect(history.getUndoCount()).toBe(1);
      expect(history.canRedo()).toBe(true);
      
      // Redo
      const state2 = history.redo(mockConfig2);
      expect(state2).toEqual({ current: 'config3' });
      expect(history.getUndoCount()).toBe(2);
      
      // New edit clears redo
      history.pushState(mockConfig3);
      expect(history.canRedo()).toBe(false);
    });

    it('should handle maxSize overflow correctly', () => {
      const smallHistory = new HistoryManager(2);
      
      smallHistory.pushState({ id: 1 });
      smallHistory.pushState({ id: 2 });
      smallHistory.pushState({ id: 3 });
      
      expect(smallHistory.getUndoCount()).toBe(2);
      
      const state = smallHistory.undo({ current: 'final' });
      expect(state).toEqual({ id: 3 });
      
      const state2 = smallHistory.undo({ current: 'final2' });
      expect(state2).toEqual({ id: 2 });
      
      const state3 = smallHistory.undo({ current: 'final3' });
      expect(state3).toBeNull(); // id: 1 was shifted out
    });

    it('should preserve complex state through undo/redo cycle', () => {
      const complexState = {
        title: 'Test Floor',
        north_offset: 90,
        rooms: [
          { id: 'r1', name: 'Room 1', color: '#fff', points: [[0,0], [100,0], [100,100], [0,100]] }
        ],
        doors: [{ x: 50, z: 0, w: 90, h: 210, rot: 0, swing: 'in', entities: ['binary_sensor.door'] }],
        windows: [{ x: 25, z: 100, w: 50, h: 120, y: 90, rot: 0 }],
        entities: [
          { entity_id: 'light.r1', room: 'r1', type: 'light', x: 50, z: 50, height_offset: 0.8 }
        ]
      };
      
      history.pushState(complexState);
      const simpleState = { rooms: [] };
      
      const restored = history.undo(simpleState);
      expect(restored).toEqual(complexState);
      
      const redone = history.redo(complexState);
      expect(redone).toEqual(simpleState);
    });

    it('should handle rapid successive pushes', () => {
      for (let i = 0; i < 50; i++) {
        history.pushState({ step: i });
      }
      
      expect(history.getUndoCount()).toBe(30); // maxSize enforced
      
      const lastState = history.undo({ current: 'final' });
      expect(lastState).toEqual({ step: 49 });
    });
  });

  describe('Edge cases', () => {
    it('should handle undo with empty current config', () => {
      history.pushState(mockConfig1);
      const result = history.undo({});
      expect(result).toEqual(mockConfig1);
      expect(JSON.parse(history.redoStack[0])).toEqual({});
    });

    it('should handle pushState with arrays and nested objects', () => {
      const complexConfig = {
        arr: [1, 2, 3],
        nested: { deep: { value: 42 } },
        nullValue: null,
        emptyArr: []
      };
      
      history.pushState(complexConfig);
      const result = history.undo({});
      expect(result).toEqual(complexConfig);
    });

    it('should not mutate original config objects', () => {
      const original = { rooms: [{ id: 'r1' }] };
      history.pushState(original);
      
      original.rooms.push({ id: 'r2' });
      
      const restored = history.undo({});
      expect(restored.rooms).toHaveLength(1);
      expect(original.rooms).toHaveLength(2);
    });

    it('should handle Date objects (serialized to ISO string)', () => {
      const configWithDate = { timestamp: new Date('2026-02-16T00:00:00Z') };
      history.pushState(configWithDate);
      
      const result = history.undo({});
      expect(result.timestamp).toBe('2026-02-16T00:00:00.000Z');
    });

    it('should handle special number values', () => {
      const configWithSpecial = {
        inf: Infinity,
        negInf: -Infinity,
        nan: NaN
      };
      
      history.pushState(configWithSpecial);
      const result = history.undo({});
      
      // JSON.stringify converts special numbers to null
      expect(result).toEqual({ inf: null, negInf: null, nan: null });
    });
  });
});
