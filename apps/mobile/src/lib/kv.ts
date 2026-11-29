// Small async key-value store used for the offline basket and the response cache,
// backed by @react-native-async-storage/async-storage so it survives app restarts.
// Everything that uses it goes through this one interface.
import AsyncStorage from '@react-native-async-storage/async-storage'

export const kv = {
  get: (key: string): Promise<string | null> => AsyncStorage.getItem(key),
  set: (key: string, value: string): Promise<void> => AsyncStorage.setItem(key, value),
  del: (key: string): Promise<void> => AsyncStorage.removeItem(key),
}

/** True once kv keeps data between app launches. */
export const kvPersists = true
