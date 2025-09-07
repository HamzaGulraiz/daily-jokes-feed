import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  Linking,
  Image,
} from "react-native";
import { collection, getDocs } from "firebase/firestore";
import { FIREBASE_DB } from "../../../firebaseConfig";
import Background from "../../components/background";
import LogoHeader from "../../components/logoHeader";
import Header from "../../components/header";
import CLoader from "../../components/CLoader";
import { DB } from "../../helper/constant";
import { hasInternetConnection } from "../../helper/helper";
import { useFocusEffect } from "expo-router";
import NetInfo from "@react-native-community/netinfo";

function StoreScreen() {
  const [storeData, setStoreData] = useState([]);
  const [isLoader, setIsLoader] = useState(false);

  const lastFetch = useRef(0); // timestamp of last successful fetch

  const canFetch = () => {
    const now = Date.now();
    if (now - lastFetch.current < 5000) return false; // 5 s cool-down
    lastFetch.current = now;
    return true;
  };

  const getStorage = async () => {
    if (!canFetch()) return; // respect cool-down
    const isOnline = await hasInternetConnection();
    if (!isOnline) return;

    setIsLoader(true);
    const snap = await getDocs(collection(FIREBASE_DB, DB.store));
    const sorted = snap.docs
      .map((d) => ({ id: d.id, ...d.data() }))
      .sort((a, b) => Number(a.sort) - Number(b.sort));
    setStoreData(sorted);
    setIsLoader(false);
  };

  /* ---- auto-load on focus / back-online ---- */
  useFocusEffect(
    useCallback(() => {
      getStorage();
      const unsub = NetInfo.addEventListener((state) => {
        if (state.isInternetReachable) getStorage();
      });
      return () => unsub();
    }, [])
  );

  useEffect(() => {
    getStorage();
  }, []);

  // const getStorage = async () => {
  //   const isOnline = await hasInternetConnection();
  //   if (!isOnline) return;
  //   setIsLoader(true);
  //   const querySnapshot = await getDocs(collection(FIREBASE_DB, DB.store));
  //   const docs = querySnapshot.docs;
  //   const storeData = docs.map((doc) => {
  //     return { id: doc.id, ...doc.data() };
  //   });
  //   // Sort the storeData array based on the 'sort' field, converting it to a number for comparison
  //   const sortedStoreData = storeData.sort((a, b) => {
  //     return Number(a.sort) - Number(b.sort);
  //   });

  //   // Set the sorted data
  //   setStoreData(sortedStoreData);
  //   setIsLoader(false);
  // };

  const renderItem = ({ item, index }) => {
    return (
      <View
        style={[
          styles.flatListContainer,
          {
            backgroundColor: item.background,
            width: "48%", // Set fixed width for 2 columns
            marginBottom: 10,
          },
        ]}
      >
        <View style={styles.cardContent}>
          <View style={styles.imageContainer}>
            <Image source={{ uri: item.image }} style={styles.imageStyle} />
          </View>
        </View>
        <TouchableOpacity
          onPress={() => Linking.openURL(item.url)}
          style={styles.buttonStyle}
        >
          <Text
            numberOfLines={1}
            ellipsizeMode="tail"
            style={styles.footerText}
          >
            {item.title}
          </Text>
        </TouchableOpacity>
      </View>
    );
  };

  return (
    <Background swipeAbleScreens>
      <LogoHeader />
      <Header title="That's So Dad Store" />
      <View style={styles.cotainer}>
        <FlatList
          data={storeData}
          keyExtractor={(item) => item.id}
          numColumns={2}
          renderItem={renderItem}
          showVerticalScrollIndicator={false}
          contentContainerStyle={styles.contentContainerStyle}
          columnWrapperStyle={styles.columnWrapper}
        />
        <TouchableOpacity
          onPress={() => Linking.openURL("https://thatissodad.com/")}
          style={styles.headerBottomConatiner}
        >
          <Text
            style={{
              alignSelf: "center",
              fontWeight: "800",
              fontSize: 16,
              color: "#FFFFFF",
            }}
          >
            {"Visit our Website"}
          </Text>
        </TouchableOpacity>
        {isLoader && <CLoader />}
      </View>
    </Background>
  );
}

export default StoreScreen;

const styles = StyleSheet.create({
  cotainer: {
    flex: 1,
  },
  headerBottomConatiner: {
    height: 50,
    width: "90%",
    margin: 22,
    backgroundColor: "#BF5E3B",
    borderCurve: "continuous",
    borderRadius: 22,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
  },
  flatListContainer: {
    backgroundColor: "#00000095",
    borderRadius: 10,
    justifyContent: "center",
    alignItems: "center",
    minHeight: 200,
  },
  imageStyle: {
    width: 120,
    height: 120,
    resizeMode: "contain",
  },
  buttonStyle: {
    width: "100%",
    backgroundColor: "#BF5E3B",
    paddingVertical: 8,
    borderBottomRightRadius: 10,
    borderBottomLeftRadius: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  buttonText: {
    color: "#FFFFFF",
    fontSize: 14,
    fontWeight: "800",
  },
  rowContainer: {
    paddingHorizontal: 4,
    alignSelf: "center",
    flex: 1,
    width: "50%",
  },
  contentContainerStyle: {
    paddingVertical: 15,
    paddingHorizontal: 22,
  },
  columnWrapper: {
    justifyContent: "space-between",
  },
  cardContent: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingVertical: 15,
    width: "100%",
  },
  imageContainer: {
    width: 120,
    height: 120,
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 15,
  },
  footerContainer: {
    width: "100%",
    paddingHorizontal: 15,
    marginTop: 15,
  },
  footerText: {
    textAlign: "center",
    fontSize: 12,
    fontWeight: "800",
    color: "#FFFFFF",
    lineHeight: 16,
  },
});
