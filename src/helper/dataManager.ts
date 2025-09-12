// dataManager.js
import AsyncStorage from "@react-native-async-storage/async-storage";
import NetInfo from "@react-native-community/netinfo";
import {
  collection,
  getDocs,
  query,
  where,
  orderBy,
  limit,
  Timestamp,
  startAfter,
} from "firebase/firestore";
import moment from "moment";
import { FIREBASE_DB } from "../../firebaseConfig";
import { DB, STORAGE_KEYS } from "./constant";

class DataManager {
  static instance: DataManager | null = null;
  cache: Map<string, { data: any; timestamp: number; ttl: number }> = new Map();
  loadingPromises: Map<string, Promise<any>> = new Map();

  constructor() {
    if (DataManager.instance) {
      return DataManager.instance;
    }

    this.cache = new Map();
    this.loadingPromises = new Map();
    DataManager.instance = this;
  }

  static getInstance(): DataManager {
    if (!DataManager.instance) {
      DataManager.instance = new DataManager();
    }
    return DataManager.instance;
  }

  // Prevent duplicate API calls
  async executeOnce<T = any>(
    key: string,
    asyncFunction: () => Promise<T>
  ): Promise<T> {
    if (this.loadingPromises.has(key)) {
      return this.loadingPromises.get(key) as Promise<T>;
    }

    const promise = asyncFunction();
    this.loadingPromises.set(key, promise);

    try {
      const result = await promise;
      this.loadingPromises.delete(key);
      return result;
    } catch (error) {
      this.loadingPromises.delete(key);
      throw error;
    }
  }

  // Cache management
  setCache(key: string, data: any, ttl: number = 300000): void {
    // 5 min default TTL
    this.cache.set(key, {
      data,
      timestamp: Date.now(),
      ttl,
    });
  }

  getCache<T = any>(key: string): T | null {
    const cached = this.cache.get(key);
    if (!cached) return null;

    if (Date.now() - cached.timestamp > cached.ttl) {
      this.cache.delete(key);
      return null;
    }

    return cached.data as T;
  }

  clearCache(): void {
    this.cache?.clear();
    this.loadingPromises.clear();
  }

  // Network status
  async isOnline(): Promise<boolean> {
    const netInfo = await NetInfo.fetch();
    return Boolean(netInfo.isConnected);
  }

  // Storage helpers
  async getStorageData<T = any>(key: string): Promise<T | null> {
    try {
      const data = await AsyncStorage.getItem(key);
      return data ? (JSON.parse(data) as T) : null;
    } catch (error) {
      console.log(`Error getting storage data for ${key}:`, error);
      return null;
    }
  }

  async setStorageData(key: string, data: any): Promise<void> {
    try {
      await AsyncStorage.setItem(key, JSON.stringify(data));
    } catch (error) {
      console.log(`Error setting storage data for ${key}:`, error);
    }
  }

  // Jokes data management
  async loadJokes(
    options: {
      useCache?: boolean;
      limit?: number;
      startAfterDoc?: any;
      isRefresh?: boolean;
    } = {}
  ) {
    const {
      useCache = true,
      limit: pageSize = 10,
      startAfterDoc = null,
      isRefresh = false,
    } = options;

    const cacheKey = `jokes_${pageSize}_${startAfterDoc?.id || "initial"}`;

    // Check cache first
    if (useCache && !isRefresh) {
      const cached = this.getCache(cacheKey);
      if (cached) return cached;
    }

    return this.executeOnce(cacheKey, async () => {
      // Try offline first
      const isOnline = await this.isOnline();
      if (!isOnline) {
        const offlineJokes = await this.getStorageData(STORAGE_KEYS.JOKES_DATA);
        return offlineJokes || [];
      }

      // Online fetch
      try {
        const currentDate = moment().toDate();
        let jokesQuery = query(
          collection(FIREBASE_DB, DB.jokes),
          where("date", "<=", currentDate),
          orderBy("date", "desc"),
          limit(pageSize)
        );

        if (startAfterDoc) {
          jokesQuery = query(
            collection(FIREBASE_DB, DB.jokes),
            where("date", "<=", currentDate),
            orderBy("date", "desc"),
            startAfter(startAfterDoc),
            limit(pageSize)
          );
        }

        const querySnapshot = await getDocs(jokesQuery);
        const docs = querySnapshot.docs;

        const jokes = docs.map((doc) => ({
          id: doc.id,
          ...doc.data(),
          date:
            doc.data().date instanceof Timestamp
              ? doc.data().date.toMillis()
              : doc.data().date,
          type: "joke",
        }));

        // Cache results
        this.setCache(cacheKey, { jokes, lastDoc: docs[docs.length - 1] });

        // Save to storage if it's initial load or refresh
        if (!startAfterDoc || isRefresh) {
          await this.setStorageData(STORAGE_KEYS.JOKES_DATA, jokes);
        }

        return {
          jokes,
          lastDoc: docs[docs.length - 1],
          hasMore: docs.length === pageSize,
        };
      } catch (error) {
        console.log("Online jokes fetch failed, trying offline:", error);
        // Fallback to offline
        const offlineJokes = await this.getStorageData(STORAGE_KEYS.JOKES_DATA);
        return { jokes: offlineJokes || [], lastDoc: null, hasMore: false };
      }
    });
  }

