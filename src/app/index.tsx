import React, { useEffect, useState } from "react";
import { Stack, useNavigation, useRouter } from "expo-router";
import {
  Text,
  StyleSheet,
  View,
  Platform,
  ImageBackground,
  ActivityIndicator,
  Image,
  TouchableOpacity,
  Linking,
} from "react-native";
import { AntDesign, Entypo, Feather, FontAwesome, Ionicons } from "@expo/vector-icons";
import * as Notifications from "expo-notifications";
import { FIREBASE_DB, } from "../../firebaseConfig";
import {
  collection,
  query,
  where,
  getDocs,
  setDoc,
  doc,
  addDoc,
} from "firebase/firestore";
import { useDispatch } from "react-redux";
import { setUser } from "../store/userSlice";
import DeviceInfo from "react-native-device-info";
import { getApp } from "@react-native-firebase/app";
import {
  getMessaging,
  getToken,
  getAPNSToken,
  requestPermission,
  AuthorizationStatus,
} from "@react-native-firebase/messaging";
import { getCrashlytics, setUserId } from "@react-native-firebase/crashlytics";
import { BACKGROUND_COLOR, DB, STORAGE_KEYS, timeArr } from "../helper/constant";
import { StatusBar } from "expo-status-bar";
import TimePicker from "../components/timerPicker";
import NetInfo from "@react-native-community/netinfo";
import {
  getFromStorage,
  hasInternetConnection,
  saveToStorage,
} from "../helper/helper";
import CLoader from "../components/CLoader";
import person from '../assets/App.png'
import background from "../assets/ee2.png"
import background1 from "../assets/bubble-blue.jpg"
import DatePicker from "react-native-date-picker";

