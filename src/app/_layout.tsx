// app/_layout.js
import { Slot } from "expo-router";
import { Provider } from "react-redux";
import { store } from "../store/store";
import { GestureHandlerRootView } from "react-native-gesture-handler";

import { useFonts } from "expo-font";
import * as SplashScreen from "expo-splash-screen";
import {
  Image,
  View,
} from "react-native";
import { useEffect } from "react";
import { StatusBar } from "expo-status-bar";
import backgroud from "../assets/ee2.png";
SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const [loaded] = useFonts({
    DynaPuff: require("../assets/fonts/DynaPuff_Condensed-SemiBold.ttf"),
    CaramelMilk: require("../assets/fonts/CaramelMilk.otf"),
  });

  useEffect(() => {
    if (loaded) {
      SplashScreen.hideAsync();
    }
  }, [loaded]);

  if (!loaded) {
    return (
      <>
        <StatusBar style="light" />
        <View
          style={{
            flex: 1,
            alignItems: "center",
            justifyContent: "center",
            backgroundColor: "white",
          }}
        >
          <Image
            style={{
              height: 400,
              width: 400,
            }}
            resizeMode="contain"
            source={backgroud}
          />
          <View
            style={{
              flex: 1,
              position: "absolute",
              alignItems: "center",
              bottom: 300,
            }}
          ></View>
        </View>
      </>
    );
  }

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <Provider store={store}>
        <Slot />
      </Provider>
    </GestureHandlerRootView>
  );
}
