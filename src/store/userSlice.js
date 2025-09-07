import { createSlice } from "@reduxjs/toolkit";

const initialState = {
  user: {
    deviceId: null,
    likedJokes: [],
    savedJokes: [],
    notificationTime: "1 pm",
    fcmToken: null,
    timeZone: null,
  },
  jokeList: [],
  lastDoc: null,
};

const userSlice = createSlice({
  name: "user",
  initialState,
  reducers: {
    setUser: (state, action) => {
      state.user = { ...state.user, ...action.payload };
    },

    likeJoke: (state, action) => {
      const jokeId = action.payload;
      if (!state.user.likedJokes.includes(jokeId)) {
        state.user.likedJokes.push(jokeId);
      }
    },

    unlikeJoke: (state, action) => {
      const jokeId = action.payload;
      state.user.likedJokes = state.user.likedJokes.filter(
        (id) => id !== jokeId
      );
    },

    // Updated saveJoke to handle full joke objects
    saveJoke: (state, action) => {
      const jokeData = action.payload;

      // Handle both old format (just ID) and new format (full object)
      if (typeof jokeData === "string") {
        // Backward compatibility - just ID
        const jokeId = jokeData;
        if (
          !state.user.savedJokes.some(
            (joke) => (typeof joke === "string" ? joke : joke.id) === jokeId
          )
        ) {
          state.user.savedJokes.push(jokeId);
        }
      } else {
        // New format - full joke object
        if (
          !state.user.savedJokes.some(
            (joke) =>
              (typeof joke === "string" ? joke : joke.id) === jokeData.id
          )
        ) {
          state.user.savedJokes.push(jokeData);
        }
      }
    },

    unsaveJoke: (state, action) => {
      const jokeId = action.payload;
      state.user.savedJokes = state.user.savedJokes.filter(
        (joke) => (typeof joke === "string" ? joke : joke.id) !== jokeId
      );
    },

    setNotificationTime: (state, action) => {
      state.user.notificationTime = action.payload;
    },

    setJokes: (state, action) => {
      state.jokeList = action.payload;
    },

    appendJokes: (state, action) => {
      // Prevent duplicates
      const newOnes = action.payload.filter(
        (j) => !state.jokeList.some((old) => old.id === j.id)
      );
      state.jokeList = [...state.jokeList, ...newOnes];
    },

    setLastDoc: (state, action) => {
      state.lastDoc = action.payload;
    },

    // Helper action to update joke properties in the list
    updateJokeInList: (state, action) => {
      const { jokeId, updates } = action.payload;
      const jokeIndex = state.jokeList.findIndex((joke) => joke.id === jokeId);
      if (jokeIndex !== -1) {
        state.jokeList[jokeIndex] = {
          ...state.jokeList[jokeIndex],
          ...updates,
        };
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
} = userSlice.actions;

export default userSlice.reducer;
