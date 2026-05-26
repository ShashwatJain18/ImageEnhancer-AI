import { Feather } from "@expo/vector-icons";
import React, { useRef, useState } from "react";
import {
  Image,
  PanResponder,
  StyleSheet,
  Text,
  View,
} from "react-native";

interface BeforeAfterSliderProps {
  beforeUri: string;
  afterBase64: string;
  /** Apply visual enhancement filter to the after image (demo mode) */
  afterEnhanced?: boolean;
}

export default function BeforeAfterSlider({
  beforeUri,
  afterBase64,
  afterEnhanced = false,
}: BeforeAfterSliderProps) {
  const [divider, setDivider] = useState(0.5);
  const containerWidth = useRef(0);
  const startDivider = useRef(0.5);

  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderGrant: () => {
        startDivider.current = divider;
      },
      onPanResponderMove: (_, gs) => {
        if (containerWidth.current === 0) return;
        const delta = gs.dx / containerWidth.current;
        setDivider(
          Math.max(0.04, Math.min(0.96, startDivider.current + delta))
        );
      },
    })
  ).current;

  const afterUri = `data:image/png;base64,${afterBase64}`;

  return (
    <View
      style={styles.container}
      onLayout={(e) => {
        containerWidth.current = e.nativeEvent.layout.width;
      }}
      {...panResponder.panHandlers}
    >
      {/* BEFORE — full width */}
      <Image source={{ uri: beforeUri }} style={StyleSheet.absoluteFill} resizeMode="cover" />

      {/* AFTER — clipped to left of divider */}
      <View
        style={[
          styles.afterClip,
          { width: `${divider * 100}%` as any },
        ]}
      >
        <Image
          source={{ uri: afterUri }}
          style={[
            styles.afterImage,
            { width: containerWidth.current || 400 },
            afterEnhanced
              ? ({ filter: "brightness(1.1) contrast(1.2) saturate(1.28)" } as any)
              : null,
          ]}
          resizeMode="cover"
        />
      </View>

      {/* Divider line */}
      <View
        style={[styles.dividerLine, { left: `${divider * 100}%` as any }]}
      />

      {/* Handle */}
      <View
        style={[
          styles.handleWrapper,
          { left: `${divider * 100}%` as any, transform: [{ translateX: -22 }] },
        ]}
      >
        <View style={styles.handle}>
          <Feather name="chevron-left" size={14} color="#111" />
          <Feather name="chevron-right" size={14} color="#111" />
        </View>
      </View>

      {/* Labels */}
      <View style={[styles.label, styles.labelLeft]}>
        <Text style={styles.labelText}>BEFORE</Text>
      </View>
      <View style={[styles.label, styles.labelRight, styles.labelAfter]}>
        <Text style={styles.labelText}>AFTER</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    overflow: "hidden",
    borderRadius: 16,
  },
  afterClip: {
    ...StyleSheet.absoluteFillObject,
    overflow: "hidden",
  },
  afterImage: {
    height: "100%",
  },
  dividerLine: {
    position: "absolute",
    top: 0,
    bottom: 0,
    width: 2,
    backgroundColor: "rgba(255,255,255,0.9)",
    marginLeft: -1,
  },
  handleWrapper: {
    position: "absolute",
    top: 0,
    bottom: 0,
    width: 44,
    alignItems: "center",
    justifyContent: "center",
  },
  handle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: "white",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 6,
  },
  label: {
    position: "absolute",
    top: 12,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
  },
  labelLeft: {
    left: 12,
    backgroundColor: "rgba(0,0,0,0.55)",
  },
  labelRight: {
    right: 12,
  },
  labelAfter: {
    backgroundColor: "rgba(124,58,237,0.85)",
  },
  labelText: {
    color: "white",
    fontSize: 11,
    fontWeight: "700",
    letterSpacing: 1,
  },
});