import {
  MaterialIcons,
} from "@expo/vector-icons";
import TimeBottomSheet from "~/components/timeBottomSheet";
export default () => {
  const router = useRouter();
  const dispatch = useDispatch();
  const [loading, setLoading] = useState(true);
  const [isLoadingNew, setIsLoadingNew] = useState(false);
  const [loadingMessage, setLoadingMessage] = useState("Loading...");
  const [isNewUser, setIsNewUser] = useState(false);
  const [tempUser, setTempUser] = useState({
    fcmToken: '',
    timeZone: '',
    deviceId: '',
    likedJokes: [],
    savedJokes: [],
    notificationTime: ''
  });
  const [isEnabled, setIsEnabled] = useState(false);
  const [datePick, setDatePick] = useState(false);
  const [notifyTime, setNotifyTime] = useState("1 pm");
  const db = FIREBASE_DB;


  useEffect(() => {
    const initApp = async () => {
      setLoading(true);
      const isOnline = await hasInternetConnection();

      try {
        if (isOnline) {
          await handleOnlineInitialization();
        } else {
          await handleOfflineInitialization();
        }
      } catch (err) {
        console.log("Init Error:", err);
        setLoading(false);
        setLoadingMessage("Something went wrong. Please restart the app.");

        setTimeout(() => {
          setLoadingMessage("Retrying...");
          initApp();
        }, 3000);
      }
    };

    const handleOnlineInitialization = async () => {
      setLoadingMessage("Setting up user...");

      // Parallelize non-dependent operations
      const [uniqueId, timeZone, fcmToken] = await Promise.all([
        DeviceInfo.getUniqueId(),
        Promise.resolve(Intl.DateTimeFormat().resolvedOptions().timeZone),
        getFCMToken(),
      ]);

      // Setup Crashlytics (non-blocking)
      setupCrashlytics(uniqueId).catch(console.log);

      // Check if user exists
      setLoadingMessage("Checking user data...");
      const usersCollection = collection(db, DB.user);
      const q = query(usersCollection, where("deviceId", "==", uniqueId));

      let querySnapshot;
      try {
        querySnapshot = await getDocs(q);
      } catch (firestoreError) {
        console.log("Firestore query error:", firestoreError);
        throw new Error(
          "Failed to check user data. Please check your internet connection."
        );
      }

      if (querySnapshot.empty) {
        // New User - don't load jokes here, let Home handle it
        const newUser = {
          fcmToken: fcmToken as string,
          timeZone: timeZone,
          deviceId: uniqueId,
          likedJokes: [],
          savedJokes: [],
          notificationTime: "1 pm",
        };

        setTempUser(newUser);
        await saveToStorage(STORAGE_KEYS.USER_DATA, newUser);
        setLoading(false);
        setIsNewUser(true);
      } else {
        // Existing User
        const userDoc = querySnapshot.docs[0];
        const userData = userDoc.data();

        const updatedUser = {
          deviceId: uniqueId,
          fcmToken: fcmToken || userData.fcmToken || null,
          timeZone,
          likedJokes: userData.likedJokes || [],
          savedJokes: userData.savedJokes || [],
          notificationTime: userData.notificationTime || "1 pm",
        };

        // Update Firestore (non-blocking)
        setDoc(doc(usersCollection, userDoc.id), updatedUser, {
          merge: true,
        }).catch(console.log);

        // Save to storage and Redux immediately
        await saveToStorage(STORAGE_KEYS.USER_DATA, updatedUser);
        dispatch(setUser(updatedUser));

        // Navigate immediately - let Home handle jokes loading
        setLoading(false);
        router.replace("/(tabs)");
      }
    };

    const handleOfflineInitialization = async () => {
      setLoadingMessage("Loading offline data...");

      const storedUser = await getFromStorage(STORAGE_KEYS.USER_DATA);

      if (storedUser) {
        dispatch(setUser(storedUser));
        setLoading(false);
        router.replace("/(tabs)");
      } else {
        setLoadingMessage("No user data found. Please connect to internet.");
        setTimeout(() => {
          setLoading(false);
          router.replace("/(tabs)");
        }, 2000);
      }
    };

    initApp().catch((error) => {
      console.log("Unhandled initApp error:", error);
      setLoading(false);
      setLoadingMessage("Failed to initialize. Please restart the app.");
    });
  }, []);







  // Separate FCM token logic
  const getFCMToken = async () => {
    try {
      await getNotificationPermission();

      const authStatus = await requestPermission(getMessaging(getApp()));
      const enabled =
        authStatus === AuthorizationStatus.AUTHORIZED ||
        authStatus === AuthorizationStatus.PROVISIONAL;

      if (enabled) {
        const tokenPromise = getToken(getMessaging(getApp()));
        const timeoutPromise = new Promise(
          (_, reject) =>
            setTimeout(() => reject(new Error("FCM token timeout")), 5000) // Reduced timeout
        );
        return await Promise.race([tokenPromise, timeoutPromise]);
      }
    } catch (fcmError) {
      console.log("FCM Token error:", fcmError);
    }
    return null;
  };

  // Separate Crashlytics setup
  const setupCrashlytics = async (uniqueId: string) => {
    try {
      const crash = getCrashlytics();
      await setUserId(crash, uniqueId);
    } catch (crashError) {
      console.log("Crashlytics setup failed:", crashError);
    }
  };

  // Optimized onSelected function
  const onSelected = async (time: string) => {
    try {
      // setNotifyTime(time);
      setLoadingMessage("Setting up notification time...");

      if (isNewUser && tempUser?.deviceId) {
        const newUser = {
          ...tempUser,
          notificationTime: time,
        };

        const isOnline = await hasInternetConnection();

        // Save locally first (immediate)
        await saveToStorage(STORAGE_KEYS.USER_DATA, newUser);
        dispatch(setUser(newUser));

        // Save to Firestore (non-blocking if possible)
        if (isOnline) {
          const usersCollection = collection(db, DB.user);
          addDoc(usersCollection, newUser).catch(console.log);
        }

        // Navigate immediately - let Home handle jokes
        setLoading(false);
        router.replace("/(tabs)");
      }
    } catch (error) {
      console.log("onSelected ERROR: ", error);
      setLoading(false);
      setLoadingMessage("Error occurred, but continuing...");
      setTimeout(() => {
        router.replace("/(tabs)");
      }, 1500);
    }
  };

  const getNotificationPermission = async (): Promise<Notifications.PermissionStatus> => {
    try {
      if (Platform.OS === "ios") {
        await getAPNSToken(getMessaging(getApp())).catch(console.log);
      }

      let { status } = await Notifications.getPermissionsAsync();

      if (status !== "granted") {
        const request = await Notifications.requestPermissionsAsync();
        // Use the actual status from the request response
        status = request.status;
      }

      if (status === "granted") {
        setIsEnabled(true);
      }

      return status;
    } catch (error) {
      console.error('Error getting notification permission:', error);
      return "denied" as Notifications.PermissionStatus;
    }
  };

  const Root = () => {
    if (loading) {
      return (
        <>
          <StatusBar style="light" />
          <View style={styles.loadingContainer}>
            <Image
              style={styles.image}
              resizeMode="contain"
              source={background}
            />
            <View style={styles.loadingIndicator}>
              <ActivityIndicator color="black" size="small" />
              <Text style={styles.loadingText}>
                Loading...
                {/* {loadingMessage} */}
              </Text>
            </View>
          </View>
        </>
      );
    }

    if (isNewUser) {
      return (
        <>
          <StatusBar style="light" />
          <View style={styles.container}>

            <View style={styles.main}>
              <Image style={styles.personIcon} source={person} />
              <View style={styles.welcomeContainer}>
                <Text style={styles.welcomeTitle}>
                  WHAT TIME WOULD YOU LIKE TO LAUGH?
                </Text>
                <Text style={styles.welcomeContent}>Notification time</Text>

                <TimeBottomSheet
                  notifyTime={notifyTime}
                  suppliedTime={notifyTime}
                  setNotifyTime={(time) => setNotifyTime(time)}
                  datePick={datePick}
                  setDatePick={setDatePick}
                />
                {/* <TimePicker
                  selectedTime={notifyTime}
                  onTimeSelect={(twelveHour) => {

                    const lbl = timeArr.find(
                      (t) => t.value === twelveHour
                    )?.label;
                    if (lbl)
                      setNotifyTime(lbl)

                  }}
                /> */}
              </View>

              <View style={styles.notificationContainer}>
                <Ionicons
                  name="notifications-outline"
                  size={18}
                  color="white"
                />
                <Text style={styles.allowNotification}>
                  Allow notifications
                </Text>
                <TouchableOpacity onPress={getNotificationPermission}>
                  {isEnabled ? (
                    <FontAwesome
                      name="check-square"
                      size={15}
                      color="white"
                    />
                  ) : (
                    <Feather name="square" size={15} color="white" />
                  )}
                </TouchableOpacity>
              </View>
              <TouchableOpacity
                onPress={() => {
                  setIsLoadingNew(true);
                  onSelected(notifyTime);
                }}
                style={{
                  marginTop: 20,
                  borderRadius: 15,
                  paddingHorizontal: 60,
                  paddingVertical: 6,
                  backgroundColor: "#b4421a"
                }}>
                <Text style={{ color: 'white', fontSize: 14, fontWeight: '600' }}>Submit</Text>
              </TouchableOpacity>

            </View>
            {isLoadingNew && <CLoader />}
          </View>
        </>
      );
    }
  };

  return <Root />;
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: BACKGROUND_COLOR,
    paddingTop: 50,
  },
  loadingContainer: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "white",
  },
  image: {
    height: 400,
    width: 400,
  },
  loadingIndicator: {
    position: "absolute",
    bottom: 300,
    alignItems: "center",
  },
  loadingText: {
    marginTop: 10,
    fontSize: 14,
    color: "black",
  },
  userUserimage: {
    flex: 1,
    paddingTop: 50,
    backgroundColor: BACKGROUND_COLOR
  },
  main: {
    flex: 1,
    alignItems: "center",
    marginTop: 150,
  },
  personIcon: {
    width: 90,
    height: 90,
    resizeMode: "contain",
    zIndex: 100,
    marginBottom: -30,
  },
  welcomeContainer: {
    backgroundColor: "#283962",
    width: "85%",
    height: 220,
    borderRadius: 12,
    alignItems: "center",
    paddingTop: 50,
    paddingHorizontal: 20,
    overflow: "visible",
  },
  welcomeTitle: {
    textAlign: "center",
    fontFamily: "CaramelMilk",
    color: "white",
    fontSize: 30,
  },
  welcomeContent: {
    fontWeight: "700",
    color: "white",
    paddingTop: 20,
    fontSize: 20,
    textAlign: "center",
  },
  notificationContainer: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    marginTop: 20,
  },
  allowNotification: {
    color: "#FFFFFF",
    fontWeight: "600",
    fontSize: 15,
  },
});

