import Toast from "react-native-simple-toast";
import AsyncStorage from "@react-native-async-storage/async-storage";
import NetInfo from "@react-native-community/netinfo";
import moment from "moment";

// Alternative using moment (if you're already using it)
const formatJokeDateWithMoment = (timestamp: number): string => {
  return moment(timestamp).format("MMMM D, YYYY [at] h:mm:ss A [UTC]Z");
};

const showToast = (message: string) => {
  Toast.show(message, Toast.LONG, {
    tapToDismissEnabled: true,
  });
};

// Helper function to check internet connection
const hasInternetConnection = async () => {
  const state = await NetInfo.fetch();
  return state.isConnected;
};

// Helper to save data to AsyncStorage
const saveToStorage = async (key: string, data: any) => {
  try {
    await AsyncStorage.setItem(key, JSON.stringify(data));
  } catch (error) {
    console.log("Error saving to storage:", error);
  }
};

// Helper to get data from AsyncStorage
const getFromStorage = async (key: string) => {
  try {
    const data = await AsyncStorage.getItem(key);
    return data ? JSON.parse(data) : null;
  } catch (error) {
    console.log("Error getting from storage:", error);
    return null;
  }
};

export {
  getFromStorage,
  saveToStorage,
  hasInternetConnection,
  showToast,
  formatJokeDateWithMoment,
};
