import { StyleSheet, Text, TouchableOpacity, View } from "react-native";
import React from "react";
import Entypo from "@expo/vector-icons/Entypo";
import { useNavigation } from "expo-router";

const Header = ({ title = "Home", textBlack = false, goBack }: { title: string, textBlack?: boolean, goBack?: () => void }) => {
  const navigation = useNavigation();
  return (
    <View style={styles.container}>
      <TouchableOpacity onPress={goBack ? goBack : () => navigation.goBack()}>
        <Entypo
          name="chevron-left"
          size={40}
          color={textBlack ? "black" : "white"}
        />
      </TouchableOpacity>
      <Text style={{ ...styles.title, color: textBlack ? "black" : "white" }}>
        {title}
      </Text>
    </View>
  );
};

export default Header;

const styles = StyleSheet.create({
  container: {
    width: "100%",
    gap: 10,
    flexDirection: "row",
    alignItems: "center",
  },
  title: {
    fontSize: 28,
    fontWeight: "bold",
  },
});
