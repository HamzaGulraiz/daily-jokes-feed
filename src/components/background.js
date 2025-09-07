import { Platform, ScrollView, StyleSheet, View } from "react-native";
import React from "react";
import { BACKGROUND_COLOR } from "../helper/constant";
import { StatusBar } from "expo-status-bar";

const Background = ({
  children,
  statusBarBGColor = BACKGROUND_COLOR,
  avoidKeyboard = false,
  swipeAbleScreens = false,
  showsVerticalScrollIndicator = false,
  containerStyle,
}) => {
  const Container = avoidKeyboard ? View : View;
  const content = (
    <View style={styles.wrapper}>
      {swipeAbleScreens ? (
        <View
          style={{
            ...styles.wrapper,
          }}
        >
          {children}
        </View>
      ) : (
        <ScrollView
          nestedScrollEnabled={true}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.contentContainer}
        >
          {children}
        </ScrollView>
      )}
    </View>
  );
  return (
    <>
      <StatusBar style="light" />
      <Container
        showsVerticalScrollIndicator={showsVerticalScrollIndicator}
        bounces={false}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ ...styles.mainContainer, ...containerStyle }}
        style={{ ...styles.mainContainer, ...containerStyle }}
      >
        {content}
      </Container>
    </>
  );
};

export default Background;

const styles = StyleSheet.create({
  mainContainer: {
    flex: 1,
    backgroundColor: BACKGROUND_COLOR,
    paddingTop: Platform.OS === 'android' ? 30 : 60,
  },
  linearGradient: {
    flex: 1,
  },
  wrapper: {
    flex: 1,
  },
  contentContainer: {
    flexGrow: 1,
  },
});
