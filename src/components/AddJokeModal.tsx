import React, { useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  TextInput,
  KeyboardAvoidingView,
  Platform,
  SafeAreaView,
  Image,
  Alert,
} from "react-native";
import AntDesign from "@expo/vector-icons/AntDesign";
import { useSelector } from "react-redux";
import { RootState } from "~/store/store";
import { FontAwesome } from "@expo/vector-icons";

export default function AddJokeModal({ onClose }: {
  onClose: (value: boolean | string | {
    jokeText: string
    name: string
    email: string
    phone: string
    deviceId: string | null
  }) => void
}) {
  const { user } = useSelector((state: RootState) => state.user);
  const [jokeText, setJokeText] = useState("");
  const [punchline, setPunchline] = useState("");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [emailError, setEmailError] = useState(false);
  const [phone, setPhone] = useState("");
  const [jokeError, setJokeError] = useState("");

  const filterInput = (text: string, allowQuestionMark = false) => {
    // Remove characters that are not allowed
    let filtered = text.replace(/[^a-zA-Z0-9\s,.!'-]/g, "");

    // Remove question marks if not allowed
    if (!allowQuestionMark) {
      filtered = filtered.replace(/\?/g, "");
    }

    // Prevent multiple spaces
    filtered = filtered.replace(/\s{2,}/g, " ");

    // Prevent multiple punctuation marks
    filtered = filtered.replace(/[,.!'-]{2,}/g, (match) => match[0]);

    return filtered;
  };

  const handleSubmit = () => {
    // Clear previous errors
    setJokeError("");

    if (emailError) {
      Alert.alert("Invalid Email", "Please enter a correct email address");
      return;
    }

    // Combine joke and punchline in the required format
    const fullJoke = `${jokeText.trim()}? ${punchline.trim()}`;

    onClose({
      jokeText: fullJoke, // Send combined joke
      name: name,
      email: email,
      phone: phone,
      deviceId: user.deviceId,
    });
  };

  const validateEmail = (text: string) => {
    let reg = /^\w+([\.-]?\w+)*@\w+([\.-]?\w+)*(\.\w\w+)+$/;
    if (reg.test(text) === false) {
      setEmail(text);
      setEmailError(true);
    } else {
      setEmail(text);
      setEmailError(false);
    }
  };

  return (
    <SafeAreaView style={styles.overlay}>
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        style={styles.modalContainer}
      >
        {/* Header */}
        <View style={styles.header}>
          <View style={styles.headerLeft}>
            <Image
              source={require("../assets/person.png")}
              style={styles.avatar}
            />
            <Text style={styles.headerTitle}>Submit a Joke</Text>
          </View>
          <TouchableOpacity
            onPress={() => onClose("")}
            style={styles.closeButton}
          >
            <AntDesign name="close" size={24} color="#fff" />
          </TouchableOpacity>
        </View>

        {/* Question Input */}
        <Text style={styles.inputLabel}>Question (without ?)</Text>
        <TextInput
          style={[
            styles.input,
            styles.jokeInput,
            jokeError ? styles.inputError : null,
          ]}
          placeholder="What do you call a cow in an earthquake"
          returnKeyType="next"
          placeholderTextColor="#999"
          value={jokeText}
          maxLength={60}
          onChangeText={(text) => {
            const filteredText = filterInput(text, false); // false = don't allow question marks
            setJokeText(filteredText);
            setJokeError("");
          }}
          multiline
        />
        <TextInput
          style={[
            styles.input,
            styles.jokeInput,
            jokeError ? styles.inputError : null,
          ]}
          placeholder="Answer/Punchline"
          placeholderTextColor="#999"
          returnKeyType="next"
          value={punchline}
          maxLength={35}
          onChangeText={(text) => {
            const filteredText = filterInput(text, false); // false = don't allow question marks
            setPunchline(filteredText);
            setJokeError(""); // Clear error when typing
          }}
          multiline
        />

        {/* Name / Email / Phone */}
        <TextInput
          style={styles.input}
          placeholder="Name"
          returnKeyType="next"
          placeholderTextColor="#999"
          value={name}
          onChangeText={setName}
        />
        <TextInput
          style={{
            ...styles.input,
            borderColor: emailError ? "#ff4444" : "transparent",
            borderWidth: emailError ? 2 : 0,
          }}
          placeholder="Email"
          returnKeyType="next"
          placeholderTextColor="#999"
          keyboardType="email-address"
          value={email}
          onChangeText={(value) => validateEmail(value)}
        />

        <TextInput
          style={styles.input}
          placeholder="Phone"
          placeholderTextColor="#999"
          keyboardType="phone-pad"
          returnKeyType="done"
          value={phone}
          maxLength={10}
          onChangeText={setPhone}
        />

        {/* Error Message */}
        {jokeError ? (
          <View style={styles.errorContainer}>
            <FontAwesome name="exclamation-circle" size={16} color="black" />
            <Text style={styles.errorText}>{jokeError}</Text>
          </View>
        ) : null}
        {emailError && (
          <View style={styles.errorContainer}>
            <FontAwesome name="exclamation-circle" size={16} color="black" />
            <Text style={styles.errorText}>
              Please enter a valid email address
            </Text>
          </View>
        )}
        {/* Footer Buttons */}
        <View style={styles.footer}>
          <TouchableOpacity
            style={[styles.button, styles.cancelButton]}
            onPress={() => onClose("")}
          >
            <Text style={styles.buttonText}>Cancel</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.button, styles.submitButton]}
            onPress={handleSubmit}
          >
            <Text style={styles.buttonText}>Submit</Text>
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    marginTop: 60,
    alignItems: "center",
    backgroundColor: "rgba(0,0,0,0.6)",
  },
  modalContainer: {
    width: "90%",
    maxHeight: "85%",
    backgroundColor: "#F24E1E", // bright orange
    borderRadius: 12,
    padding: 20,
    shadowColor: "#000",
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 5,
  },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 16,
  },
  headerLeft: {
    flexDirection: "row",
    alignItems: "center",
  },
  avatar: {
    width: 28,
    height: 28,
    marginRight: 8,
    resizeMode: "contain",
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: "700",
    color: "#fff",
  },
  closeButton: {
    padding: 4,
  },
  instructionContainer: {
    backgroundColor: "rgba(255, 255, 255, 0.15)",
    borderRadius: 8,
    padding: 12,
    marginBottom: 16,
    borderLeftWidth: 4,
    borderLeftColor: "#fff",
  },
  instructionText: {
    color: "#fff",
    fontSize: 14,
    fontWeight: "600",
    marginBottom: 4,
  },
  exampleText: {
    color: "#fff",
    fontSize: 12,
    fontStyle: "italic",
    opacity: 0.9,
  },
  inputLabel: {
    color: "#fff",
    fontSize: 14,
    fontWeight: "600",
    marginBottom: 6,
    marginTop: 8,
  },
  input: {
    backgroundColor: "#fff",
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 16,
    color: "black",
    marginVertical: 4,
    borderWidth: 2,
    borderColor: "transparent",
  },
  inputError: {
    borderColor: "#ff4444",
    borderWidth: 2,
  },
  jokeInput: {
    minHeight: 80,
    textAlignVertical: "top",
  },
  errorContainer: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "rgba(255, 68, 68, 0.1)",
    padding: 8,
    borderRadius: 6,
    marginVertical: 4,
  },
  errorText: {
    color: "#fff",
    fontSize: 14,
    marginLeft: 6,
    flex: 1,
  },
  footer: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginTop: 16,
    marginBottom: 10,
  },
  button: {
    flex: 1,
    paddingVertical: 14,
    borderRadius: 24,
    alignItems: "center",
    marginHorizontal: 6,
  },
  cancelButton: {
    backgroundColor: "#1A1A2E",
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
