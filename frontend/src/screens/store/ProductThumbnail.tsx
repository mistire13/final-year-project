import React, { useEffect, useState } from "react";
import { Image, StyleProp, View, ViewStyle } from "react-native";
import { Package } from "phosphor-react-native/src/icons/Package";

export function ProductThumbnail({
  uri,
  style,
  iconSize = 28,
}: {
  uri?: string | null;
  style?: StyleProp<ViewStyle>;
  iconSize?: number;
}) {
  const cleanUri = typeof uri === "string" ? uri.trim() : "";
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [cleanUri]);

  if (cleanUri && !failed) {
    return (
      <View
        style={[
          {
            backgroundColor: "#F5F2E8",
            overflow: "hidden",
          },
          style,
        ]}
      >
        <Image
          source={{ uri: cleanUri }}
          style={{ width: "100%", height: "100%" }}
          resizeMode="cover"
          onError={() => setFailed(true)}
        />
      </View>
    );
  }

  return (
    <View
      style={[
        {
          backgroundColor: "#F5F2E8",
          borderWidth: 1,
          borderColor: "#E8E2D2",
          alignItems: "center",
          justifyContent: "center",
        },
        style,
      ]}
    >
      <Package size={iconSize} color="#8D95A2" />
    </View>
  );
}

