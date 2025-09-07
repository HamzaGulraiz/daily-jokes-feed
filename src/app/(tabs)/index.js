import React, { useState, useRef, useEffect, useCallback } from "react";
import {
  View,
  Text,
  FlatList,
  StyleSheet,
  Dimensions,
  TouchableOpacity,
  ImageBackground,
  Share,
  ActivityIndicator,
  Image,
  ScrollView,
  RefreshControl,
  Linking,
} from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import {
  AntDesign,
  Entypo,
  Feather,
  Ionicons,
  MaterialIcons,
} from "@expo/vector-icons";
import {
  collection,
  getDocs,
  query,
  orderBy,
  limit,
  startAfter,
  where,
  setDoc,
  doc,
  Timestamp,
  updateDoc,
  increment,
} from "firebase/firestore";
import * as StoreReview from "expo-store-review";
import moment from "moment";
import Background from "../../components/background";
import {
  BACKGROUND_COLOR,
  CARD_BACKGROUND,
  DB,
  DOODLE_BACKGROUND,
  STORAGE_KEYS,
} from "../../helper/constant";
import { useDispatch, useSelector } from "react-redux";
import {
  appendJokes,
  likeJoke,
  setJokes,
  setUser,
  unlikeJoke,
  updateJokeInList,
} from "../../store/userSlice";
import { FIREBASE_DB } from "../../../firebaseConfig";
import { useNavigation, useRouter } from "expo-router";
import { useRoute } from "@react-navigation/native";
import { SVG } from "../../assets/svg/svg";
import { DOODLE } from "../../assets/doodle/doodle";
import CLoader from "../../components/CLoader";
import NetInfo from "@react-native-community/netinfo";

const headerIcon = require("../../assets/person1.png");

