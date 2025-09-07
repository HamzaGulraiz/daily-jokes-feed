import {
  StyleSheet,
  View,
  Platform,
  Modal,
  TouchableOpacity,
} from "react-native";
import { Tabs } from "expo-router";
import * as Notifications from "expo-notifications";
import { BACKGROUND_COLOR, DB } from "../../helper/constant";
import { Ionicons } from "@expo/vector-icons";
import AddJokeModal from "../../components/AddJokeModal";
import { useEffect, useState } from "react";
import messaging, {
  onMessage,
  onNotificationOpenedApp,
  setBackgroundMessageHandler,
} from "@react-native-firebase/messaging";
import { getApp } from "@react-native-firebase/app";
import { addDoc, collection } from "firebase/firestore";
import CLoader from "../../components/CLoader";
import JokeSuccessModal from "../../components/JokeSuccessModal";
import { FIREBASE_DB } from "../../../firebaseConfig";
import { SVG } from "../../assets/svg/svg";
import { hasInternetConnection, showToast } from "../../helper/helper";

export default () => {
  const [isAddJokeModalVisible, setIsAddJokeModalVisible] = useState(false);
  const [jokeSuccessModalVisible, setJokeSuccessModalVisible] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const db = FIREBASE_DB;

  useEffect(() => {
    const unsubscribe = onMessage(
      messaging(getApp()),
      async (remoteMessage) => {
        await Notifications.scheduleNotificationAsync({
          content: {
            title: remoteMessage.notification?.title,
            body: remoteMessage.notification?.body,
          },
          trigger: null,
        });
      }
    );
    return unsubscribe;
  }, []);

  onNotificationOpenedApp(messaging(getApp()), () => {
    setTimeout(() => {
      router.replace("/"); // Navigate to root/index
    }, 400);
  });
  // Set the background message handler
  setBackgroundMessageHandler(messaging(getApp()), async (remoteMessage) => {
    // Process the background message here
  });

  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowAlert: true,
      shouldPlaySound: true,
      shouldSetBadge: true,
      priority: 1,
    }),
  });

  if (Platform.OS === "android") {
    Notifications.setNotificationChannelAsync("default", {
      name: "default",
      importance: Notifications.AndroidImportance.HIGH,
      vibrationPattern: [0, 250, 250, 250],
      lockscreenVisibility: Notifications.AndroidNotificationVisibility.PUBLIC,
    });
  }

  const submitJokes = async (jokeDetail) => {
    const isOnline = await hasInternetConnection();
    if (!isOnline) {
      showToast("No internet available");
      return;
    }
    setIsLoading(true);
    try {
      await addDoc(collection(db, DB.userJoke), jokeDetail);
      setIsLoading(false);
      setTimeout(() => {
        setJokeSuccessModalVisible(true);
      }, 500);
    } catch (e) {
      setIsLoading(false);
      console.error("Error adding joke: ", e);
      alert("Something went wrong, please try again.");
    }
  };

  return (
    <View style={{ flex: 1 }}>
      <Tabs
        screenOptions={{
          tabBarActiveTintColor: "white",
          tabBarInactiveTintColor: "#8E8E93",
          tabBarStyle: {
            backgroundColor: BACKGROUND_COLOR,
            height: Platform.OS === "ios" ? 88 : 68,
            paddingTop: 20,
          },
        }}
      >
        <Tabs.Screen
          name="index"
          options={{
            title: "",
            headerShown: false,
            tabBarIcon: ({ color, focused }) =>
              focused ? (
                <SVG.homeFilled width={24} height={24} />
              ) : (
                <SVG.home width={24} height={24} />
              ),
          }}
        />
        <Tabs.Screen
          name="storeScreen"
          options={{
            title: "",
            headerShown: false,
            tabBarIcon: ({ color, focused }) =>
              focused ? (
                <SVG.cartFilled width={24} height={24} />
              ) : (
                <SVG.cart width={24} height={24} />
              ),
          }}
        />

        {/* Center Add Joke Button */}
        <Tabs.Screen
          name="addJoke"
          options={{
            title: "",
            headerShown: false,
            tabBarLabel: () => null, // Hide label for center button
            tabBarButton: () => (
              <View style={styles.centerButtonContainer}>
                <TouchableOpacity
                  style={styles.centerButton}
                  activeOpacity={0.8}
                  onPress={() => setIsAddJokeModalVisible(true)}
                >
                  {isAddJokeModalVisible || jokeSuccessModalVisible ? (
                    <SVG.addFilled width={30} height={30} />
                  ) : (
                    <SVG.add width={30} height={30} />
                  )}
                </TouchableOpacity>
              </View>
            ),
          }}
        />

        <Tabs.Screen
          name="likedJokes"
          options={{
            title: "",
            headerShown: false,
            tabBarIcon: ({ color, focused }) =>
              focused ? (
                <SVG.savedFilled width={24} height={24} />
              ) : (
                <SVG.saved width={24} height={24} />
              ),
          }}
        />

        <Tabs.Screen
          name="settings"
          options={{
            title: "",
            headerShown: false,
            tabBarIcon: ({ color, focused }) =>
              focused ? (
                <SVG.settingsFilled width={24} height={24} />
              ) : (
                <SVG.settings width={24} height={24} />
              ),
          }}
        />
      </Tabs>
      <Modal
        transparent
        visible={isAddJokeModalVisible}
        animationType="slide"
        onRequestClose={() => setIsAddJokeModalVisible(false)}
      >
        <AddJokeModal
          onClose={(values) => {
            setIsAddJokeModalVisible(false);
            if (values) {
              setTimeout(() => {
                submitJokes(values);
              }, 500);
            }
          }}
        />
      </Modal>
      <Modal
        transparent
        visible={jokeSuccessModalVisible}
        animationType="slide"
        onRequestClose={() => setJokeSuccessModalVisible(false)}
      >
        <JokeSuccessModal
          onClose={(values) => {
            setJokeSuccessModalVisible(false);
            if (values === true) {
              setTimeout(() => {
                setIsAddJokeModalVisible(true);
              }, 500);
            }
          }}
        />
      </Modal>

      {isLoading && <CLoader />}
    </View>
  );
};

const styles = StyleSheet.create({
  centerButtonContainer: {
    top: 0,
    paddingHorizontal: 20,
  },
  centerButton: {
    alignItems: "center",
    width: 50,
    height: 50,
  },
});
