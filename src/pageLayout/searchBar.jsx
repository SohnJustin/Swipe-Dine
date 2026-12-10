import React, { useState } from "react";
import { View } from "react-native";
import { GooglePlacesAutocomplete } from "react-native-google-places-autocomplete";
import { GOOGLE_PLACES_API_KEY } from "@env";
import { Entypo, Ionicons } from "@expo/vector-icons";

export default function SearchBar({ cityHandler }) {
  const [input, setInput] = useState("");

  return (
    <View style={{ marginTop: 15, flexDirection: "row" }}>
      <GooglePlacesAutocomplete
        placeholder="Enter a city. . ."
        query={{
          key: GOOGLE_PLACES_API_KEY,
          language: "en",
          types: "(cities)",
        }}
        onPress={(data, details = null) => {
          console.log("Selected data:", data);
          if (data && data.description) {
            // HomeScreen's effect on `city` fetches restaurants for the
            // new city via the seeded provider — no second fetch here.
            // (Previously this also fired a Yelp request and discarded the
            // result; that duplicate call is gone with the Yelp provider.)
            cityHandler(data.description);
          } else {
            console.error("No description available in selected data");
          }
        }}
        onFail={(error) => console.error(error)}
        styles={{
          textInput: {
            backgroundColor: "#eee",
            borderRadius: 20,
            fontWeight: "700",
            marginTop: 7,
          },
          textInputContainer: {
            backgroundColor: "#eee",
            borderRadius: 50,
            flexDirection: "row",
            alignItems: "center",
            marginRight: 10,
          },
        }}
        renderLeftButton={() => (
          <View style={{ marginLeft: 10 }}>
            <Ionicons name="location-sharp" size={24} />
          </View>
        )}
        renderRightButton={() => (
          <View
            style={{
              flexDirection: "row",
              marginRight: 8,
              backgroundColor: "white",
              padding: 9,
              borderRadius: 40,
              alignItems: "center",
            }}
          >
            <Entypo name="magnifying-glass" />
          </View>
        )}
      />
    </View>
  );
}
