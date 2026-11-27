/**
 * Bounded undo/redo history stack for canvas drawing snapshots.
 * Pure and DOM-free so stroke history behavior is deterministic and unit-tested.
 */
export class HistoryStack<T> {
  private entries: T[] = [];
  private index = -1;
  private readonly maxEntries: number;

  constructor(maxEntries: number = 32) {
    this.maxEntries = Math.max(2, Math.floor(maxEntries));
  }

  public reset(initialEntry: T): void {
    this.entries = [initialEntry];
    this.index = 0;
  }

  public push(entry: T): void {
    // Discard any redo branch ahead of the current pointer
    if (this.index < this.entries.length - 1) {
      this.entries = this.entries.slice(0, this.index + 1);
    }
    this.entries.push(entry);
    if (this.entries.length > this.maxEntries) {
      this.entries.shift();
    }
    this.index = this.entries.length - 1;
  }

  public undo(): T | null {
    if (!this.canUndo()) return null;
    this.index -= 1;
    return this.entries[this.index];
  }

  public redo(): T | null {
    if (!this.canRedo()) return null;
    this.index += 1;
    return this.entries[this.index];
  }

  public current(): T | null {
    if (this.index < 0 || this.index >= this.entries.length) return null;
    return this.entries[this.index];
  }

  public canUndo(): boolean {
    return this.index > 0;
  }

  public canRedo(): boolean {
    return this.index >= 0 && this.index < this.entries.length - 1;
  }

  /** Number of steps available to undo from the current state. */
  public undoCount(): number {
    return Math.max(0, this.index);
  }

  /** Number of steps available to redo from the current state. */
  public redoCount(): number {
    return Math.max(0, this.entries.length - 1 - this.index);
  }
}
