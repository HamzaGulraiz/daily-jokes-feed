import React, { useEffect, useState } from "react";
import {
  View,
  Text,
  ImageBackground,
  StyleSheet,
  TouchableOpacity,
  FlatList,
  Dimensions,
  Share,
  Alert,
  ScrollView,
} from "react-native";
import Feather from "@expo/vector-icons/Feather";
import MaterialIcons from "@expo/vector-icons/MaterialIcons";
import AsyncStorage from "@react-native-async-storage/async-storage";
import Background from "../../components/background";
import LogoHeader from "../../components/logoHeader";
import Header from "../../components/header";
import CLoader from "../../components/CLoader";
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
import { Ionicons } from "@expo/vector-icons";
import { DB, DOODLE_BACKGROUND } from "../../helper/constant";
import { DOODLE } from "../../assets/doodle/doodle";
import { useNavigation } from "expo-router";

// Import the 12 background images
// const backgrounds = [
//   require("../../assets/bg1.jpg"),
//   require("../../assets/bg2.jpg"),
//   require("../../assets/bg3.jpg"),
//   require("../../assets/bg4.jpg"),
//   require("../../assets/bg5.jpg"),
//   require("../../assets/bg6.jpg"),
//   require("../../assets/bg7.jpg"),
//   require("../../assets/bg8.jpg"),
//   require("../../assets/bg9.jpg"),
//   require("../../assets/bg10.jpg"),
//   require("../../assets/bg11.jpg"),
//   require("../../assets/bg12.jpg"),
// ];

const { width: screenWidth } = Dimensions.get("window");
const CARD_MARGIN = 10;
const CARD_WIDTH = (screenWidth - CARD_MARGIN * 3) * 0.45; // 45% width with margins

const SavedJokes = () => {
  const navigation = useNavigation();
  const { user, jokeList } = useSelector((state) => state.user);
  const [savedData, setSavedData] = useState(user.savedJokes);
  const [isLoading, setIsLoading] = useState(false);
  const [currentPages, setCurrentPages] = useState({});
  const [cardWidth, setCardWidth] = useState(CARD_WIDTH);
  const db = FIREBASE_DB;

  useEffect(() => {
    if (!user.savedJokes || !jokeList) return;

    // Map saved jokes and inject background from jokeList
    const enrichedSavedData = user.savedJokes.map((savedJoke) => {
      const match = jokeList.find((j) => j.id === savedJoke.id);
      return {
        ...savedJoke,
        background: match?.background ?? savedJoke.background,
      };
    });

    console.log("enriched saved jokes with background:", enrichedSavedData);
    setSavedData(enrichedSavedData);
  }, [user.savedJokes, jokeList]);

  // const onPressUnsave = async (joke) => {
  //   setIsLoading(true);
  //   try {
  //     // Remove from saved data
  //     const updatedLikesData = savedData.filter((item) => item.id !== joke.id);
  //     const usersCollection = collection(db, DB.user);
  //     const q = query(usersCollection, where("deviceId", "==", user.deviceId));
  //     const querySnapshot = await getDocs(q);
  //     const userDoc = querySnapshot.docs[0];

  //     await updateDoc(userDoc.ref, {
  //       savedJokes: updatedLikesData,
  //     });
  //     // Save to Redux
  //     dispatch(setUser({ ...user, savedJokes: updatedLikesData }));
  //     setSavedData(updatedLikesData);
  //   } catch (error) {
  //     console.error("Error unsaving joke:", error);
  //     Alert.alert("Error", "Failed to unsave joke. Please try again.");
  //   }
  //   setIsLoading(false);
  // };

  // const onPressShare = (jokeText) => {
  //   Share.share({
  //     message: jokeText,
  //     title: "Daily Dad Jokes - That's So Dad",
  //   });
  // };

  const goToCard = (id) => {
    navigation.navigate("index", { id: id });
  };

  const handlePageChange = (jokeId, pageIndex) => {
    setCurrentPages((prev) => ({
      ...prev,
      [jokeId]: pageIndex,
    }));
  };

  const renderJokeCard = ({ item, index }) => {
    const jokeText = item.joke.replace(/\\n/g, "\n");

    // Split joke into setup and punchline
    const jokeParts = jokeText.split("?");
    const setup = jokeParts[0] + "?";
    const punchline = jokeParts.slice(1).join("?").trim();

    // Get current page from state (defaults to 0)
    const currentPage = currentPages[item.id] || 0;

    return (
      <View id={index.toString()} style={[styles.cardContainer]}>
        <ImageBackground
          style={styles.card}
          source={item.background ? { uri: item.background } : DOODLE[1]}
          resizeMode="cover"
        >
          <View style={styles.cardContent}>
            {/* Joke Content with ScrollView */}
            <View
              style={styles.jokeContainer}
              onLayout={(event) => {
                const { width } = event.nativeEvent.layout;
                setCardWidth(width);
              }}
            >
              <ScrollView
                horizontal
                pagingEnabled
                showsHorizontalScrollIndicator={false}
                style={styles.jokeScrollContainer}
                onMomentumScrollEnd={(event) => {
                  const pageIndex = Math.round(
                    event.nativeEvent.contentOffset.x /
                      event.nativeEvent.layoutMeasurement.width
                  );
                  handlePageChange(item.id, pageIndex);
                }}
              >
                {/* Setup Page */}
                <TouchableOpacity onPress={() => goToCard(item.id)}>
                  <View style={[styles.jokePage, { width: cardWidth }]}>
                    <Text style={styles.jokeText}>{setup || jokeText}</Text>
                  </View>
                </TouchableOpacity>

                {/* Punchline Page (only if punchline exists) */}
                <TouchableOpacity onPress={() => goToCard(item.id)}>
                  {punchline && (
                    <View style={[styles.jokePage, { width: cardWidth }]}>
                      <Text style={styles.jokeText}>{punchline}</Text>
                    </View>
                  )}
                </TouchableOpacity>
              </ScrollView>
            </View>

            {/* Action Buttons */}
            {/* <View style={styles.actionsContainer}>
              {punchline && (
                <View style={styles.pageIndicatorContainer}>
                  <View
                    style={[
                      styles.pageIndicator,
                      currentPage === 0
                        ? styles.pageIndicatorActive
                        : styles.pageIndicatorInactive,
                    ]}
                  />
                  <View
                    style={[
                      styles.pageIndicator,
                      currentPage === 1
                        ? styles.pageIndicatorActive
                        : styles.pageIndicatorInactive,
                    ]}
                  />
                </View>
              )}

              <TouchableOpacity
                onPress={() => onPressUnsave(item)}
                style={styles.actionButton}
              >
                <Ionicons name={"bookmark"} size={24} color={"white"} />
              </TouchableOpacity>

              <TouchableOpacity
                onPress={() => onPressShare(jokeText)}
                style={styles.actionButton}
              >
                <Feather name="send" size={24} color="white" />
              </TouchableOpacity>
            </View> */}
          </View>
        </ImageBackground>
      </View>
    );
  };

  const renderEmptyState = () => (
    <View style={styles.emptyContainer}>
      <MaterialIcons name="bookmark-border" size={80} color="#ccc" />
      <Text style={styles.emptyTitle}>No Saved Jokes</Text>
      <Text style={styles.emptySubtitle}>
        Save your favorite jokes by tapping the heart icon!
      </Text>
    </View>
  );

  return (
    <Background swipeAbleScreens>
      <LogoHeader />
      <Header title="Saved Jokes" />
      <View style={styles.container}>
        <View style={styles.flex}>
          <FlatList
            data={savedData}
            renderItem={renderJokeCard}
            keyExtractor={(item, index) => `${item.id}-${index}`}
            numColumns={2}
            showsVerticalScrollIndicator={false}
            contentContainerStyle={styles.listContent}
            columnWrapperStyle={styles.row}
            ListEmptyComponent={!isLoading ? renderEmptyState : null}
            refreshing={isLoading}
          />
        </View>
        {isLoading && <CLoader />}
      </View>
    </Background>
  );
};