// import React, { useEffect, useState } from "react";
// import { Stack, useNavigation, useRouter } from "expo-router";
// import {
//   Text,
//   StyleSheet,
//   View,
//   Platform,
//   ImageBackground,
//   ActivityIndicator,
//   ScrollView,
//   Pressable,
//   Switch,
//   Image,
//   TouchableOpacity,
//   Modal,
//   Linking,
// } from "react-native";
// import { AntDesign, Feather, FontAwesome, Ionicons } from "@expo/vector-icons";
// import * as Notifications from "expo-notifications";
// import { FIREBASE_DB } from "../../firebaseConfig";
// import {
//   collection,
//   query,
//   where,
//   getDocs,
//   setDoc,
//   doc,
//   orderBy,
//   limit,
//   Timestamp,
//   addDoc,
// } from "firebase/firestore";
// import { useDispatch } from "react-redux";
// import { setJokes, setUser } from "../store/userSlice";
// import DeviceInfo from "react-native-device-info";
// import { getApp } from "@react-native-firebase/app";
// import {
//   firebase,
//   getMessaging,
//   getToken,
//   getAPNSToken,
//   requestPermission,
//   AuthorizationStatus,
// } from "@react-native-firebase/messaging";
// import { getCrashlytics, setUserId } from "@react-native-firebase/crashlytics";
// import moment from "moment";
// import { DB, STORAGE_KEYS, timeArr } from "../helper/constant";
// import { StatusBar } from "expo-status-bar";
// import TimePicker from "../components/timerPicker";
// import NetInfo from "@react-native-community/netinfo";
// import {
//   getFromStorage,
//   hasInternetConnection,
//   saveToStorage,
// } from "../helper/helper";
// import CLoader from "../components/CLoader";

