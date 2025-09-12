import { Image, StyleSheet, Text, View } from "react-native";
import React from "react";
import { CARD_BACKGROUND } from "../helper/constant";
import { SVG } from "../assets/svg/svg";
import headerIcon from "../assets/person1.png";

const LogoHeader = ({ textBlack = false }: { textBlack?: boolean }) => {
  return (
    <View style={styles.container}>
      <View style={styles.outerLayer}>
        <Image resizeMode="contain" source={headerIcon} style={styles.iamge} />
      </View>
      <Text style={{ ...styles.title, color: textBlack ? "black" : "white" }}>
        That's So Dad
      </Text>
      <SVG.verify width={20} height={20} fill="#000" />
    </View>
  );
};

export default LogoHeader;

const styles = StyleSheet.create({
  container: {
    width: "100%",
    gap: 10,
    flexDirection: "row",
    alignItems: "center",
    padding: 20,
  },
  outerLayer: {
    alignItems: "center",
    justifyContent: "center",
    height: 40,
    width: 40,
    borderRadius: 20,
    backgroundColor: CARD_BACKGROUND,
  },
  iamge: {
    height: 30,
    width: 30,
  },
  title: {
    fontSize: 22,
    fontWeight: "700",
  },
});
