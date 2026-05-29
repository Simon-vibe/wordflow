import { create } from 'zustand';
import { taskStorage } from '../lib/storage';
import { generateTodayTask } from '../lib/scheduler';
import { today } from '../lib/sm2';
import type { TodayTask, TaskPhase, Rating, TaskWord } from '../types';

interface TaskState {
  task: TodayTask | null;
  isLoading: boolean;

  // Actions
  loadOrGenerateTask: () => Promise<void>;
  advancePhase: (phase: TaskPhase) => Promise<void>;
  completeWord: (word_id: string, rating: Rating) => Promise<void>;
  addWordToQueue: (word: TaskWord) => Promise<void>; // For "no" rating re-queue
  updateQuizScore: (correct: boolean) => Promise<void>;
  resetTask: () => Promise<void>;
}

export const useTaskStore = create<TaskState>((set, get) => ({
  task: null,
  isLoading: false,

  loadOrGenerateTask: async () => {
    set({ isLoading: true });

    // Try restore from snapshot
    const saved = await taskStorage.get();
    if (saved && saved.task_date === today()) {
      set({ task: saved, isLoading: false });
      return;
    }

    // Generate fresh task
    const task = await generateTodayTask();
    if (task) {
      await taskStorage.set(task);
    }
    set({ task, isLoading: false });
  },

  advancePhase: async (phase) => {
    const task = get().task;
    if (!task) return;
    const updated = { ...task, phase };
    await taskStorage.set(updated);
    set({ task: updated });
  },

  completeWord: async (word_id, rating) => {
    const task = get().task;
    if (!task) return;

    // Find the full TaskWord before modifying the queue
    const completedWord = task.word_queue.find((w) => w.word_id === word_id);
    if (!completedWord) return;

    let updatedQueue = task.word_queue.filter((w) => w.word_id !== word_id);
    let updatedCompletedIds = task.completed_word_ids;
    let updatedCompletedWords = task.completed_words ?? [];
    let updatedCurrentIndex = task.current_index;

    if (rating === 'no') {
      // Re-queue the word at the end of the queue for review
      updatedQueue = [...updatedQueue, completedWord];
    } else {
      // Mark it as completed
      updatedCompletedIds = [...updatedCompletedIds, word_id];
      updatedCompletedWords = [...updatedCompletedWords, completedWord];
      updatedCurrentIndex = task.current_index + 1;
    }

    const updated: TodayTask = {
      ...task,
      word_queue: updatedQueue,
      completed_word_ids: updatedCompletedIds,
      completed_words: updatedCompletedWords,
      current_index: updatedCurrentIndex,
      ratings: { ...task.ratings, [word_id]: rating },
    };

    await taskStorage.set(updated);
    set({ task: updated });
  },

  addWordToQueue: async (word) => {
    // Kept for backward compatibility but deprecated. Re-queue is now handled by completeWord.
    const task = get().task;
    if (!task) return;
    const updated = { ...task, word_queue: [...task.word_queue, word] };
    await taskStorage.set(updated);
    set({ task: updated });
  },

  updateQuizScore: async (correct) => {
    const task = get().task;
    if (!task) return;
    const updated: TodayTask = {
      ...task,
      quiz_score: {
        correct: task.quiz_score.correct + (correct ? 1 : 0),
        total: task.quiz_score.total + 1,
      },
    };
    await taskStorage.set(updated);
    set({ task: updated });
  },

  resetTask: async () => {
    await taskStorage.clear();
    const task = await generateTodayTask();
    if (task) await taskStorage.set(task);
    set({ task });
  },
}));