// const person = require("../assets/App.png");
// const backgroud = require("../assets/ee2.png");
// const backgroud1 = require("../assets/bubble-blue.jpg");

// export default () => {
//   const router = useRouter();
//   const dispatch = useDispatch();
//   const [loading, setLoading] = useState(true); // Default to true
//   const [isLoadingNew, setIsLoadingNew] = useState(false); // Default to true
//   const [loadingMessage, setLoadingMessage] = useState("Loading..."); // Default to true
//   const [isNewUser, setIsNewUser] = useState(false); // Default false
//   const [tempUser, setTempUser] = useState({});
//   const [isEnabled, setIsEnabled] = useState(false);
//   const [notifyTime, setNotifyTime] = useState("1 pm");
//   const [notificationTimeModal, setNotificationTimeModal] = useState(false);
//   const db = FIREBASE_DB;

//   // Modified useEffect with offline-first approach
//   useEffect(() => {
//     const initApp = async () => {
//       setLoading(true);
//       const isOnline = await hasInternetConnection();

//       try {
//         if (isOnline) {
//           // Online flow - existing logic
//           await handleOnlineInitialization();
//         } else {
//           // Offline flow
//           await handleOfflineInitialization();
//         }
//       } catch (err) {
//         console.log("Init Error:", err);
//         setLoading(false);
//         setLoadingMessage("Something went wrong. Please restart the app.");

//         setTimeout(() => {
//           setLoadingMessage("Retrying...");
//           initApp();
//         }, 3000);
//       }
//     };

//     const handleOnlineInitialization = async () => {
//       // Step 1: Get notification permission
//       await getNotificationPermission();

//       // Step 2: Get device info
//       setLoadingMessage("Setting up user...");
//       const uniqueId = await DeviceInfo.getUniqueId();

//       // Step 3: Setup Crashlytics
//       try {
//         const crash = getCrashlytics(getApp());
//         await setUserId(crash, uniqueId);
//       } catch (crashError) {
//         console.log("Crashlytics setup failed:", crashError);
//       }

//       // Step 4: Get FCM Token
//       let fcmToken = null;
//       try {
//         const authStatus = await requestPermission(getMessaging(getApp()));
//         const enabled =
//           authStatus === AuthorizationStatus.AUTHORIZED ||
//           authStatus === AuthorizationStatus.PROVISIONAL;

//         if (enabled) {
//           const tokenPromise = getToken(getMessaging(getApp()));
//           const timeoutPromise = new Promise((_, reject) =>
//             setTimeout(() => reject(new Error("FCM token timeout")), 10000)
//           );
//           fcmToken = await Promise.race([tokenPromise, timeoutPromise]);
//         }
//       } catch (fcmError) {
//         console.log("FCM Token error:", fcmError);
//         fcmToken = null;
//       }

//       // Step 5: Get timezone
//       const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;

//       // Step 6: Check if user exists
//       setLoadingMessage("Checking user data...");
//       const usersCollection = collection(db, DB.user);
//       const q = query(usersCollection, where("deviceId", "==", uniqueId));

