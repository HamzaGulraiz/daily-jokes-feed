import React, { useState, useRef, useEffect, useCallback } from "react";
import {
  View,
  Text,
  FlatList,
  StyleSheet,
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
import moment from "moment";
import Background from "../../components/background";
import { BACKGROUND_COLOR, DB, STORAGE_KEYS } from "../../helper/constant";
import { useDispatch, useSelector } from "react-redux";
import {
  appendJokes,
  likeJoke,
  setJokes,
  setStore,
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

import headerIcon from "../../assets/person1.png"
import { RootState } from "~/store/store";
import { formatJokeDateWithMoment } from "~/helper/helper";

const Home = () => {
  const route = useRoute<any>();
  const router = useRouter();
  const dispatch = useDispatch();
  const navigation = useNavigation<any>();
  const { jokeList, user } = useSelector((state: RootState) => state.user);

  // State management
  const [storeData, setStoreData] = useState([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [hasMoreData, setHasMoreData] = useState(true);
  const [cardWidth, setCardWidth] = useState(300);
  const [currentPages, setCurrentPages] = useState<any>({});
  const [isOffline, setIsOffline] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  // Refs
  const flatListRef = useRef<any>(null);
  const lastDocRef = useRef<any>(null);
  const storeDataLoaded = useRef<any>(false);
  const initialLoadDone = useRef<any>(false);
  const PAGE_SIZE = 20;
  const db = FIREBASE_DB;

  // Network listener
  useEffect(() => {
    const unsubscribe = NetInfo.addEventListener((state) => {
      const connected = Boolean(state.isConnected);
      setIsOffline(!connected);
      if (connected && !initialLoadDone.current) {
        bootstrap();
      }
    });
    return unsubscribe;
  }, []);

  // Bootstrap only once
  useEffect(() => {
    if (!initialLoadDone.current) {
      bootstrap();
      initialLoadDone.current = true;
    }
  }, []);

  const bootstrap = async () => {
    if (isLoading || initialLoadDone.current) return;

    setIsLoading(true);

    try {
      const isOnline = !(await NetInfo.fetch()).isConnected === false;

      // Always load cached data first for immediate UI
      await loadCachedData();

      if (isOnline) {
        // Load fresh data in background
        await Promise.all([loadJokesFromFirestore(), loadStoreDataOnce()]);
      } else {
        // If offline and no jokes, handle gracefully
        if (!jokeList.length) {
          const cachedJokes = await getCachedJokes();
          if (cachedJokes.length) {
            dispatch(setJokes(cachedJokes));
          }
        }
      }
    } catch (error) {
      console.error("Bootstrap error:", error);
    } finally {
      setIsLoading(false);
    }
  };

  // Load cached data immediately
  const loadCachedData = async () => {
    try {
      const cachedJokes = await getCachedJokes();
      if (cachedJokes.length && !jokeList.length) {
        dispatch(setJokes(cachedJokes));
      }
    } catch (error) {
      console.log("Cache load error:", error);
    }
  };

  // Optimized jokes loading
  const loadJokesFromFirestore = async (isRefresh = false) => {
    try {
      const currentDate = moment().toDate();
      let jokesQuery = query(
        collection(db, DB.jokes),
        where("date", "<=", currentDate),
        orderBy("date", "desc"),
        limit(isRefresh ? 10 : PAGE_SIZE)
      );

      if (!isRefresh && lastDocRef.current) {
        jokesQuery = query(
          collection(db, DB.jokes),
          where("date", "<=", currentDate),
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

      if (isRefresh) {
        dispatch(setJokes(newJokes));
      } else {
        dispatch(appendJokes(newJokes));
      }

      // Cache the jokes
      await cacheJokes(isRefresh ? newJokes : [...jokeList, ...newJokes]);

      if (docs.length < PAGE_SIZE) {
        setHasMoreData(false);
      }
    } catch (error) {
      console.error("Error loading jokes from Firestore:", error);
      throw error;
    }
  };

  // Load store data only once
  const loadStoreDataOnce = async () => {
    if (storeDataLoaded.current) return;

    try {
      const cachedStore = await AsyncStorage.getItem(STORAGE_KEYS.STORE_DATA);
      if (cachedStore) {
        setStoreData(JSON.parse(cachedStore));
      }

      const snap = await getDocs(collection(db, DB.store));
      const items = snap.docs
        .map((d) => ({ id: d.id, ...d.data() }))
        .sort((a: any, b: any) => Number(a.sort) - Number(b.sort));

      setStoreData(items as any);
      await AsyncStorage.setItem(
        STORAGE_KEYS.STORE_DATA,
        JSON.stringify(items)
      );
      storeDataLoaded.current = true;
      dispatch(setStore(items as any))
    } catch (error) {
      console.log("Store data load error:", error);
    }
  };

  // Cache helpers
  const getCachedJokes = async () => {
    try {
      const cached = await AsyncStorage.getItem(STORAGE_KEYS.JOKES_DATA);
      return cached ? JSON.parse(cached) : [];
    } catch {
      return [];
    }
  };

  const cacheJokes = async (jokes: any) => {
    try {
      await AsyncStorage.setItem(
        STORAGE_KEYS.JOKES_DATA,
        JSON.stringify(jokes)
      );
    } catch (error) {
      console.log("Cache save error:", error);
    }
  };

  // Optimized like handler with batching
  const onPressLike = useCallback(
    async (joke: any) => {
      const liked = user.likedJokes.includes(joke.id);
      const newLiked = liked
        ? user.likedJokes.filter((i) => i !== joke.id)
        : [...user.likedJokes, joke.id];

      // Optimistic updates
      dispatch(liked ? unlikeJoke(joke.id) : likeJoke(joke.id));
      dispatch(
        updateJokeInList({
          jokeId: joke.id,
          updates: { likeCount: joke.likeCount + (liked ? -1 : 1) },
        })
      );

      const updatedUser = { ...user, likedJokes: newLiked };
      dispatch(setUser(updatedUser));

      // Cache immediately
      await AsyncStorage.setItem(
        STORAGE_KEYS.USER_DATA,
        JSON.stringify(updatedUser)
      );

      // Queue for sync
      await queueMutation({
        type: "like",
        jokeId: joke.id,
        change: liked ? -1 : 1,
        newLikedJokes: newLiked,
      });
    },
    [user, dispatch]
  );

  // Save handler
  const onPressSave = useCallback(
    async (joke: any) => {
      const saved = user.savedJokes.some((i) => i.id === joke.id);
      const newSaved = saved
        ? user.savedJokes.filter((i) => i.id !== joke.id)
        : [
          ...user.savedJokes,
          {
            id: joke.id,
            joke: joke.joke,
            date: formatJokeDateWithMoment(joke.date)
          },
        ];


      const updatedUser = { ...user, savedJokes: newSaved };
      dispatch(setUser(updatedUser));

      await AsyncStorage.setItem(
        STORAGE_KEYS.USER_DATA,
        JSON.stringify(updatedUser)
      );
      await queueMutation({ type: "save", savedJokes: newSaved });
    },
    [user, dispatch]
  );

  // Mutation queue
  const queueMutation = async (mutation: any) => {
    try {
      const queue = JSON.parse(
        (await AsyncStorage.getItem(STORAGE_KEYS.MUTATION_QUEUE)) || "[]"
      );
      queue.push({ ...mutation, ts: Date.now() });
      await AsyncStorage.setItem(
        STORAGE_KEYS.MUTATION_QUEUE,
        JSON.stringify(queue)
      );

      // Attempt immediate sync if online
      if (!(await NetInfo.fetch()).isInternetReachable) return;
      flushOfflineMutations();
    } catch (error) {
      console.log("Queue mutation error:", error);
    }
  };

  const flushOfflineMutations = async () => {
    try {
      const queue = JSON.parse(
        (await AsyncStorage.getItem(STORAGE_KEYS.MUTATION_QUEUE)) || "[]"
      );
      if (!queue.length) return;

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
    } catch (error) {
      console.log("Flush mutations error:", error);
    }
  };

  // Pull to refresh
  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    try {
      const online = !(await NetInfo.fetch()).isInternetReachable === false;
      if (online) {
        lastDocRef.current = null;
        await loadJokesFromFirestore(true);
      }
    } catch (error) {
      console.log("Refresh error:", error);
    } finally {
      setRefreshing(false);
    }
  }, []);

  // Load more jokes
  const loadMoreJokes = useCallback(async () => {
    if (isLoadingMore || !hasMoreData || isOffline) return;

    setIsLoadingMore(true);
    try {
      await loadJokesFromFirestore(false);
    } catch (error) {
      console.log("Load more error:", error);
    } finally {
      setIsLoadingMore(false);
    }
  }, [isLoadingMore, hasMoreData, isOffline]);

  // Create feed data
  const feedData = React.useMemo(() => {
    const combined: any = [];
    const jokes = jokeList || [];

    jokes.forEach((joke, idx) => {
      combined.push({ ...joke, type: "joke" });
      if ((idx + 1) % 4 === 0 && storeData.length) {
        combined.push({ id: `store-${idx}`, type: "store", storeData });
      }
    });
    return combined;
  }, [jokeList, storeData]);

  // Navigation effects
  useEffect(() => {
    if (route.params?.id) {
      const jokeIndex = feedData.findIndex(
        (item: any) => item.type === "joke" && item.id === route.params.id
      );
      if (jokeIndex !== -1 && flatListRef.current) {
        setTimeout(() => {
          flatListRef.current?.scrollToIndex({
            index: jokeIndex,
            animated: true,
          });
        }, 100);
      }
      navigation.setParams({ id: undefined });
    }
  }, [route.params?.id, feedData]);

  useEffect(() => {
    const unsubscribe = navigation.addListener("tabPress", () => {
      if (navigation.isFocused()) {
        flatListRef.current?.scrollToOffset({ offset: 0, animated: true });
      }
    });
    return unsubscribe;
  }, [navigation]);

  // Render methods
  const onPressShare = useCallback((jokeText: string) => {
    Share.share({
      message: jokeText,
      title: "Daily Dad Jokes - That's So Dad",
    });
  }, []);

  const handlePageChange = useCallback((jokeId: any, pageIndex: any) => {
    setCurrentPages((prev: any) => ({
      ...prev,
      [jokeId]: pageIndex,
    }));
  }, []);

  const renderEmpty = () =>
    isOffline && !jokeList.length ? (
      <OfflineBanner />
    ) : (
      <Text style={styles.emptyText}>No jokes available</Text>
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

  const renderStoreSection = ({ item }: any) => (
    <View style={styles.storeSectionContainer}>
      <View style={styles.storeSectionHeader}>
        <Text style={styles.storeSectionTitle}>Suggested products</Text>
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

  const renderStoreItem = ({ item }: any) => (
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

  // const renderJokeCard = React.memo(({ item, index }: any) => {
  //   if (!item.joke) return null;

  //   const jokeText = item.joke.replace(/\\n/g, "\n");
  //   const jokeParts = jokeText.split("?");
  //   const setup = jokeParts[0] + "?";
  //   const punchline = jokeParts.slice(1).join("?").trim();

  //   const isLiked = user.likedJokes.includes(item.id);
  //   const likeCount = item.likeCount || 0;
  //   const isSaved = user.savedJokes.some((joke) => joke.id === item.id);
  //   const currentPage: any = currentPages[item.id] || 0;

  //   return (
  //     <View style={styles.cardContainer}>
  //       <ImageBackground
  //         source={item.background ? { uri: item.background } : DOODLE[1]}
  //         resizeMode="contain"
  //         style={styles.card}
  //       >
  //         <View style={styles.dateContainer}>
  //           <View style={styles.imageLayer}>
  //             <Image
  //               resizeMode="contain"
  //               source={headerIcon}
  //               style={styles.iamge}
  //             />
  //           </View>
  //           <View>
  //             <View style={styles.headerRow}>
  //               <Text style={styles.title}>That's So Dad</Text>
  //               <SVG.verify width={18} height={18} fill="#000" />
  //             </View>
  //             <Text style={styles.dateText}>
  //               {moment(item.date).format("MMM DD, YYYY")}
  //             </Text>
  //           </View>
  //         </View>

  //         <View
  //           style={{ flex: 1 }}
  //           onLayout={(event) => {
  //             const { width } = event.nativeEvent.layout;
  //             setCardWidth(width);
  //           }}
  //         >
  //           <ScrollView
  //             horizontal
  //             pagingEnabled
  //             showsHorizontalScrollIndicator={false}
  //             style={styles.jokeScrollContainer}
  //             onMomentumScrollEnd={(event) => {
  //               const pageIndex = Math.round(
  //                 event.nativeEvent.contentOffset.x /
  //                 event.nativeEvent.layoutMeasurement.width
  //               );
  //               handlePageChange(item.id, pageIndex);
  //             }}
  //           >
  //             <View style={[styles.jokePage, { width: cardWidth }]}>
  //               <Text style={styles.jokeText}>{setup || jokeText}</Text>
  //             </View>

  //             {punchline && (
  //               <View style={[styles.jokePage, { width: cardWidth }]}>
  //                 <Text style={styles.jokeText}>{punchline}</Text>
  //               </View>
  //             )}
  //           </ScrollView>
  //         </View>

  //         <TouchableOpacity
  //           onPress={() => router.push("/storeScreen")}
  //           style={styles.shopContainer}
  //         >
  //           <Text style={styles.shopText}>Shop Now</Text>
  //           <Entypo name="chevron-right" size={24} color="white" />
  //         </TouchableOpacity>

  //         <View style={styles.actionsContainer}>
  //           {punchline && (
  //             <View style={styles.pageIndicatorContainer}>
  //               <View
  //                 style={[
  //                   styles.pageIndicator,
  //                   currentPage === 0
  //                     ? styles.pageIndicatorActive
  //                     : styles.pageIndicatorInactive,
  //                 ]}
  //               />
  //               <View
  //                 style={[
  //                   styles.pageIndicator,
  //                   currentPage === 1
  //                     ? styles.pageIndicatorActive
  //                     : styles.pageIndicatorInactive,
  //                 ]}
  //               />
  //             </View>
  //           )}

  //           <TouchableOpacity
  //             onPress={() => onPressLike(item)}
  //             style={styles.likeButton}
  //           >
  //             <Ionicons
  //               name={isLiked ? "heart" : "heart-outline"}
  //               size={28}
  //               color="white"
  //             />
  //             <Text style={styles.likeCount}>{likeCount}</Text>
  //           </TouchableOpacity>

  //           <View style={styles.actionButtonsRow}>
  //             <TouchableOpacity
  //               onPress={() => onPressSave(item)}
  //               style={styles.actionButton}
  //             >
  //               <Ionicons
  //                 name={isSaved ? "bookmark" : "bookmark-outline"}
  //                 size={28}
  //                 color="white"
  //               />
  //             </TouchableOpacity>
  //             <TouchableOpacity
  //               onPress={() => onPressShare(jokeText)}
  //               style={styles.actionButton}
  //             >
  //               <Feather name="send" size={28} color="white" />
  //             </TouchableOpacity>
  //           </View>
  //         </View>
  //       </ImageBackground>
  //     </View>
  //   );
  // });


  // const JokeCard = React.memo(({ item, index }: any) => {
  //   if (!item.joke) return null;

  //   const jokeText = item.joke.replace(/\\n/g, "\n");
  //   const jokeParts = jokeText.split("?");
  //   const setup = jokeParts[0] + "?";
  //   const punchline = jokeParts.slice(1).join("?").trim();

  //   const isLiked = user.likedJokes.includes(item.id);
  //   const likeCount = item.likeCount || 0;
  //   const isSaved = user.savedJokes.some((joke) => joke.id === item.id);
  //   const currentPage: any = currentPages[item.id] || 0;

  //   return (
  //     <View style={styles.cardContainer}>
  //       <ImageBackground
  //         source={item.background ? { uri: item.background } : DOODLE[1]}
  //         resizeMode="contain"
  //         style={styles.card}
  //       >
  //         <View style={styles.dateContainer}>
  //           <View style={styles.imageLayer}>
  //             <Image
  //               resizeMode="contain"
  //               source={headerIcon}
  //               style={styles.iamge}
  //             />
  //           </View>
  //           <View>
  //             <View style={styles.headerRow}>
  //               <Text style={styles.title}>That's So Dad</Text>
  //               <SVG.verify width={18} height={18} fill="#000" />
  //             </View>
  //             <Text style={styles.dateText}>
  //               {moment(item.date).format("MMM DD, YYYY")}
  //             </Text>
  //           </View>
  //         </View>

  //         <View
  //           style={{ flex: 1 }}
  //           onLayout={(event) => {
  //             const { width } = event.nativeEvent.layout;
  //             setCardWidth(width);
  //           }}
  //         >
  //           <ScrollView
  //             horizontal
  //             pagingEnabled
  //             showsHorizontalScrollIndicator={false}
  //             style={styles.jokeScrollContainer}
  //             onMomentumScrollEnd={(event) => {
  //               const pageIndex = Math.round(
  //                 event.nativeEvent.contentOffset.x /
  //                 event.nativeEvent.layoutMeasurement.width
  //               );
  //               handlePageChange(item.id, pageIndex);
  //             }}
  //           >
  //             <View style={[styles.jokePage, { width: cardWidth }]}>
  //               <Text style={styles.jokeText}>{setup || jokeText}</Text>
  //             </View>

  //             {punchline && (
  //               <View style={[styles.jokePage, { width: cardWidth }]}>
  //                 <Text style={styles.jokeText}>{punchline}</Text>
  //               </View>
  //             )}
  //           </ScrollView>
  //         </View>

  //         <TouchableOpacity
  //           onPress={() => router.push("/storeScreen")}
  //           style={styles.shopContainer}
  //         >
  //           <Text style={styles.shopText}>Shop Now</Text>
  //           <Entypo name="chevron-right" size={24} color="white" />
  //         </TouchableOpacity>

  //         <View style={styles.actionsContainer}>
  //           {punchline && (
  //             <View style={styles.pageIndicatorContainer}>
  //               <View
  //                 style={[
  //                   styles.pageIndicator,
  //                   currentPage === 0
  //                     ? styles.pageIndicatorActive
  //                     : styles.pageIndicatorInactive,
  //                 ]}
  //               />
  //               <View
  //                 style={[
  //                   styles.pageIndicator,
  //                   currentPage === 1
  //                     ? styles.pageIndicatorActive
  //                     : styles.pageIndicatorInactive,
  //                 ]}
  //               />
  //             </View>
  //           )}

  //           <TouchableOpacity
  //             onPress={() => onPressLike(item)}
  //             style={styles.likeButton}
  //           >
  //             <Ionicons
  //               name={isLiked ? "heart" : "heart-outline"}
  //               size={28}
  //               color="white"
  //             />
  //             <Text style={styles.likeCount}>{likeCount}</Text>
  //           </TouchableOpacity>

  //           <View style={styles.actionButtonsRow}>
  //             <TouchableOpacity
  //               onPress={() => onPressSave(item)}
  //               style={styles.actionButton}
  //             >
  //               <Ionicons
  //                 name={isSaved ? "bookmark" : "bookmark-outline"}
  //                 size={28}
  //                 color="white"
  //               />
  //             </TouchableOpacity>
  //             <TouchableOpacity
  //               onPress={() => onPressShare(jokeText)}
  //               style={styles.actionButton}
  //             >
  //               <Feather name="send" size={28} color="white" />
  //             </TouchableOpacity>
  //           </View>
  //         </View>
  //       </ImageBackground>
  //     </View>
  //   );
  // });

  const renderJokeCard = ({ item, index }: any) => {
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
    return (
      <View key={index} style={styles.cardContainer}>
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

  return (
    <Background swipeAbleScreens>
      <View style={styles.container}>
        {isLoading && !jokeList.length ? (
          <CLoader />
        ) : (
          <FlatList
            ref={flatListRef}
            data={feedData}
            renderItem={({ item, index }: any) => {
              // if (item.type === "joke") return <JokeCard item={item} index={index} />;
              if (item.type === "joke") return renderJokeCard({ item, index }) as any;
              if (item.type === "store")
                return renderStoreSection({ item, index }) as any;
              return null as any;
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
            onEndReached={loadMoreJokes}
            ListFooterComponent={
              isLoadingMore && !isOffline ? (
                <ActivityIndicator
                  color="#203E54"
                  style={{ paddingVertical: 20 }}
                />
              ) : null
            }
            removeClippedSubviews={true}
            maxToRenderPerBatch={10}
            initialNumToRender={5}
            windowSize={10}
            getItemLayout={(data, index) => ({
              length: 500,
              offset: 500 * index,
              index,
            })}
          />
        )}
      </View>
    </Background>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  centerEmpty: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  emptyText: {
    color: "#fff",
    fontSize: 18,
  },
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
  cardContainer: {
    marginVertical: 10,
    overflow: "hidden",
    backgroundColor: "#f8f9fa",
  },
  card: {
    minHeight: 500,
    justifyContent: "space-between",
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
    backgroundColor: "#2f3a66",
  },
  iamge: {
    height: 30,
    width: 30,
  },
  headerRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginTop: 4,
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
  jokeText: {
    color: "#FFFFFF",
    fontSize: 50,
    fontFamily: "CaramelMilk",
    textAlign: "center",
    width: "100%",
    paddingHorizontal: 10,
    paddingVertical: 15,
    textShadowColor: "rgba(0, 0, 0, 0.75)",
    textShadowOffset: { width: 4, height: 4 },
    textShadowRadius: 4,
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
  likeButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  likeCount: {
    fontSize: 20,
    color: "white",
  },
  actionButtonsRow: {
    gap: 20,
    flexDirection: "row",
    alignItems: "center",
  },
  actionButton: {},
  jokeScrollContainer: {
    flex: 1,

  },
  jokePage: {
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 10,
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

