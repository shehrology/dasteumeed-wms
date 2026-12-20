import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';

export interface UndoTask {
  id: string;
  title: string;
  message: string;
  variant?: 'success' | 'warning' | 'danger' | 'info';
  durationMs?: number;
  onUndo: () => Promise<void> | void;
  onCommit?: () => Promise<void> | void;
}

interface UndoContextValue {
  activeTask: UndoTask | null;
  remainingMs: number;
  isUndoing: boolean;
  showUndo: (task: Omit<UndoTask, 'id'>) => void;
  triggerUndo: () => Promise<void>;
  dismissUndo: () => void;
}

const UndoContext = createContext<UndoContextValue | null>(null);

export const UndoProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [activeTask, setActiveTask] = useState<UndoTask | null>(null);
  const [remainingMs, setRemainingMs] = useState(0);
  const [isUndoing, setIsUndoing] = useState(false);

  const commitTimerRef = useRef<number | null>(null);
  const tickTimerRef = useRef<number | null>(null);
  const taskRef = useRef<UndoTask | null>(null);
  const deadlineRef = useRef<number>(0);

  const clearTimers = useCallback(() => {
    if (commitTimerRef.current !== null) {
      window.clearTimeout(commitTimerRef.current);
      commitTimerRef.current = null;
    }
    if (tickTimerRef.current !== null) {
      window.clearInterval(tickTimerRef.current);
      tickTimerRef.current = null;
    }
  }, []);

  const finalizeCurrent = useCallback(
    async (runCommit: boolean) => {
      clearTimers();
      const prev = taskRef.current;
      taskRef.current = null;
      setActiveTask(null);
      setRemainingMs(0);
      if (runCommit && prev?.onCommit) {
        try {
          await prev.onCommit();
        } catch (err) {
          console.error('Undo commit failed:', err);
        }
      }
    },
    [clearTimers]
  );

  const showUndo = useCallback(
    (task: Omit<UndoTask, 'id'>) => {
      // Finalize any previous pending undo task cleanly so no duplicates or leaks happen
      if (taskRef.current) {
        void finalizeCurrent(true);
      }

      const durationMs = task.durationMs ?? 5000;
      const newTask: UndoTask = {
        ...task,
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        durationMs,
      };

      taskRef.current = newTask;
      deadlineRef.current = Date.now() + durationMs;
      setActiveTask(newTask);
      setRemainingMs(durationMs);

      tickTimerRef.current = window.setInterval(() => {
        const left = Math.max(0, deadlineRef.current - Date.now());
        setRemainingMs(left);
      }, 100);

      commitTimerRef.current = window.setTimeout(() => {
        void finalizeCurrent(true);
      }, durationMs);
    },
    [finalizeCurrent]
  );

  const triggerUndo = useCallback(async () => {
    const current = taskRef.current;
    if (!current || isUndoing) return;
    clearTimers();
    setIsUndoing(true);
    try {
      await current.onUndo();
    } catch (err) {
      console.error('Undo failed:', err);
    } finally {
      taskRef.current = null;
      setIsUndoing(false);
      setActiveTask(null);
      setRemainingMs(0);
    }
  }, [clearTimers, isUndoing]);

  const dismissUndo = useCallback(() => {
    void finalizeCurrent(true);
  }, [finalizeCurrent]);

  useEffect(() => {
    return () => clearTimers();
  }, [clearTimers]);

  return (
    <UndoContext.Provider
      value={{ activeTask, remainingMs, isUndoing, showUndo, triggerUndo, dismissUndo }}
    >
      {children}
    </UndoContext.Provider>
  );
};

export function useUndo() {
  const ctx = useContext(UndoContext);
  if (!ctx) throw new Error('useUndo must be used within UndoProvider');
  return ctx;
}