//       let querySnapshot;
//       try {
//         querySnapshot = await getDocs(q);
//       } catch (firestoreError) {
//         console.log("Firestore query error:", firestoreError);
//         throw new Error(
//           "Failed to check user data. Please check your internet connection."
//         );
//       }

//       if (querySnapshot.empty) {
//         // New User
//         const newUser = {
//           fcmToken,
//           timeZone: timeZone,
//           deviceId: uniqueId,
//           likedJokes: [],
//           savedJokes: [],
//           notificationTime: "1 pm",
//         };

//         setTempUser(newUser);
//         await saveToStorage(STORAGE_KEYS.USER_DATA, newUser);
//         setLoading(false);
//         setIsNewUser(true);
//       } else {
//         // Existing User
//         const userDoc = querySnapshot.docs[0];
//         const userData = userDoc.data();

//         const updatedUser = {
//           deviceId: uniqueId,
//           fcmToken: fcmToken || userData.fcmToken || null,
//           timeZone: timeZone,
//           likedJokes: userData.likedJokes || [],
//           savedJokes: userData.savedJokes || [],
//           notificationTime: userData.notificationTime || "1 pm",
//         };

//         // Update Firestore
//         setLoadingMessage("Updating user info...");
//         try {
//           await setDoc(doc(usersCollection, userDoc.id), updatedUser, {
//             merge: true,
//           });
//         } catch (updateError) {
//           console.log("User update error:", updateError);
//         }

//         // Save to storage and Redux
//         await saveToStorage(STORAGE_KEYS.USER_DATA, updatedUser);
//         dispatch(setUser(updatedUser));

//         // Load jokes and check for updates
//         await loadJokesData(true);
//       }
//     };

//     const handleOfflineInitialization = async () => {
//       setLoadingMessage("Loading offline data...");

//       // Try to load user data from storage
//       const storedUser = await getFromStorage(STORAGE_KEYS.USER_DATA);
//       const storedJokes = await getFromStorage(STORAGE_KEYS.JOKES_DATA);

//       if (storedUser) {
//         dispatch(setUser(storedUser));

//         if (storedJokes && storedJokes.length > 0) {
//           dispatch(setJokes(storedJokes));
//           setLoading(false);
//           router.replace("/(tabs)");
//         } else {
//           router.replace("/(tabs)");
//           setLoadingMessage(
//             "No offline data available. Please connect to internet."
//           );
//           setTimeout(() => setLoading(false), 2000);
//         }
//       } else {
//         router.replace("/(tabs)");
//         setLoadingMessage("No user data found. Please connect to internet.");
//         setTimeout(() => setLoading(false), 2000);
//       }
//     };

//     initApp().catch((error) => {
//       console.log("Unhandled initApp error:", error);
//       setLoading(false);
//       setLoadingMessage("Failed to initialize. Please restart the app.");
//     });
//   }, []);

//   const loadJokesData = async (isOnline = true) => {
//     try {
//       setLoadingMessage("Loading jokes...");

//       if (isOnline) {
//         // Online: Fetch from Firestore
//         const currentMoment = moment();

//         let jokesQuery = query(
//           collection(db, DB.jokes),
//           where("date", "<=", currentMoment.toDate()),
//           orderBy("date", "desc"),
//           limit(10) // Changed to 10
//         );

//         const querySnapshot = await getDocs(jokesQuery);
//         const docs = querySnapshot.docs;

//         if (docs.length > 0) {
//           const jokes = docs.map((doc) => {
//             const data = doc.data();
//             return {
//               id: doc.id,
//               joke: data.joke,
//               likeCount: data.likeCount || 0,
//               date:
//                 data.date instanceof Timestamp
//                   ? data.date.toMillis()
//                   : data.date,
//               background: data.background,
//             };
//           });

//           // Save to storage and Redux
//           await saveToStorage(STORAGE_KEYS.JOKES_DATA, jokes);
//           dispatch(setJokes(jokes));

//           // Check for new jokes compared to stored data
//           // await checkForNewJokes(jokes);
//         }
//       } else {
//         // Offline: Load from storage
//         const storedJokes = await getFromStorage(STORAGE_KEYS.JOKES_DATA);
//         if (storedJokes) {
//           dispatch(setJokes(storedJokes));
//         }
//       }

