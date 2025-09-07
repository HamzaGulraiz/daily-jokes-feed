import Toast from "react-native-simple-toast";
import AsyncStorage from "@react-native-async-storage/async-storage";
import NetInfo from "@react-native-community/netinfo";

const showToast = (message) => {
  Toast.show(message, Toast.LONG, {
    tapToDismissEnabled: true,
  });
};

// Helper function to check internet connection
const hasInternetConnection = async () => {
  const state = await NetInfo.fetch();
  return state.isConnected && state.isInternetReachable;
};

// Helper to save data to AsyncStorage
const saveToStorage = async (key, data) => {
  try {
    await AsyncStorage.setItem(key, JSON.stringify(data));
  } catch (error) {
    console.log("Error saving to storage:", error);
  }
};

// Helper to get data from AsyncStorage
const getFromStorage = async (key) => {
  try {
    const data = await AsyncStorage.getItem(key);
    return data ? JSON.parse(data) : null;
  } catch (error) {
    console.log("Error getting from storage:", error);
    return null;
  }
};

export { getFromStorage, saveToStorage, hasInternetConnection, showToast };
