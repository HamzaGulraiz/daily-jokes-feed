import React, { useState, useRef, useEffect } from "react";
import { View, Text, StyleSheet, TouchableOpacity } from "react-native";
import * as Linking from "expo-linking";
import * as Notifications from "expo-notifications";
import { Link, useNavigation } from "expo-router";
import Header from "../../components/header";
import Background from "../../components/background";
import LogoHeader from "../../components/logoHeader";
import * as StoreReview from "expo-store-review";
import { useDispatch, useSelector } from "react-redux";
import { FIREBASE_DB } from "../../../firebaseConfig";
import {
  collection,
  getDocs,
  query,
  updateDoc,
  where,
} from "firebase/firestore";
import { setUser } from "../../store/userSlice";
import CLoader from "../../components/CLoader";
import { DB, timeArr } from "../../helper/constant";
import { Ionicons, MaterialCommunityIcons, Octicons } from "@expo/vector-icons";
import TimePicker from "../../components/timerPicker";
import Switch from "react-native-switch-toggle";
import { hasInternetConnection, showToast } from "../../helper/helper";
import { RootState } from "~/store/store";
import TimeBottomSheet from "~/components/timeBottomSheet";

function settings() {
  const {
    container,
    notificationContainer,
    notificationTimeContainer,
    notificationTime,
    listItemrow,
    icon,
    listItemrowInnerContainer,
    listItemTitle,
    divider,
    title,
  } = styles;
  const dispatch = useDispatch();
  const { user } = useSelector((state: RootState) => state.user);
  const [notificationTimeModal, setNotificationTimeModal] = useState(false);
  const [isEnabled, setIsEnabled] = useState(false);
  const [notifyTime, setNotifyTime] = useState(user.notificationTime);
  const [tempTime, setTempTime] = useState<string | null>(null);
  const [datePick, setDatePick] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const db = FIREBASE_DB;

  useEffect(() => {
    async function fetchData() {
      await getNotificationTime();
    }
    fetchData();
  }, []);

  const updateNotificationTimer = async (time: string) => {
    const isOnline = await hasInternetConnection();
    if (!isOnline) {
      showToast("No internet available");
      return;
    }
    setIsLoading(true);
    try {
      // 👉 Update existing user (merge logic already handled in useEffect)
      const usersCollection = collection(db, DB.user);
      const q = query(usersCollection, where("deviceId", "==", user.deviceId));
      const querySnapshot = await getDocs(q);
      if (!querySnapshot.empty) {
        const userDoc = querySnapshot.docs[0];
        await updateDoc(userDoc.ref, { notificationTime: time });
        console.log("✅ Notification time updated in Firebase");
        setNotifyTime(time);
        // Update Redux
        dispatch(setUser({ ...user, notificationTime: time }));
      }
      setTempTime(null);
      setIsLoading(false);
    } catch (error) {
      console.log("ERROR: ", error);
      setTempTime(null);
      setIsLoading(false);
    }
  };

  const getNotificationTime = async () => {
    const { status } = await Notifications.getPermissionsAsync();
    if (status !== "granted") {
      setIsEnabled(false);
    } else {
      setIsEnabled(true);
    }
  };

  const onPressMail = async () => {
    try {
      Linking.openURL("mailto:info@thatissodad.com");
    } catch (error) {
      console.log("this here ", error);
    }
  };

  const getReview = async () => {
    const isOnline = await hasInternetConnection();
    if (!isOnline) {
      showToast("No internet connection");
      return;
    }

    const available = await StoreReview.isAvailableAsync();
    if (available) {
      await StoreReview.requestReview(); // may or may not show UI
    } else {
      showToast("Support request sent");
    }

    // Neutral, doesn’t claim the sheet appeared
  };

  return (
    <Background>
      <View style={container}>
        <LogoHeader />
        <Header title="Settings" />

        <Text style={title}>{"Account"}</Text>
        <View style={notificationContainer}>
          <Link href={`/likedJokes`} asChild>
            <TouchableOpacity style={listItemrow}>
              <View style={listItemrowInnerContainer}>
                <Ionicons name={"bookmark-outline"} size={15} color={"white"} />
                <Text style={listItemTitle}>Saved Jokes</Text>
              </View>
            </TouchableOpacity>
          </Link>

          <TouchableOpacity onPress={getReview} style={listItemrow}>
            <View style={listItemrowInnerContainer}>
              <Ionicons name={"star-outline"} size={15} color={"white"} />
              <Text style={listItemTitle}>Leave a Review</Text>
            </View>
          </TouchableOpacity>
        </View>
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "space-between",
            marginHorizontal: 20,
            marginTop: 22,
          }}
        >
          <Text style={{ ...title, marginTop: 0, paddingHorizontal: 0 }}>
            {"Notifications"}
          </Text>

          {tempTime ? (
            <TouchableOpacity
              style={{
                paddingHorizontal: 16,
                paddingVertical: 4,
                backgroundColor: "white",
                borderRadius: 15,
              }}
              onPress={() => {
                if (tempTime) updateNotificationTimer(tempTime);
              }}
            >
              <Text
                allowFontScaling={false}
                style={{
                  color: "#161c34",
                  fontWeight: "600",
                  fontSize: 14,
                  textAlign: "center",
                }}
              >
                Save
              </Text>
            </TouchableOpacity>
          ) : (
            <View
              style={{
                height: 30,
                width: 90,
              }}
            />
          )}
        </View>
        <View style={notificationContainer}>
          <View style={{ flex: 1 }}>
            <TouchableOpacity
              disabled
              onPress={() => {
                setNotificationTimeModal(true);
              }}
              style={listItemrow}
            >
              <View style={listItemrowInnerContainer}>
                <MaterialCommunityIcons
                  name="clock-outline"
                  size={15}
                  color="white"
                />
                <Text style={listItemTitle}>Set Notification Time</Text>
              </View>
              {/* <TimeBottomSheet
                notifyTime={notifyTime}
                suppliedTime={notifyTime}
                setNotifyTime={(time) => updateNotificationTimer(time)}
                datePick={datePick}
                setDatePick={setDatePick}
                isSettings
              /> */}
              <TimePicker
                style={{ width: 90, height: 25 }}
                selectedTime={notifyTime}
                onTimeSelect={(twelveHour) => {
                  const lbl = timeArr.find(
                    (t) => t.value === twelveHour
                  )?.label;
                  if (lbl)
                    updateNotificationTimer(lbl)
                  // setTempTime(lbl);
                }}
                isSettings={true}
              />
            </TouchableOpacity>
            <View
              style={[
                listItemrowInnerContainer,
                { justifyContent: "space-between" },
              ]}
            >
              <View
                style={{ gap: 2, flexDirection: "row", alignItems: "center" }}
              >
                <Ionicons
                  name={"notifications-outline"}
                  size={15}
                  color={"white"}
                />
                <Text style={listItemTitle}>Allow notifications</Text>
              </View>
              <View style={{ left: -20 }}>
                <Switch
                  switchOn={isEnabled}
                  containerStyle={{
                    width: 90,
                    height: 25,
                    borderRadius: 15,
                  }}
                  circleStyle={{
                    width: 25,
                    height: 25,
                    borderRadius: 13,
                  }}
                  onPress={async () => {
                    if (isEnabled) {
                      await Linking.openSettings();
                    } else {
                      const { status } =
                        await Notifications.requestPermissionsAsync();
                      if (status === "granted") {
                        setIsEnabled(true);
                      } else {
                        await Linking.openSettings();
                        setIsEnabled(false);
                      }
                    }
                  }}
                  backgroundColorOn={"green"}
                  backgroundColorOff={"gray"}
                />
              </View>
            </View>
          </View>
        </View>
        <Text style={title}>{"Legal"}</Text>
        <View style={[notificationContainer, { minHeight: 200 }]}>
          <View style={{ flex: 1 }}>
            <TouchableOpacity onPress={onPressMail} style={listItemrow}>
              <View style={listItemrowInnerContainer}>
                <Octicons name="stop" size={15} color="white" />
                <Text style={listItemTitle}>Report a Problem</Text>
              </View>
            </TouchableOpacity>
            <Link href={`/settings/TermsAndCondition`} asChild>
              <TouchableOpacity style={listItemrow}>
                <View style={listItemrowInnerContainer}>
                  <Ionicons
                    name="document-text-outline"
                    size={15}
                    color="white"
                  />
                  <Text style={listItemTitle}>Terms and conditions</Text>
                </View>
              </TouchableOpacity>
            </Link>
            <Link href={`/settings/PrivacyPolicy`} asChild>
              <TouchableOpacity style={listItemrow}>
                <View style={listItemrowInnerContainer}>
                  <MaterialCommunityIcons
                    name="shield-alert-outline"
                    size={15}
                    color="white"
                  />
                  <Text style={listItemTitle}>Privacy policy</Text>
                </View>
              </TouchableOpacity>
            </Link>
            <TouchableOpacity onPress={onPressMail} style={listItemrow}>
              <View style={listItemrowInnerContainer}>
                <Ionicons name={"mail-outline"} size={15} color={"white"} />
                <Text style={listItemTitle}>Contact Us</Text>
              </View>
            </TouchableOpacity>
          </View>
        </View>
      </View>
      {isLoading && <CLoader />}
    </Background>
  );
}

export default settings;

const styles = StyleSheet.create({
  container: {
    flex: 1,
    marginBottom: 20,
  },
  notificationContainer: {
    backgroundColor: "#283962",
    minHeight: 100,
    borderRadius: 12,
    marginTop: 10,
    paddingLeft: 16,
    marginHorizontal: 12,
  },
  listItemrow: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    paddingRight: 22,
  },
  listItemrowInnerContainer: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
  },
  divider: {
    height: 0.4,
    width: "95%",
    backgroundColor: "#FFFFFF",
  },
  listItemTitle: {
    paddingLeft: 12,
    color: "#FFFFFF",
    fontSize: 15,
    fontWeight: "600",
  },
  notificationTimeContainer: {
    backgroundColor: "white",
    // padding: 2,
    height: 20,
    width: 40,
    borderRadius: 8,
    alignItems: "center",
    justifyContent: "center",
  },
  notificationTime: {
    color: "#000",
    fontWeight: "600",
    fontSize: 12,
  },
  icon: {
    width: 30,
    height: 30,
    resizeMode: "contain",
  },
  title: {
    color: "#FFFFFF",
    fontSize: 18,
    fontWeight: "800",
    paddingHorizontal: 16,
    marginTop: 22,
  },
});