//       setLoading(false);
//       setIsNewUser(false);
//       setIsLoadingNew(false);
//       router.replace("/(tabs)");
//     } catch (error) {
//       console.error("Error loading jokes:", error);

//       // Try to load from storage on error
//       const storedJokes = await getFromStorage(STORAGE_KEYS.JOKES_DATA);
//       if (storedJokes) {
//         dispatch(setJokes(storedJokes));
//       }

//       setIsLoadingNew(false);
//       setLoading(false);
//       setIsNewUser(false);
//       router.replace("/(tabs)");
//     }
//   };

//   // New function to check for new jokes
//   const checkForNewJokes = async (freshJokes) => {
//     try {
//       const storedJokes = await getFromStorage(STORAGE_KEYS.JOKES_DATA);

//       if (storedJokes && storedJokes.length > 0) {
//         // Compare dates to find new jokes
//         const latestStoredDate = Math.max(...storedJokes.map((j) => j.date));
//         const newJokes = freshJokes.filter(
//           (joke) => joke.date > latestStoredDate
//         );

//         if (newJokes.length > 0) {
//           console.log(`Found ${newJokes.length} new jokes`);
//           // Merge new jokes with existing ones
//           const updatedJokes = [...newJokes, ...storedJokes].slice(0, 10);
//           await saveToStorage(STORAGE_KEYS.JOKES_DATA, updatedJokes);
//         }
//       }
//     } catch (error) {
//       console.log("Error checking for new jokes:", error);
//     }
//   };

//   // Modified onSelected function
//   const onSelected = async (time) => {
//     try {
//       // setLoading(true);
//       setNotifyTime(time);
//       setLoadingMessage(`Setting up notification time...`);

//       if (isNewUser && tempUser?.deviceId) {
//         const newUser = {
//           deviceId: tempUser.deviceId,
//           fcmToken: tempUser.fcmToken,
//           timeZone: tempUser.timeZone,
//           likedJokes: [],
//           savedJokes: [],
//           notificationTime: time,
//         };

//         const isOnline = await hasInternetConnection();
//         if (isOnline) {
//           const usersCollection = collection(db, DB.user);
//           await addDoc(usersCollection, newUser);
//         }

//         // Always save to storage and Redux
//         await saveToStorage(STORAGE_KEYS.USER_DATA, newUser);
//         dispatch(setUser(newUser));
//         await loadJokesData(isOnline);
//       }
//     } catch (error) {
//       console.log("onSelected ERROR: ", error);
//       setLoading(false);
//       setIsLoadingNew(false);
//       setLoadingMessage("Error occurred, but continuing...");
//       setTimeout(() => {
//         router.replace("/(tabs)");
//       }, 1500);
//     }
//   };

//   // Add function to sync user data when back online
//   const syncUserData = async () => {
//     try {
//       const isOnline = await hasInternetConnection();
//       if (!isOnline) return;

//       const storedUser = await getFromStorage(STORAGE_KEYS.USER_DATA);
//       if (storedUser && storedUser.deviceId) {
//         const usersCollection = collection(db, DB.user);
//         const q = query(
//           usersCollection,
//           where("deviceId", "==", storedUser.deviceId)
//         );
//         const querySnapshot = await getDocs(q);

//         if (!querySnapshot.empty) {
//           const userDoc = querySnapshot.docs[0];
//           await setDoc(doc(usersCollection, userDoc.id), storedUser, {
//             merge: true,
//           });
//           console.log("User data synced with Firestore");
//         }
//       }
//     } catch (error) {
//       console.log("Error syncing user data:", error);
//     }
//   };

//   // Listen for network status changes
//   useEffect(() => {
//     const unsubscribe = NetInfo.addEventListener((state) => {
//       if (state.isConnected) {
//         // Sync data when back online
//         // syncUserData();
//         // loadJokesData(true);
//       }
//     });

//     return () => unsubscribe();
//   }, []);

//   const getNotificationPermission = async () => {
//     if (isEnabled) Linking.openSettings();
//     if (Platform.OS === "ios") {
//       await getAPNSToken(getMessaging(getApp()));
//     }

//     // Check current status
//     let { status } = await Notifications.getPermissionsAsync();
//     console.log("Current status:", status);

//     if (status !== "granted") {
//       // Ask for permissions
//       const request = await Notifications.requestPermissionsAsync();
//       status = request.status || request.granted ? "granted" : "denied"; // normalize
//     }

