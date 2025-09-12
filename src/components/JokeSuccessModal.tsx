import React from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  SafeAreaView,
  Image,
} from "react-native";
import { AntDesign } from "@expo/vector-icons";

export default function JokeSuccessModal({ onClose }: { onClose: (value: boolean) => void }) {
  return (
    <SafeAreaView style={styles.overlay}>
      <View style={styles.modalContainer}>
        <View style={styles.header}>
          <TouchableOpacity
            onPress={() => onClose(false)}
            style={styles.closeButton}
          >
            <AntDesign name="close" size={24} color="#fff" />
          </TouchableOpacity>
        </View>

        <Image source={require("../assets/person.png")} style={styles.avatar} />
        <Text
          style={{ ...styles.headerTitle, fontSize: 32, fontWeight: "bold" }}
        >
          JOKE SUBMITTED!
        </Text>

        <Text style={styles.headerTitle}>Keep the laugh coming!</Text>
        <View style={styles.footer}>
          <TouchableOpacity
            style={[styles.button, styles.submitButton]}
            onPress={() => onClose(true)}
          >
            <Text style={styles.buttonText}>Submit another one </Text>
          </TouchableOpacity>
        </View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "rgba(0,0,0,0.6)",
  },
  modalContainer: {
    width: "85%",
    backgroundColor: "#F24E1E", // bright orange
    borderRadius: 12,
    padding: 20,
    shadowColor: "#000",
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 5,
    gap: 20,
  },
  header: {
    alignSelf: "flex-end",
  },
  headerLeft: {
    flexDirection: "row",
    alignItems: "center",
  },
  avatar: {
    width: 120,
    height: 120,
    resizeMode: "contain",
    alignSelf: "center",
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: "700",
    color: "#fff",
    textAlign: "center",
  },
  closeButton: {
    padding: 4,
  },
  input: {
    backgroundColor: "#fff",
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 16,
    color: "black",
    marginVertical: 6,
  },
  jokeInput: {
    minHeight: 100,
    textAlignVertical: "top",
  },
  footer: {
    marginTop: 16,
    marginBottom: 16,
  },
  button: {
    paddingVertical: 14,
    borderRadius: 24,
    alignItems: "center",
    marginHorizontal: 6,
  },
  submitButton: {
    backgroundColor: "#1A1A2E",
  },
  buttonText: {
    color: "#fff",
    fontWeight: "600",
    fontSize: 16,
  },
});
