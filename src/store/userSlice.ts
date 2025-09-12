import { createSlice, PayloadAction } from "@reduxjs/toolkit";
import { Joke, SavedJoke, STORE, UserState } from "~/@types/global";

const initialState: UserState = {
  user: {
    deviceId: null,
    likedJokes: [],
    savedJokes: [],
    notificationTime: "1 pm",
    fcmToken: null,
    timeZone: null,
  },
  jokeList: [],
  storeList: [],
  lastDoc: null,
};
const userSlice = createSlice({
  name: "user",
  initialState,
  reducers: {
    setUser: (
      state,
      { payload }: PayloadAction<Partial<UserState["user"]>>
    ) => {
      state.user = { ...state.user, ...payload };
    },

    likeJoke: (state, { payload: jokeId }: PayloadAction<string>) => {
      if (!state.user.likedJokes.includes(jokeId)) {
        state.user.likedJokes.push(jokeId);
      }
    },

    unlikeJoke: (state, { payload: jokeId }: PayloadAction<string>) => {
      state.user.likedJokes = state.user.likedJokes.filter(
        (id) => id !== jokeId
      );
    },

    /* ---------- unified saveJoke ---------- */
    saveJoke: (state, { payload }: PayloadAction<string | SavedJoke>) => {
      // normalise to SavedJoke
      const toSave: SavedJoke =
        typeof payload === "string"
          ? { id: payload, joke: "", date: 0 as any } // fallback for old ids
          : payload;

      const exists = state.user.savedJokes.some((j) => j.id === toSave.id);
      if (!exists) state.user.savedJokes.push(toSave);
    },

    unsaveJoke: (state, { payload: jokeId }: PayloadAction<string>) => {
      state.user.savedJokes = state.user.savedJokes.filter(
        (j) => j.id !== jokeId
      );
    },

    setNotificationTime: (state, { payload }: PayloadAction<string>) => {
      state.user.notificationTime = payload;
    },

    setJokes: (state, { payload }: PayloadAction<Joke[]>) => {
      state.jokeList = payload;
    },
    setStore: (state, { payload }: PayloadAction<STORE[]>) => {
      state.storeList = payload;
    },

    appendJokes: (state, { payload }: PayloadAction<Joke[]>) => {
      const existing = new Set(state.jokeList.map((j) => j.id));
      const newOnes = payload.filter((j) => !existing.has(j.id));
      state.jokeList.push(...newOnes);
    },

    setLastDoc: (state, { payload }: PayloadAction<UserState["lastDoc"]>) => {
      state.lastDoc = payload;
    },

    updateJokeInList: (
      state,
      { payload }: PayloadAction<{ jokeId: string; updates: Partial<Joke> }>
    ) => {
      const idx = state.jokeList.findIndex((j) => j.id === payload.jokeId);
      if (idx !== -1) {
        state.jokeList[idx] = { ...state.jokeList[idx], ...payload.updates };
      }
    },
  },
});
export const {
  setUser,
  likeJoke,
  unlikeJoke,
  saveJoke,
  unsaveJoke,
  setNotificationTime,
  setJokes,
  appendJokes,
  setLastDoc,
  updateJokeInList,
  setStore,
} = userSlice.actions;
export default userSlice.reducer;

// import { createSlice } from "@reduxjs/toolkit";

// const initialState = {
//   user: {
//     deviceId: null,
//     likedJokes: [],
//     savedJokes: [],
//     notificationTime: "1 pm",
//     fcmToken: null,
//     timeZone: null,
//   },
//   jokeList: [],
//   lastDoc: null,
// };

// const userSlice = createSlice({
//   name: "user",
//   initialState,
//   reducers: {
//     setUser: (state, action) => {
//       state.user = { ...state.user, ...action.payload };
//     },

//     likeJoke: (state, action) => {
//       const jokeId = action.payload;
//       if (!state.user.likedJokes.includes(jokeId)) {
//         state.user.likedJokes.push(jokeId);
//       }
//     },

//     unlikeJoke: (state, action) => {
//       const jokeId = action.payload;
//       state.user.likedJokes = state.user.likedJokes.filter(
//         (id) => id !== jokeId
//       );
//     },

//     // Updated saveJoke to handle full joke objects
//     saveJoke: (state, action) => {
//       const jokeData = action.payload;

//       // Handle both old format (just ID) and new format (full object)
//       if (typeof jokeData === "string") {
//         // Backward compatibility - just ID
//         const jokeId = jokeData;
//         if (
//           !state.user.savedJokes.some(
//             (joke) => (typeof joke === "string" ? joke : joke.id) === jokeId
//           )
//         ) {
//           state.user.savedJokes.push(jokeId);
//         }
//       } else {
//         // New format - full joke object
//         if (
//           !state.user.savedJokes.some(
//             (joke) =>
//               (typeof joke === "string" ? joke : joke.id) === jokeData.id
//           )
//         ) {
//           state.user.savedJokes.push(jokeData);
//         }
//       }
//     },

//     unsaveJoke: (state, action) => {
//       const jokeId = action.payload;
//       state.user.savedJokes = state.user.savedJokes.filter(
//         (joke) => (typeof joke === "string" ? joke : joke.id) !== jokeId
//       );
//     },

//     setNotificationTime: (state, action) => {
//       state.user.notificationTime = action.payload;
//     },

//     setJokes: (state, action) => {
//       state.jokeList = action.payload;
//     },

//     appendJokes: (state, action) => {
//       // Prevent duplicates
//       const newOnes = action.payload.filter(
//         (j) => !state.jokeList.some((old) => old.id === j.id)
//       );
//       state.jokeList = [...state.jokeList, ...newOnes];
//     },

//     setLastDoc: (state, action) => {
//       state.lastDoc = action.payload;
//     },

//     // Helper action to update joke properties in the list
//     updateJokeInList: (state, action) => {
//       const { jokeId, updates } = action.payload;
//       const jokeIndex = state.jokeList.findIndex((joke) => joke.id === jokeId);
//       if (jokeIndex !== -1) {
//         state.jokeList[jokeIndex] = {
//           ...state.jokeList[jokeIndex],
//           ...updates,
//         };
//       }
//     },
//   },
// });

// export const {
//   setUser,
//   likeJoke,
//   unlikeJoke,
//   saveJoke,
//   unsaveJoke,
//   setNotificationTime,
//   setJokes,
//   appendJokes,
//   setLastDoc,
//   updateJokeInList,
// } = userSlice.actions;

// export default userSlice.reducer;
