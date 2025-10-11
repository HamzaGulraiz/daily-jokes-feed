import { StyleSheet, Text, TouchableOpacity, Platform } from 'react-native'
import React from 'react'
import DatePicker from 'react-native-date-picker'
import { Entypo } from '@expo/vector-icons'


const parseTime = (time12h: string) => {
    const [hour, modifier] = time12h.split(' ');   // "10 am" -> ["10","am"]
    const h = parseInt(hour, 10) % 12 + (modifier.toLowerCase() === 'pm' ? 12 : 0);
    const d = new Date();
    d.setHours(h, 0, 0, 0);                        // zero-out minutes/seconds
    return d;
};


const TimeBottomSheet = ({
    notifyTime,
    setNotifyTime,
    datePick,
    setDatePick,
    isSettings,
    suppliedTime
}: {
    notifyTime: string,
    setNotifyTime: (time: string) => void,
    datePick: boolean,
    setDatePick: (date: boolean) => void
    isSettings?: boolean
    suppliedTime: string
}) => {
    const initialDate = suppliedTime ? parseTime(suppliedTime) : new Date();
    return (
        <>
            <TouchableOpacity style={{
                flexDirection: "row",
                alignItems: "center",
                justifyContent: "space-between",
                width: isSettings ? 70 : 100,
                marginTop: 10,
                paddingHorizontal: isSettings ? 12 : 15,
                borderRadius: 15,
                paddingVertical: isSettings ? 3 : 4,
                backgroundColor: 'white'
            }} onPress={() => { setDatePick(true) }}>
                <Text style={{
                    fontSize: isSettings ? 12 : 14,
                    fontWeight: '600',
                    color: 'black'
                }}>{notifyTime}</Text>
                <Entypo name="chevron-down" size={20} color="gray" />
            </TouchableOpacity>
            <DatePicker
                modal
                open={datePick}
                date={initialDate}
                mode="time"
                onConfirm={(date) => {
                    setDatePick(false);
                    const timeString = date.toLocaleTimeString([], {
                        hour: 'numeric',   // 10, 2 …
                        hour12: true       // am / pm
                    });
                    setNotifyTime(timeString);
                }}
                onCancel={() => {
                    setDatePick(false);
                }}
                style={styles.datePicker}
                theme={Platform.OS === 'ios' ? 'light' : 'auto'}
                title="Select Time"
                confirmText="Done"
                cancelText="Cancel"
            />
        </>
    )
}

export default TimeBottomSheet

const styles = StyleSheet.create({
    datePicker: {
        backgroundColor: 'transparent',
    },
})