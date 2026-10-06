import { create, type StoreApi, type UseBoundStore } from "zustand";

export interface AsyncKeyValueStorage {
  getItem(key: string): Promise<string | null>;
  setItem(key: string, value: string): Promise<void>;
  removeItem(key: string): Promise<void>;
}

export interface AuthStoreState<TUser> {
  user: TUser | null;
  setUser: (user: TUser | null) => void;
  clear: () => void;
}

export function createAuthStore<TUser>(): UseBoundStore<
  StoreApi<AuthStoreState<TUser>>
> {
  return create<AuthStoreState<TUser>>((set) => ({
    user: null,
    setUser: (user) => set({ user }),
    clear: () => set({ user: null }),
  }));
}
