import { AntDesign } from "@expo/vector-icons";
import React from "react";
import { StyleSheet } from "react-native";
import { Dropdown } from "react-native-element-dropdown";
import { timeArr } from "../helper/constant";

const TimePicker = ({ selectedTime, onTimeSelect, style, isSettings }) => {
  return (
    <Dropdown
      style={[
        styles.dropdown,
        { paddingHorizontal: isSettings ? 14 : 10 },
        style,
      ]}
      containerStyle={{
        ...styles.containerStyle,
        fontSize: isSettings ? 10 : 16,
      }}
      placeholderStyle={{
        ...styles.placeholderStyle,
        fontSize: isSettings ? 10 : 16,
      }}
      selectedTextStyle={{
        ...styles.selectedTextStyle,
        fontSize: isSettings ? 10 : 16,
      }}
      activeColor={"#d6d6d6"}
      data={timeArr}
      maxHeight={200}
      labelField="value"
      valueField="label"
      placeholder={selectedTime}
      value={selectedTime}
      onChange={(item) => {
        onTimeSelect(item.value);
      }}
    />
  );
};

export default TimePicker;

const styles = StyleSheet.create({
  dropdown: {
    marginTop: 8,
    height: 30,
    width: 90,
    backgroundColor: "white",
    borderRadius: 15,
  },
  containerStyle: {
    borderRadius: 15,
    backgroundColor: "white",
    color: "black",
    fontWeight: "600",
    overflow: "hidden",
  },
  placeholderStyle: {
    color: "black",
    fontWeight: "600",
  },
  selectedTextStyle: {
    color: "black",
    fontWeight: "700",
  },
  icon: {
    height: 30,
    width: 30,
  },
});
