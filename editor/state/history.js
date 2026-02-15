/**
 * History Manager - Undo/Redo using state snapshots
 * Serializes config to JSON strings for efficient storage
 */
export class HistoryManager {
  constructor(maxSize = 30) {
    this.undoStack = [];
    this.redoStack = [];
    this.maxSize = maxSize;
  }
  
  /**
   * Push a state snapshot to undo stack
   * Clears redo stack on new action
   */
  pushState(config) {
    const snapshot = JSON.stringify(config);
    this.undoStack.push(snapshot);
    
    // Limit stack size
    if (this.undoStack.length > this.maxSize) {
      this.undoStack.shift();
    }
    
    // Clear redo stack on new action
    this.redoStack = [];
  }
  
  /**
   * Undo: pop from undo stack, push current to redo stack
   * Returns the previous state or null if no undo available
   */
  undo(currentConfig) {
    if (this.undoStack.length === 0) return null;
    
    // Push current state to redo stack
    this.redoStack.push(JSON.stringify(currentConfig));
    
    // Pop and return last state
    const snapshot = this.undoStack.pop();
    return JSON.parse(snapshot);
  }
  
  /**
   * Redo: pop from redo stack, push current to undo stack
   * Returns the next state or null if no redo available
   */
  redo(currentConfig) {
    if (this.redoStack.length === 0) return null;
    
    // Push current state to undo stack
    this.undoStack.push(JSON.stringify(currentConfig));
    
    // Pop and return redo state
    const snapshot = this.redoStack.pop();
    return JSON.parse(snapshot);
  }
  
  /**
   * Check if undo is available
   */
  canUndo() {
    return this.undoStack.length > 0;
  }
  
  /**
   * Check if redo is available
   */
  canRedo() {
    return this.redoStack.length > 0;
  }
  
  /**
   * Get count of undo states
   */
  getUndoCount() {
    return this.undoStack.length;
  }
  
  /**
   * Get count of redo states
   */
  getRedoCount() {
    return this.redoStack.length;
  }
  
  /**
   * Clear all history
   */
  clear() {
    this.undoStack = [];
    this.redoStack = [];
  }
}

// Global history instance
export const history = new HistoryManager();