  // Store data management
  async loadStoreData() {
    const cacheKey = "store_data";

    // Check cache
    const cached = this.getCache(cacheKey);
    if (cached) return cached;

    return this.executeOnce(cacheKey, async () => {
      // Try offline first
      const offlineStore = await this.getStorageData(STORAGE_KEYS.STORE_DATA);

      const isOnline = await this.isOnline();
      if (!isOnline) {
        return offlineStore || [];
      }

      try {
        const snap = await getDocs(collection(FIREBASE_DB, DB.store));
        const items = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as any) }))
          .sort((a: any, b: any) => Number(a.sort) - Number(b.sort));

        // Cache and save
        this.setCache(cacheKey, items, 600000); // 10 min TTL for store data
        await this.setStorageData(STORAGE_KEYS.STORE_DATA, items);

        return items;
      } catch (error) {
        console.log("Store data fetch failed, using offline:", error);
        return offlineStore || [];
      }
    });
  }

  // User data management
  async loadUserData(deviceId: string) {
    const cacheKey = `user_${deviceId}`;

    // Check cache
    const cached = this.getCache(cacheKey);
    if (cached) return cached;

    // Always try offline first
    const offlineUser = await this.getStorageData(STORAGE_KEYS.USER_DATA);
    if (offlineUser) {
      this.setCache(cacheKey, offlineUser);
      return offlineUser;
    }

    const isOnline = await this.isOnline();
    if (!isOnline) return null;

    try {
      const usersCollection = collection(FIREBASE_DB, DB.user);
      const q = query(usersCollection, where("deviceId", "==", deviceId));
      const querySnapshot = await getDocs(q);

      if (!querySnapshot.empty) {
        const userData = querySnapshot.docs[0].data();
        this.setCache(cacheKey, userData);
        await this.setStorageData(STORAGE_KEYS.USER_DATA, userData);
        return userData;
      }
    } catch (error) {
      console.log("User data fetch failed:", error);
    }

    return null;
  }

  // Batch operations for better performance
  async batchUpdateUser(updates: any) {
    const current = await this.getStorageData(STORAGE_KEYS.USER_DATA);
    if (!current) return null;

    const updated = { ...current, ...updates };
    await this.setStorageData(STORAGE_KEYS.USER_DATA, updated);

    // Update cache
    const cacheKey = `user_${current.deviceId}`;
    this.setCache(cacheKey, updated);

    return updated;
  }

  // Queue mutations for offline support
  async queueMutation(mutation: any) {
    try {
      const queue =
        (await this.getStorageData(STORAGE_KEYS.MUTATION_QUEUE)) || [];
      queue.push({ ...mutation, ts: Date.now() });
      await this.setStorageData(STORAGE_KEYS.MUTATION_QUEUE, queue);

      // Try to flush immediately if online
      if (await this.isOnline()) {
        this.flushMutations().catch(console.log);
      }
    } catch (error) {
      console.log("Queue mutation error:", error);
    }
  }

  async flushMutations() {
    // Implementation would be similar to the existing flushOfflineMutations
    // but handled centrally here
  }
}

// Export singleton instance
export default DataManager.getInstance();
