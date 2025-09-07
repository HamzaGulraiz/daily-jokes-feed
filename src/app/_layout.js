// app/_layout.js
import { Slot } from "expo-router";
import { Provider } from "react-redux";
import { store } from "../store";
import { GestureHandlerRootView } from "react-native-gesture-handler";

import { useFonts } from "expo-font";
import * as SplashScreen from "expo-splash-screen";
import { ActivityIndicator, ImageBackground, Text, View } from "react-native";
import { useEffect } from "react";
import { StatusBar } from "expo-status-bar";
const backgroud = require("../assets/bubble-blue.jpg");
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
        <View style={{ flex: 1 }}>
          <ImageBackground
            style={{
              flex: 1,
              justifyContent: "center",
              alignItems: "center",
            }}
            resizeMode="cover"
            source={backgroud}
          >
            <ActivityIndicator size="large" color={"#fff"} />
            <Text style={{ fontSize: 20, color: "white", marginTop: 20 }}>
              Loading...
            </Text>
          </ImageBackground>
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
