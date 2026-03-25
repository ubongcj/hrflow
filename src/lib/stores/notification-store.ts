import { create } from "zustand";

export interface NotificationItem {
  id: string;
  type: string;
  title: string;
  message: string;
  link?: string | null;
  read: boolean;
  readAt?: string | null;
  createdAt: string;
}

interface NotificationState {
  items: NotificationItem[];
  unreadCount: number;
  isLoading: boolean;
  error: string | null;

  setItems: (items: NotificationItem[]) => void;
  addItem: (item: NotificationItem) => void;
  markAsRead: (id: string) => void;
  markAllAsRead: () => void;
  removeItem: (id: string) => void;
  setLoading: (isLoading: boolean) => void;
  setError: (error: string | null) => void;
  fetchNotifications: () => Promise<void>;
}

export const useNotificationStore = create<NotificationState>()((set, get) => ({
  items: [],
  unreadCount: 0,
  isLoading: false,
  error: null,

  setItems: (items) =>
    set({
      items,
      unreadCount: items.filter((item) => !item.read).length,
    }),

  addItem: (item) =>
    set((state) => {
      const items = [item, ...state.items];
      return {
        items,
        unreadCount: items.filter((i) => !i.read).length,
      };
    }),

  markAsRead: (id) =>
    set((state) => {
      const items = state.items.map((item) =>
        item.id === id
          ? { ...item, read: true, readAt: new Date().toISOString() }
          : item
      );
      return {
        items,
        unreadCount: items.filter((i) => !i.read).length,
      };
    }),

  markAllAsRead: () =>
    set((state) => ({
      items: state.items.map((item) => ({
        ...item,
        read: true,
        readAt: item.readAt ?? new Date().toISOString(),
      })),
      unreadCount: 0,
    })),

  removeItem: (id) =>
    set((state) => {
      const items = state.items.filter((item) => item.id !== id);
      return {
        items,
        unreadCount: items.filter((i) => !i.read).length,
      };
    }),

  setLoading: (isLoading) => set({ isLoading }),

  setError: (error) => set({ error }),

  fetchNotifications: async () => {
    const { setItems, setLoading, setError } = get();
    setLoading(true);
    setError(null);

    try {
      const response = await fetch("/api/notifications");

      if (!response.ok) {
        throw new Error(`Failed to fetch notifications: ${response.statusText}`);
      }

      const data = await response.json();
      setItems(data.notifications ?? data);
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Failed to fetch notifications";
      setError(message);
    } finally {
      setLoading(false);
    }
  },
}));