const Home = () => {
  const route = useRoute();
  const router = useRouter();
  const dispatch = useDispatch();
  const navigation = useNavigation();
  const { jokeList, user } = useSelector((state) => state.user);

  const [storeData, setStoreData] = useState([]);
  const [feedData, setFeedData] = useState([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [hasMoreData, setHasMoreData] = useState(true);
  const [cardWidth, setCardWidth] = useState(300);
  const [currentPages, setCurrentPages] = useState({});

  const flatListRef = useRef(null);
  const [refreshing, setRefreshing] = React.useState(false);

  const lastDocRef = useRef(null);
  const PAGE_SIZE = 20;
  const db = FIREBASE_DB;

  /* --------------  NEW offline state  -------------- */
  const [isOffline, setIsOffline] = useState(false);
  const [offlineJokes, setOfflineJokes] = useState([]); // jokes from AsyncStorage
  const [offlineUser, setOfflineUser] = useState(null); // user from AsyncStorage

  /* ==========  1.  Network listener  ========== */
  useEffect(() => {
    const unsubscribe = NetInfo.addEventListener((state) => {
      const connected = Boolean(state.isConnected && state.isInternetReachable);
      setIsOffline(!connected);
      if (connected) {
        // back online -> flush queued mutations
        flushOfflineMutations();
      }
    });
    return unsubscribe;
  }, []);

  /* ==========  2.  Bootstrap  ========== */
  useEffect(() => {
    bootstrap();
  }, []);

  const bootstrap = async () => {
    setIsLoading(true);
    // always start with local data
    const [localJokes, localUser] = await Promise.all([
      AsyncStorage.getItem(STORAGE_KEYS.JOKES_DATA).then((r) =>
        r ? JSON.parse(r) : []
      ),
      AsyncStorage.getItem(STORAGE_KEYS.USER_DATA).then((r) =>
        r ? JSON.parse(r) : null
      ),
    ]);
    setOfflineJokes(localJokes);
    setOfflineUser(localUser);

    // if we have local jokes -> populate redux immediately
    if (localJokes.length) dispatch(setJokes(localJokes));

    // online?  -> refresh from server
    const online = !(await NetInfo.fetch()).isInternetReachable === false;
    if (online) {
      await loadInitialData(); // first 10 jokes
      await loadStoreData(); // store items
    } else if (!localJokes.length) {
      // offline + no jokes -> banner will appear
    }
    setIsLoading(false);
  };

  /* ==========  3.  Feed builder  ========== */
  useEffect(() => {
    const jokes = isOffline && !jokeList.length ? offlineJokes : jokeList;
    if (jokes.length || storeData.length) combineFeedData(jokes);
  }, [jokeList, storeData, offlineJokes, isOffline]);

  const combineFeedData = (jokes) => {
    const combined = [];
    jokes.forEach((joke, idx) => {
      combined.push({ ...joke, type: "joke" });
      if ((idx + 1) % 4 === 0 && storeData.length)
        combined.push({ id: `store-${idx}`, type: "store", storeData });
    });
    setFeedData(combined);
  };

  /* ==========  4.  Online data loaders  ========== */
  const loadInitialData = async () => {
    try {
      const db = FIREBASE_DB;
      const q = query(
        collection(db, DB.jokes),
        where("date", "<=", moment().toDate()),
        orderBy("date", "desc"),
        limit(10)
      );
      const snap = await getDocs(q);
      const jokes = snap.docs.map((d) => ({
        id: d.id,
        ...d.data(),
        date: d.data().date?.toMillis?.() || d.data().date,
      }));
      if (jokes.length) {
        dispatch(setJokes(jokes));
        await AsyncStorage.setItem(
          STORAGE_KEYS.JOKES_DATA,
          JSON.stringify(jokes)
        );
      }
    } catch (e) {
      console.log("loadInitialData error:", e);
    } finally {
      setRefreshing(false);
    }
  };

  const loadStoreData = async () => {
    try {
      const snap = await getDocs(collection(FIREBASE_DB, DB.store));
      const items = snap.docs
        .map((d) => ({ id: d.id, ...d.data() }))
        .sort((a, b) => Number(a.sort) - Number(b.sort));
      setStoreData(items);
    } catch (e) {
      console.log("loadStoreData error:", e);
    }
  };

  /* ==========  5.  Like / Save handlers  ========== */
  const onPressLike = async (joke) => {
    const liked = user.likedJokes.includes(joke.id);
    const newLiked = liked
      ? user.likedJokes.filter((i) => i !== joke.id)
      : [...user.likedJokes, joke.id];

    // redux instant update
    dispatch(liked ? unlikeJoke(joke.id) : likeJoke(joke.id));
    dispatch(
      updateJokeInList({
        jokeId: joke.id,
        updates: { likeCount: joke.likeCount + (liked ? -1 : 1) },
      })
    );

    // local user object
    const updatedUser = { ...user, likedJokes: newLiked };
    dispatch(setUser(updatedUser));
    await AsyncStorage.setItem(
      STORAGE_KEYS.USER_DATA,
      JSON.stringify(updatedUser)
    );

    // offline mutation queue
    await queueMutation({
      type: "like",
      jokeId: joke.id,
      change: liked ? -1 : 1,
      newLikedJokes: newLiked,
    });
  };

  const onPressSave = async (joke) => {
    const saved = user.savedJokes.some((i) => i.id === joke.id);
    const newSaved = saved
      ? user.savedJokes.filter((i) => i.id !== joke.id)
      : [...user.savedJokes, { id: joke.id, joke: joke.joke, date: joke.date }];

    dispatch(setUser({ ...user, savedJokes: newSaved }));
    await AsyncStorage.setItem(
      STORAGE_KEYS.USER_DATA,
      JSON.stringify({ ...user, savedJokes: newSaved })
    );

    await queueMutation({
      type: "save",
      savedJokes: newSaved,
    });
  };

  /* ==========  6.  Offline mutation queue  ========== */
  const queueMutation = async (mutation) => {
    const queue = JSON.parse(
      (await AsyncStorage.getItem(STORAGE_KEYS.MUTATION_QUEUE)) || "[]"
    );
    queue.push({ ...mutation, ts: Date.now() });
    await AsyncStorage.setItem(
      STORAGE_KEYS.MUTATION_QUEUE,
      JSON.stringify(queue)
    );
    if (!(await NetInfo.fetch()).isInternetReachable) return;
    flushOfflineMutations();
  };

  const flushOfflineMutations = async () => {
    const queue = JSON.parse(
      (await AsyncStorage.getItem(STORAGE_KEYS.MUTATION_QUEUE)) || "[]"
    );
    if (!queue.length) return;
    try {
      const db = FIREBASE_DB;
      const qUser = query(
        collection(db, DB.user),
        where("deviceId", "==", user.deviceId)
      );
      const snap = await getDocs(qUser);
      if (snap.empty) return;
      const userRef = doc(db, DB.user, snap.docs[0].id);

      for (const m of queue) {
        if (m.type === "like") {
          const jokeRef = doc(db, DB.jokes, m.jokeId);
          await updateDoc(jokeRef, { likeCount: increment(m.change) });
          await updateDoc(userRef, { likedJokes: m.newLikedJokes });
        }
        if (m.type === "save") {
          await updateDoc(userRef, { savedJokes: m.savedJokes });
        }
      }
      await AsyncStorage.removeItem(STORAGE_KEYS.MUTATION_QUEUE);
    } catch (e) {
      console.log("flush mutations error:", e);
    }
  };

  /* ==========  7.  Pull-to-refresh  ========== */
  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    const online = !(await NetInfo.fetch()).isInternetReachable === false;
    if (online) {
      lastDocRef.current = null;
      await loadInitialData();
    }
    setRefreshing(false);
  }, []);

  /* ==========  8.  Render helpers  ========== */
  const renderEmpty = () =>
    isOffline && !offlineJokes.length ? (
      <OfflineBanner />
    ) : (
      <Text style={styles.emptyText}>No jokes</Text>
    );

  const OfflineBanner = () => (
    <View style={styles.offlineBanner}>
      <MaterialIcons
        name="signal-wifi-connected-no-internet-4"
        size={80}
        color="#ccc"
      />
      <Text style={styles.offlineTitle}>You're offline</Text>
      <Text style={styles.offlineSub}>No offline jokes available.</Text>
      <Text style={styles.offlineSub}>
        Connect to the internet to download jokes.
      </Text>
    </View>
  );

  useEffect(() => {
    if (route.params?.id) {
      const jokeIndex = feedData.findIndex(
        (item) => item.type === "joke" && item.id === route.params.id
      );
      if (jokeIndex !== -1 && flatListRef.current) {
        flatListRef.current.scrollToIndex({
          index: jokeIndex,
          animated: true,
        });
      }
    }
    navigation.setParams({ id: undefined });
  }, [route.params?.id, feedData]);

  // useEffect(() => {
  //   const initializeComponent = async () => {
  //     try {
  //       await handleAppOpen();
  //       await loadStoreData();
  //     } catch (error) {
  //       console.error("Error initializing component:", error);
  //     }
  //   };

  //   initializeComponent();

  //   return () => {
  //     setIsLoading(false);
  //     setIsLoadingMore(false);
  //   };
  // }, []);

  // useEffect(() => {
  //   if (jokeList.length > 0) {
  //     combineFeedData();
  //   }
  // }, [jokeList, storeData]);

  // const onRefresh = useCallback(() => {
  //   setRefreshing(true);
  //   setTimeout(() => {
  //     loadInitialData();
  //   }, 1000);
  // }, []);

  // Listen to tab presses
  useEffect(() => {
    const unsubscribe = navigation.addListener("tabPress", (e) => {
      if (navigation.isFocused()) {
        flatListRef.current?.scrollToOffset({ offset: 0, animated: true });
      }
    });
    return unsubscribe;
  }, [navigation]);

  // const handleAppOpen = async () => {
  //   try {
  //     let appOpenCount = await AsyncStorage.getItem(
  //       STORAGE_KEYS.APP_OPEN_COUNT
  //     );
  //     appOpenCount = appOpenCount ? parseInt(appOpenCount, 10).toString() : "0";

  //     const newCount = parseInt(appOpenCount, 10) + 1;
  //     await AsyncStorage.setItem(
  //       STORAGE_KEYS.APP_OPEN_COUNT,
  //       newCount.toString()
  //     );

  //     if (newCount % 3 === 0 && StoreReview.isAvailableAsync()) {
  //       await StoreReview.requestReview();
  //     }
  //   } catch (error) {
  //     console.error("Error handling app open count:", error);
  //   }
  // };

  // // Load store data from Firebase
  // const loadStoreData = async () => {
  //   try {
  //     setIsLoading(true);
  //     const querySnapshot = await getDocs(collection(db, DB.store));
  //     const docs = querySnapshot.docs;
  //     const storeItems = docs.map((doc) => ({
  //       id: doc.id,
  //       ...doc.data(),
  //     }));

  //     const sortedStoreData = storeItems.sort(
  //       (a, b) => Number(a.sort) - Number(b.sort)
  //     );

  //     setStoreData(sortedStoreData);
  //   } catch (error) {
  //     console.error("Error loading store data:", error);
  //     setIsLoading(false);
  //   } finally {
  //     setIsLoading(false);
  //     return;
  //   }
  // };

  // // Combine jokes and store data into feed
  // const combineFeedData = async () => {
  //   const combined = [];

  //   jokeList.forEach((joke, index) => {
  //     // Always add the joke
  //     combined.push({ ...joke, type: "joke" });

  //     // Insert store section after every 6 jokes (i.e., at 6, 12, 18...)
  //     if ((index + 1) % 4 === 0 && storeData.length > 0) {
  //       combined.push({
  //         id: `store-section-${index}`, // unique id
  //         type: "store",
  //         storeData: storeData,
  //       });
  //     }
  //   });

  //   setIsLoading(false);
  //   setFeedData(combined);
  // };

  // const loadInitialData = async () => {
  //   try {
  //     const currentMoment = moment();
  //     let jokesQuery = query(
  //       collection(db, DB.jokes),
  //       where("date", "<=", currentMoment.toDate()),
  //       orderBy("date", "desc"),
  //       limit(10)
  //     );
  //     const querySnapshot = await getDocs(jokesQuery);
  //     const docs = querySnapshot.docs;

  //     if (docs.length === 0) return;

  //     const jokes = docs.map((doc) => {
  //       const data = doc.data();
  //       return {
  //         id: doc.id,
  //         joke: data.joke,
  //         likeCount: data.likeCount || 0,
  //         date:
  //           data.date instanceof Timestamp ? data.date.toMillis() : data.date,
  //         background: data.background,
  //         type: "joke",
  //       };
  //     });
  //     dispatch(setJokes(jokes));
  //     setIsLoading(false);
  //   } catch (error) {
  //     console.error("Error loading jokes:", error);
  //   } finally {
  //     setIsLoading(false);
  //     setRefreshing(false);
  //   }
  // };

  const loadJokesData = async () => {
    try {
      console.log("🏠 Home: Loading jokes data...");
      const currentMoment = moment();
      const queryDate = moment().add(1, "year").toDate();

      let jokesQuery = query(
        collection(db, DB.jokes),
        where("date", "<=", queryDate),
        orderBy("date", "desc"),
        limit(PAGE_SIZE)
      );

      if (lastDocRef.current) {
        jokesQuery = query(
          collection(db, DB.jokes),
          where("date", "<=", queryDate),
          orderBy("date", "desc"),
          startAfter(lastDocRef.current),
          limit(PAGE_SIZE)
        );
      }

      const querySnapshot = await getDocs(jokesQuery);
      const docs = querySnapshot.docs;

      if (docs.length === 0) {
        setHasMoreData(false);
        return;
      }

      lastDocRef.current = docs[docs.length - 1];

      const newJokes = docs.map((doc) => {
        const data = doc.data();
        return {
          id: doc.id,
          joke: data.joke,
          likeCount: data.likeCount || 0,
          date:
            data.date instanceof Timestamp ? data.date.toMillis() : data.date,
          background: data.background,
          type: "joke",
        };
      });

      dispatch(appendJokes(newJokes));

      if (docs.length < PAGE_SIZE) {
        setHasMoreData(false);
      }
    } catch (error) {
      console.error("❌ Home: Error loading jokes:", error);
    } finally {
      setIsLoadingMore(false);
    }
  };

  // const onPressLike = async (joke) => {
  //   try {
  //     const isCurrentlyLiked = user.likedJokes.includes(joke.id);
  //     const likeChange = isCurrentlyLiked ? -1 : 1;
  //     const newLikeCount = Math.max(0, joke.likeCount + likeChange);

  //     // Update Redux immediately (single source of truth)
  //     if (isCurrentlyLiked) {
  //       dispatch(unlikeJoke(joke.id));
  //     } else {
  //       dispatch(likeJoke(joke.id));
  //     }

  //     // Update the joke in Redux with new count
  //     dispatch(
  //       updateJokeInList({
  //         jokeId: joke.id,
  //         updates: {
  //           likeCount: newLikeCount,
  //           isLiked: !isCurrentlyLiked,
  //         },
  //       })
  //     );

  //     // Update Firebase in background (don't await)
  //     updateJokeLikeCount(joke.id, likeChange);

  //     const updatedLikedJokes = isCurrentlyLiked
  //       ? user.likedJokes.filter((id) => id !== joke.id)
  //       : [...user.likedJokes, joke.id];

  //     updateUserInFirebase({ likedJokes: updatedLikedJokes });
  //   } catch (error) {
  //     console.error("Error handling like:", error);
  //   }
  // };

  // const updateJokeLikeCount = async (jokeId, change) => {
  //   try {
  //     const jokesCollection = collection(db, DB.jokes);
  //     const jokeDocRef = doc(jokesCollection, jokeId);
  //     await updateDoc(jokeDocRef, {
  //       likeCount: increment(change),
  //     });
  //   } catch (error) {
  //     console.error("Error updating joke likeCount:", error);
  //   }
  // };

  // const onPressSave = (joke) => {
  //   try {
  //     let savedDataArray = [...user.savedJokes];

  //     if (savedDataArray.some((item) => item.id === joke.id)) {
  //       // Unsave
  //       savedDataArray = savedDataArray.filter((item) => item.id !== joke.id);
  //     } else {
  //       // Save
  //       const { id, date, joke: jokeText } = joke;
  //       savedDataArray.push({ id, date, joke: jokeText });
  //     }

  //     // Update user in Redux
  //     dispatch(setUser({ savedJokes: savedDataArray }));

  //     // Update Firebase asynchronously
  //     updateUserInFirebase({ savedJokes: savedDataArray });
  //   } catch (error) {
  //     console.error("Error handling save:", error);
  //   }
  // };

  // const updateUserInFirebase = async (updates) => {
  //   try {
  //     if (!user.deviceId) return;

  //     const usersCollection = collection(db, DB.user);
  //     const q = query(usersCollection, where("deviceId", "==", user.deviceId));
  //     const querySnapshot = await getDocs(q);

  //     if (!querySnapshot.empty) {
  //       const userDoc = querySnapshot.docs[0];
  //       await setDoc(doc(usersCollection, userDoc.id), updates, {
  //         merge: true,
  //       });
  //     }
  //   } catch (error) {
  //     console.error("Error updating user in Firebase:", error);
  //   }
  // };

  const onPressShare = (jokeText) => {
    Share.share({
      message: jokeText,
      title: "Daily Dad Jokes - That's So Dad",
    });
  };

  // const handleLoadMore = () => {
  //   if (!isLoadingMore && hasMoreData && jokeList.length <= PAGE_SIZE) {
  //     setIsLoadingMore(true);
  //     loadJokesData();
  //   }
  // };

  const handlePageChange = (jokeId, pageIndex) => {
    setCurrentPages((prev) => ({
      ...prev,
      [jokeId]: pageIndex,
    }));
  };

  // // Main render function for feed items
  // const renderFeedItem = ({ item, index }) => {
  //   if (item.type === "joke") {
  //     return renderJokeCard({ item, index });
  //   } else if (item.type === "store") {
  //     return renderStoreSection({ item, index });
  //   }
  //   return null;
  // };

  // Render store section
  const renderStoreSection = ({ item }) => (
    <View style={styles.storeSectionContainer}>
      <View style={styles.storeSectionHeader}>
        <Text style={styles.storeSectionTitle}>Suggested products</Text>
        {/* <TouchableOpacity
          onPress={() => router.push("/storeScreen")}
          style={styles.viewAllButton}
        >
          <Text style={styles.viewAllText}>View All</Text>
          <Entypo name="chevron-right" size={16} color="white" />
        </TouchableOpacity> */}
      </View>

      <FlatList
        data={item.storeData.slice(0, 6)}
        horizontal
        showsHorizontalScrollIndicator={false}
        keyExtractor={(storeItem) => storeItem.id}
        renderItem={renderStoreItem}
        contentContainerStyle={styles.storeListContent}
        ItemSeparatorComponent={() => <View style={{ width: 12 }} />}
      />
    </View>
  );

  // Render individual store item
  const renderStoreItem = ({ item }) => (
    <TouchableOpacity
      style={[styles.storeItemContainer, { backgroundColor: item.background }]}
      onPress={() => Linking.openURL("https://thatissodad.com/")}
    >
      <View style={styles.storeItemContent}>
        <Image
          source={{ uri: item.image }}
          style={styles.storeItemImage}
          resizeMode="contain"
        />
        <Text style={styles.storeItemTitle} numberOfLines={2}>
          {item.title}
        </Text>
      </View>
    </TouchableOpacity>
  );

  const renderJokeCard = ({ item, index }) => {
    if (!item.joke) {
      console.warn(`Joke with id ${item.id} has undefined/null joke property`);
      return null;
    }

    const jokeText = item.joke.replace(/\\n/g, "\n");
    const jokeParts = jokeText.split("?");
    const setup = jokeParts[0] + "?";
    const punchline = jokeParts.slice(1).join("?").trim();

    // Use Redux data directly
    const isLiked = user.likedJokes.includes(item.id);
    const likeCount = item.likeCount || 0;
    const isSaved = user.savedJokes.some((joke) => joke.id === item.id);
    const currentPage = currentPages[item.id] || 0;

    // const isLiked = likesData.includes(item.id);
    // const likeCount = item.likeCount || 0;
    // const isSaved = savedData.some((joke) => joke.id === item.id);
    // const currentPage = currentPages[item.id] || 0;

    return (
      <View style={styles.cardContainer}>
        <ImageBackground
          source={item.background ? { uri: item.background } : DOODLE[1]}
          resizeMode="contain"
          style={styles.card}
        >
          <View style={styles.dateContainer}>
            <View style={styles.imageLayer}>
              <Image
                resizeMode="contain"
                source={headerIcon}
                style={styles.iamge}
              />
            </View>
            <View>
              <View
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  gap: 6,
                  marginTop: 4,
                }}
              >
                <Text style={styles.title}>That's So Dad</Text>
                <SVG.verify width={18} height={18} fill="#000" />
              </View>
              <Text style={styles.dateText}>
                {moment(item.date).format("MMM DD, YYYY")}
              </Text>
            </View>
          </View>

          <View
            style={{ flex: 1 }}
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
              <View style={[styles.jokePage, { width: cardWidth }]}>
                <Text style={styles.jokeText}>{setup || jokeText}</Text>
              </View>

              {punchline && (
                <View style={[styles.jokePage, { width: cardWidth }]}>
                  <Text style={styles.jokeText}>{punchline}</Text>
                </View>
              )}
            </ScrollView>
          </View>

          <TouchableOpacity
            onPress={() => {
              router.push("/storeScreen");
            }}
            style={styles.shopContainer}
          >
            <Text style={styles.shopText}>Shop Now</Text>
            <Entypo name="chevron-right" size={24} color="white" />
          </TouchableOpacity>

          <View style={styles.actionsContainer}>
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
              onPress={() => onPressLike(item)}
              style={{
                ...styles.actionButton,
                flexDirection: "row",
                alignItems: "center",
                gap: 10,
              }}
            >
              <Ionicons
                name={isLiked ? "heart" : "heart-outline"}
                size={28}
                color="white"
              />
              <Text style={{ fontSize: 20, color: "white" }}>{likeCount}</Text>
            </TouchableOpacity>
            <View
              style={{ gap: 20, flexDirection: "row", alignItems: "center" }}
            >
              <TouchableOpacity
                onPress={() => onPressSave(item)}
                style={styles.actionButton}
              >
                {isSaved ? (
                  <Ionicons name={"bookmark"} size={28} color={"white"} />
                ) : (
                  <Ionicons
                    name={"bookmark-outline"}
                    size={28}
                    color={"white"}
                  />
                )}
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() => onPressShare(jokeText)}
                style={styles.actionButton}
              >
                <Feather name="send" size={28} color="white" />
              </TouchableOpacity>
            </View>
          </View>
        </ImageBackground>
      </View>
    );
  };

  // const renderFooter = () => {
  //   if (!isLoadingMore) return null;
  //   return (
  //     <View style={styles.footerLoader}>
  //       <ActivityIndicator size="large" color="#203E54" />
  //       <Text style={styles.loadingText}>Loading more jokes...</Text>
  //     </View>
  //   );
  // };

  // const renderEmpty = () => (
  //   <View style={styles.emptyContainer}>
  //     {isLoading ? (
  //       <></>
  //     ) : (
  //       <Text style={styles.emptyText}>No jokes available</Text>
  //     )}
  //   </View>
  // );

  return (
    <Background swipeAbleScreens>
      <View style={styles.container}>
        <FlatList
          ref={flatListRef}
          data={feedData}
          renderItem={({ item, index }) => {
            if (item.type === "joke") return renderJokeCard({ item, index });
            if (item.type === "store")
              return renderStoreSection({ item, index });
            return null;
          }}
          keyExtractor={(item) => `${item.type}-${item.id}`}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              tintColor="#fff"
            />
          }
          ListEmptyComponent={renderEmpty}
          contentContainerStyle={
            feedData.length ? undefined : styles.centerEmpty
          }
          onEndReachedThreshold={0.2}
          onEndReached={async () => {
            // run ONLY when online
            const { isInternetReachable } = await NetInfo.fetch();
            if (isInternetReachable && hasMoreData && !isLoadingMore) {
              setIsLoadingMore(true);
              await loadJokesData(); // your original paginator
            }
          }}
          ListFooterComponent={
            isLoadingMore && !isOffline ? (
              <ActivityIndicator color="#203E54" />
            ) : null
          }
        />

        {/* <FlatList
          ref={flatListRef}
          data={feedData} // Use combined feed data
          renderItem={renderFeedItem} // Use new render function
          keyExtractor={(item, index) => `${item.type}-${item.id}-${index}`}
          showsVerticalScrollIndicator={false}
          onEndReached={handleLoadMore}
          onEndReachedThreshold={0.1}
          ListFooterComponent={renderFooter}
          ListEmptyComponent={isLoading ? null : renderEmpty}
          contentContainerStyle={styles.listContent}
          refreshing={isLoading}
          refreshControl={
            <RefreshControl
              colors={["white"]}
              tintColor="white"
              refreshing={refreshing}
              onRefresh={onRefresh}
            />
          }
          removeClippedSubviews={true}
          initialNumToRender={8} // Increased to account for store section
          windowSize={5}
          maxToRenderPerBatch={5}
          updateCellsBatchingPeriod={50}
        /> */}
      </View>
      {isLoading && <CLoader />}
    </Background>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  centerEmpty: { flex: 1, justifyContent: "center", alignItems: "center" },
  // emptyText: { color: '#fff', fontSize: 18 },
  offlineBanner: {
    padding: 24,
    margin: 32,
    backgroundColor: "rgba(0,0,0,.6)",
    borderRadius: 12,
    alignItems: "center",
  },
  offlineTitle: {
    fontSize: 24,
    fontWeight: "700",
    color: "#203E54",
    marginTop: 20,
    marginBottom: 10,
  },
  offlineSub: {
    fontSize: 16,
    color: "#666",
    textAlign: "center",
    paddingHorizontal: 40,
    lineHeight: 24,
  },
  listContent: {
    paddingVertical: 10,
  },
  cardContainer: {
    marginVertical: 10,
    overflow: "hidden",
    backgroundColor: "#f8f9fa",
  },
  card: {
    minHeight: 500,
    justifyContent: "space-between",
  },
  cardContent: {
    flex: 1,
    justifyContent: "space-between",
    backgroundColor: "rgba(0, 0, 0, 0)",
  },
  dateContainer: {
    gap: 10,
    flexDirection: "row",
    alignSelf: "center",
    paddingVertical: 8,
    paddingHorizontal: 16,
    width: "100%",
    backgroundColor: BACKGROUND_COLOR,
  },
  imageLayer: {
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
    fontSize: 14,
    fontWeight: "700",
    color: "white",
  },
  dateText: {
    color: "#FFFFFF",
    fontWeight: "700",
    fontSize: 12,
  },
  jokeContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    minHeight: 150,
  },
  jokeText: {
    color: "#FFFFFF",
    fontSize: 50,
    fontFamily: "CaramelMilk",
    textAlign: "center",
    textShadowColor: "rgba(0, 0, 0, 0.75)",
    textShadowOffset: { width: 4, height: 4 },
    textShadowRadius: 4,
  },
  tapToRevealContainer: {
    marginTop: 20,
    paddingVertical: 8,
    paddingHorizontal: 16,
    borderRadius: 20,
    backgroundColor: "rgba(255, 255, 255, 0.2)",
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.3)",
  },
  tapToRevealText: {
    color: "#FFFFFF",
    fontSize: 14,
    fontWeight: "600",
    textAlign: "center",
    opacity: 0.8,
  },
  shopContainer: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 8,
    paddingHorizontal: 20,
    backgroundColor: "#f3b85a",
  },
  shopText: {
    color: "#FFFFFF",
    fontSize: 16,
    fontWeight: "600",
  },
  actionsContainer: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingTop: 20,
    paddingHorizontal: 20,
    backgroundColor: BACKGROUND_COLOR,
  },
  actionButton: {},
  footerLoader: {
    paddingVertical: 20,
    alignItems: "center",
  },
  initialLoader: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "rgba(255, 255, 255, 0.8)",
  },
  loadingText: {
    marginTop: 10,
    fontSize: 16,
    color: "#203E54",
    fontWeight: "600",
  },
  emptyContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingVertical: 50,
  },
  emptyText: {
    fontSize: 18,
    color: "#203E54",
    fontWeight: "600",
  },
  jokeScrollContainer: {
    flex: 1,
  },
  jokeScrollContent: {
    flexGrow: 1,
  },
  jokePage: {
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 20,
  },
  pageIndicatorContainer: {
    position: "absolute",
    top: "35%",
    left: "55%",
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
  // Store Section Styles
  storeSectionContainer: {
    marginVertical: 16,
    paddingVertical: 20,
    backgroundColor: BACKGROUND_COLOR,
  },
  storeSectionHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 20,
    marginBottom: 16,
  },
  storeSectionTitle: {
    fontSize: 20,
    fontWeight: "700",
    color: "white",
  },
  viewAllButton: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 6,
    paddingHorizontal: 12,
    backgroundColor: "rgba(255, 255, 255, 0.1)",
    borderRadius: 16,
  },
  viewAllText: {
    color: "white",
    fontSize: 14,
    fontWeight: "600",
    marginRight: 4,
  },
  storeListContent: {
    paddingHorizontal: 20,
  },
  storeItemContainer: {
    width: 140,
    height: 160,
    borderRadius: 12,
    overflow: "hidden",
  },
  storeItemContent: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: 12,
  },
  storeItemImage: {
    width: 80,
    height: 80,
    marginBottom: 8,
  },
  storeItemTitle: {
    fontSize: 12,
    fontWeight: "600",
    color: "white",
    textAlign: "center",
    lineHeight: 16,
  },
});

export default Home;
