import { ViewStyle } from "react-native";
import { FirebaseFirestoreTypes } from "@react-native-firebase/firestore";

////USER SLICE
interface Joke {
  id: string;
  joke: string;
  background: string;
  date: FirebaseFirestoreTypes.Timestamp; // from '@react-native-firebase/firestore'
  likeCount?: number;
}
interface STORE {
  id: string;
  background: string;
  image: string;
  sort: string;
  title: string;
  url: string;
}
interface SavedJoke extends Pick<Joke, "id" | "joke" | "date"> {}
interface User {
  deviceId: string | null;
  likedJokes: string[]; // only IDs
  savedJokes: SavedJoke[]; // full objects
  notificationTime: string;
  fcmToken: string | null;
  timeZone: string | null;
}
interface UserState {
  user: User;
  jokeList: Joke[];
  storeList: STORE[];
  lastDoc: FirebaseFirestoreTypes.DocumentSnapshot | null;
}

///TIMEPICKER
interface ITimerPickerProps {
  selectedTime: string;
  onTimeSelect: (value: string) => void;
  style?: ViewStyle;
  isSettings?: boolean;
}