//     // Update state based on final status
//     if (status === "granted") {
//       setIsEnabled(true);
//     }
//     return status;
//   };

//   const Root = () => {
//     if (loading) {
//       return (
//         <>
//           <StatusBar style="light" />
//           <View
//             style={{
//               flex: 1,
//               alignItems: "center",
//               justifyContent: "center",
//               backgroundColor: "white",
//             }}
//           >
//             <Image
//               style={styles.image}
//               resizeMode="contain"
//               source={backgroud}
//             />
//             <View
//               style={{
//                 flex: 1,
//                 position: "absolute",
//                 alignItems: "center",
//                 bottom: 300,
//               }}
//             >
//               <ActivityIndicator color={"black"} size={"small"} />
//             </View>
//           </View>
//         </>
//       );
//     }
//     if (isNewUser) {
//       return (
//         <>
//           <StatusBar style="light" />
//           <View style={styles.container}>
//             <ImageBackground
//               style={styles.userUserimage}
//               resizeMode="cover"
//               source={backgroud1}
//             >
//               <View style={styles.main}>
//                 <Image style={styles.personIcon} source={person} />
//                 <View style={styles.welcomeContainer}>
//                   <Text style={styles.welcomeTitle}>
//                     WHAT TIME WOULD YOU LIKE TO LAUGH?
//                   </Text>
//                   <Text style={styles.welcomeContent}>Notification time</Text>
//                   <TimePicker
//                     selectedTime={notifyTime}
//                     onTimeSelect={(twelveHour) => {
//                       setIsLoadingNew(true);
//                       const lbl = timeArr.find(
//                         (t) => t.value === twelveHour
//                       )?.label;
//                       onSelected(lbl);
//                     }}
//                     isOpen={notificationTimeModal}
//                   />
//                 </View>

//                 <View
//                   style={{
//                     flexDirection: "row",
//                     alignItems: "center",
//                     gap: 10,
//                     marginTop: 20,
//                   }}
//                 >
//                   <Ionicons
//                     name={"notifications-outline"}
//                     size={18}
//                     color={"white"}
//                   />
//                   <Text style={styles.allowNotification}>
//                     Allow notifications
//                   </Text>

//                   <TouchableOpacity onPress={() => getNotificationPermission()}>
//                     {isEnabled ? (
//                       <FontAwesome
//                         name="check-square"
//                         size={15}
//                         color="white"
//                       />
//                     ) : (
//                       <Feather name="square" size={15} color="white" />
//                     )}
//                   </TouchableOpacity>
//                 </View>
//               </View>
//               {isLoadingNew && <CLoader />}
//             </ImageBackground>
//           </View>
//         </>
//       );
//     }
//   };

//   return <Root />;
// };

// const styles = StyleSheet.create({
//   title: {
//     color: "#FFFFFF",
//     fontWeight: "700",
//     fontSize: 18,
//     bottom: 4,
//   },

//   container: {
//     flex: 1,
//   },
//   image: {
//     height: 400,
//     width: 400,
//   },
//   userUserimage: {
//     flex: 1,
//     paddingTop: 50,
//   },
//   main: {
//     flex: 1,
//     alignItems: "center",
//     marginTop: 150,
//   },

//   personIcon: {
//     width: 90,
//     height: 90,
//     resizeMode: "contain",
//     zIndex: 100,
//     marginBottom: -30,
//   },
//   welcomeContainer: {
//     backgroundColor: "#283962",
//     width: "85%",
//     height: 220,
//     borderRadius: 12,
//     alignItems: "center",
//     paddingTop: 50,
//     paddingHorizontal: 20,
//     overflow: "visible", // Add this line
//   },
//   welcomeTitle: {
//     textAlign: "center",
//     fontFamily: "CaramelMilk",
//     color: "white",
//     fontSize: 30,
//   },
//   welcomeContent: {
//     fontWeight: "700",
//     color: "white",
//     paddingTop: 20,
//     fontSize: 20,
//     textAlign: "center",
//   },

//   notificationTime: {
//     color: "black",
//     fontWeight: "600",
//     fontSize: 14,
//   },
//   allowNotification: {
//     color: "#FFFFFF",
//     fontWeight: "600",
//     fontSize: 15,
//   },
//   icon: {
//     width: 30,
//     height: 30,
//     resizeMode: "contain",
//   },
// });