export default SavedJokes;

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  flex: {
    flex: 1,
  },
  listContent: {
    paddingHorizontal: CARD_MARGIN,
    paddingVertical: 10,

    flexGrow: 1,
  },
  row: {
    justifyContent: "space-between",
    paddingHorizontal: 12,
  },
  cardContainer: {
    width: CARD_WIDTH,
    marginBottom: 15,
    borderRadius: 12,
    overflow: "hidden",
    backgroundColor: "#f8f9fa",
  },
  card: {
    width: "100%",
    minHeight: 180,
    justifyContent: "space-between",
  },
  cardContent: {
    flex: 1,
    padding: 15,
    justifyContent: "space-between",
    backgroundColor: "rgba(0, 0, 0, 0.4)",
  },
  jokeContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    minHeight: 120,
  },
  jokeText: {
    color: "#FFFFFF",
    fontSize: 22,
    fontWeight: "600",
    textAlign: "center",
    fontFamily: "CaramelMilk",
    lineHeight: 22,
    textShadowColor: "rgba(0, 0, 0, 0.75)",
    textShadowOffset: { width: 3, height: 3 },
    textShadowRadius: 4,
  },
  tapToRevealContainer: {
    marginTop: 10,
    paddingVertical: 4,
    paddingHorizontal: 8,
    borderRadius: 12,
    backgroundColor: "rgba(255, 255, 255, 0.2)",
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.3)",
  },
  tapToRevealText: {
    color: "#FFFFFF",
    fontSize: 10,
    fontWeight: "500",
    textAlign: "center",
    opacity: 0.8,
  },
  actionsContainer: {
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    marginTop: 10,
    gap: 20,
  },
  actionButton: {
    padding: 6,
  },
  emptyContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingVertical: 80,
  },
  emptyTitle: {
    fontSize: 24,
    fontWeight: "700",
    color: "#203E54",
    marginTop: 20,
    marginBottom: 10,
  },
  emptySubtitle: {
    fontSize: 16,
    color: "#666",
    textAlign: "center",
    paddingHorizontal: 40,
    lineHeight: 24,
  },
  jokeScrollContainer: {
    flex: 1,
  },
  jokePage: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 10,
  },
  pageIndicatorContainer: {
    position: "absolute",
    top: "-30%",
    left: "50%",
    transform: [{ translateX: -12 }, { translateY: -4 }],
    flexDirection: "row",
    gap: 8,
    zIndex: 10,
  },
  pageIndicator: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  pageIndicatorActive: {
    backgroundColor: "white",
  },
  pageIndicatorInactive: {
    backgroundColor: "rgba(255, 255, 255, 0.3)",
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.5)",
  },
});
