import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';
import type { StateStorage } from 'zustand/middleware';

/** Llavero de iOS para el token de sesión (en web cae a localStorage). */
export const secureStorage: StateStorage = {
  getItem: (key) => (Platform.OS === 'web' ? localStorage.getItem(key) : SecureStore.getItemAsync(key)),
  setItem: (key, value) => (Platform.OS === 'web' ? localStorage.setItem(key, value) : SecureStore.setItemAsync(key, value)),
  removeItem: (key) => (Platform.OS === 'web' ? localStorage.removeItem(key) : SecureStore.deleteItemAsync(key)),
};

export const appStorage: StateStorage = {
  getItem: (key) => AsyncStorage.getItem(key),
  setItem: (key, value) => AsyncStorage.setItem(key, value),
  removeItem: (key) => AsyncStorage.removeItem(key),
};
