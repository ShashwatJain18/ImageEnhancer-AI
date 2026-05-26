import { Feather, Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { LinearGradient } from "expo-linear-gradient";
import { router } from "expo-router";
import React, { useState } from "react";
import {
  Alert,
  Image,
  Platform,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import BeforeAfterSlider from "@/components/BeforeAfterSlider";
import colors from "@/constants/colors";
import { useEnhancer } from "@/context/EnhancerContext";

// ─────────────────────────────────────────────────────────────
// ZoomView — pinch / pan / double-tap comparison
// ─────────────────────────────────────────────────────────────
function ZoomView({
  beforeUri,
  afterUri,
  afterEnhanced = false,
}: {
  beforeUri: string;
  afterUri: string;
  afterEnhanced?: boolean;
}) {
  const C = colors.dark;
  const scale = useSharedValue(1);
  const savedScale = useSharedValue(1);
  const tx = useSharedValue(0);
  const ty = useSharedValue(0);
  const savedTx = useSharedValue(0);
  const savedTy = useSharedValue(0);

  const pinch = Gesture.Pinch()
    .onUpdate((e) => {
      scale.value = Math.max(1, savedScale.value * e.scale);
    })
    .onEnd(() => {
      if (scale.value < 1.05) {
        scale.value = withSpring(1, { damping: 22 });
        tx.value = withSpring(0, { damping: 22 });
        ty.value = withSpring(0, { damping: 22 });
        savedScale.value = 1;
        savedTx.value = 0;
        savedTy.value = 0;
      } else {
        savedScale.value = scale.value;
      }
    });

  const pan = Gesture.Pan()
    .onUpdate((e) => {
      tx.value = savedTx.value + e.translationX;
      ty.value = savedTy.value + e.translationY;
    })
    .onEnd(() => {
      savedTx.value = tx.value;
      savedTy.value = ty.value;
    });

  const doubleTap = Gesture.Tap()
    .numberOfTaps(2)
    .onEnd(() => {
      if (scale.value > 1.05) {
        scale.value = withSpring(1, { damping: 22 });
        tx.value = withSpring(0, { damping: 22 });
        ty.value = withSpring(0, { damping: 22 });
        savedScale.value = 1;
        savedTx.value = 0;
        savedTy.value = 0;
      } else {
        scale.value = withSpring(2.8, { damping: 22 });
        savedScale.value = 2.8;
      }
    });

  const gesture = Gesture.Exclusive(doubleTap, Gesture.Simultaneous(pinch, pan));

  const animStyle = useAnimatedStyle(() => ({
    transform: [
      { translateX: tx.value },
      { translateY: ty.value },
      { scale: scale.value },
    ],
  }));

  return (
    <GestureDetector gesture={gesture}>
      <View style={zoomStyles.root}>
        <Animated.View style={[zoomStyles.row, animStyle]}>
          <View style={zoomStyles.side}>
            <Image source={{ uri: beforeUri }} style={zoomStyles.img} resizeMode="cover" />
            <View style={[zoomStyles.tag, { backgroundColor: "rgba(0,0,0,0.55)" }]}>
              <Text style={zoomStyles.tagText}>BEFORE</Text>
            </View>
          </View>
          <View style={[zoomStyles.divider, { backgroundColor: C.border }]} />
          <View style={zoomStyles.side}>
            <Image
              source={{ uri: afterUri }}
              style={[
                zoomStyles.img,
                afterEnhanced
                  ? ({ filter: "brightness(1.1) contrast(1.2) saturate(1.28)" } as any)
                  : null,
              ]}
              resizeMode="cover"
            />
            <View style={[zoomStyles.tag, { backgroundColor: "rgba(124,58,237,0.82)" }]}>
              <Text style={zoomStyles.tagText}>AFTER</Text>
            </View>
          </View>
        </Animated.View>
        <View style={zoomStyles.hintRow} pointerEvents="none">
          <View style={zoomStyles.hintPill}>
            <Ionicons name="search-outline" size={11} color="white" />
            <Text style={zoomStyles.hintText}>Pinch to zoom · double-tap resets</Text>
          </View>
        </View>
      </View>
    </GestureDetector>
  );
}

const zoomStyles = StyleSheet.create({
  root: { flex: 1, overflow: "hidden", borderRadius: 16 },
  row: { flex: 1, flexDirection: "row" },
  side: { flex: 1, overflow: "hidden" },
  img: { width: "100%", height: "100%" },
  divider: { width: 2 },
  tag: {
    position: "absolute",
    bottom: 10,
    left: 8,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
  tagText: { color: "white", fontSize: 10, fontWeight: "700", letterSpacing: 0.8 },
  hintRow: {
    position: "absolute",
    top: 10,
    left: 0,
    right: 0,
    alignItems: "center",
  },
  hintPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: "rgba(0,0,0,0.5)",
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 20,
  },
  hintText: { color: "white", fontSize: 11 },
});

// ─────────────────────────────────────────────────────────────
// Native helpers — require() inside functions so web never loads them
// Both save and share write to cache first, then open the system
// share sheet (avoids MediaLibrary AUDIO permission issues in Expo Go)
// ─────────────────────────────────────────────────────────────
async function writeCacheFile(base64: string): Promise<string> {
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  const FileSystem = require("expo-file-system");
  const uri = (FileSystem.cacheDirectory ?? "") + `enhanced_${Date.now()}.png`;
  await FileSystem.writeAsStringAsync(uri, base64, { encoding: "base64" });
  return uri;
}

async function saveToLibrary(base64: string): Promise<void> {
  const uri = await writeCacheFile(base64);
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  const Sharing = require("expo-sharing");
  const available = await Sharing.isAvailableAsync();
  if (available) {
    await Sharing.shareAsync(uri, {
      mimeType: "image/png",
      dialogTitle: "Save Enhanced Image",
    });
  } else {
    throw new Error("Sharing is not available on this device.");
  }
}

async function shareFile(base64: string): Promise<void> {
  const uri = await writeCacheFile(base64);
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  const Sharing = require("expo-sharing");
  const available = await Sharing.isAvailableAsync();
  if (available) {
    await Sharing.shareAsync(uri, { mimeType: "image/png" });
  } else {
    throw new Error("Sharing is not available on this device.");
  }
}

// ─────────────────────────────────────────────────────────────
// Result screen
// ─────────────────────────────────────────────────────────────
export default function ResultScreen() {
  const C = colors.dark;
  const insets = useSafeAreaInsets();
  const { currentResult, demoMode } = useEnhancer();
  const topPad = Platform.OS === "web" ? 67 : insets.top;
  const bottomPad = Platform.OS === "web" ? 34 : insets.bottom;
  const [viewMode, setViewMode] = useState<"compare" | "zoom">("compare");

  if (!currentResult) {
    return (
      <View style={[styles.root, { backgroundColor: C.background, paddingTop: topPad + 12 }]}>
        <Text style={[styles.emptyText, { color: C.mutedForeground }]}>
          No result to display.
        </Text>
        <TouchableOpacity style={styles.backBtn} onPress={() => router.back()}>
          <Text style={{ color: "#7C3AED", fontWeight: "600" }}>Go Back</Text>
        </TouchableOpacity>
      </View>
    );
  }

  const {
    originalUri,
    enhancedBase64,
    originalWidth,
    originalHeight,
    enhancedWidth,
    enhancedHeight,
    processingTime,
    scale,
  } = currentResult;

  const afterUri = `data:image/png;base64,${enhancedBase64}`;

  const handleDownload = async () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    try {
      if (Platform.OS === "web") {
        const link = document.createElement("a");
        link.href = afterUri;
        link.download = `enhanced_${Date.now()}.png`;
        link.click();
      } else {
        await saveToLibrary(enhancedBase64);
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        Alert.alert("Saved!", "Enhanced image saved to your photo library.");
      }
    } catch (e: any) {
      Alert.alert("Save Failed", e.message ?? "Could not save image.");
    }
  };

  const handleShare = async () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    try {
      if (Platform.OS === "web") {
        if (navigator.share) {
          const res = await fetch(afterUri);
          const blob = await res.blob();
          await navigator.share({
            files: [new File([blob], "enhanced.png", { type: "image/png" })],
            title: "AI Enhanced Image",
          });
        } else {
          const link = document.createElement("a");
          link.href = afterUri;
          link.download = `enhanced_${Date.now()}.png`;
          link.click();
        }
      } else {
        await shareFile(enhancedBase64);
      }
    } catch (e: any) {
      if (!(e instanceof Error && e.message === "AbortError")) {
        Alert.alert("Share Failed", e.message ?? "Could not share image.");
      }
    }
  };

  const stats = [
    { label: "Original", value: `${originalWidth}×${originalHeight}`, icon: "image-outline" as const, highlight: false },
    { label: "Enhanced", value: `${enhancedWidth}×${enhancedHeight}`, icon: "sparkles" as const, highlight: true },
    { label: "Time", value: `${processingTime.toFixed(1)}s`, icon: "timer-outline" as const, highlight: false },
    { label: "Scale", value: `${scale}×`, icon: "expand-outline" as const, highlight: false },
  ];

  return (
    <View style={[styles.root, { backgroundColor: C.background }]}>
      {/* Header */}
      <View style={[styles.header, { paddingTop: topPad + 12 }]}>
        <TouchableOpacity
          style={[styles.iconBtn, { backgroundColor: C.card, borderColor: C.border }]}
          onPress={() => router.back()}
        >
          <Ionicons name="chevron-back" size={20} color={C.foreground} />
        </TouchableOpacity>
        <Text style={[styles.headerTitle, { color: C.foreground }]}>
          {demoMode ? "Result (Demo)" : "Result"}
        </Text>
        <TouchableOpacity
          style={[styles.iconBtn, { backgroundColor: C.card, borderColor: C.border }]}
          onPress={handleShare}
        >
          <Feather name="share" size={18} color={C.mutedForeground} />
        </TouchableOpacity>
      </View>

      {/* Mode toggle: Compare / Zoom */}
      <View style={[styles.modeToggle, { backgroundColor: C.card, borderColor: C.border }]}>
        {(["compare", "zoom"] as const).map((mode) => (
          <TouchableOpacity
            key={mode}
            style={[styles.modeBtn, viewMode === mode && styles.modeBtnActive]}
            onPress={() => setViewMode(mode)}
          >
            {viewMode === mode && (
              <LinearGradient
                colors={["#7C3AED", "#2563EB"]}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 0 }}
                style={StyleSheet.absoluteFill}
              />
            )}
            <Ionicons
              name={mode === "compare" ? "git-compare-outline" : "search-outline"}
              size={14}
              color={viewMode === mode ? "white" : C.mutedForeground}
            />
            <Text style={[styles.modeBtnText, { color: viewMode === mode ? "white" : C.mutedForeground }]}>
              {mode === "compare" ? "Compare" : "Zoom"}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {/* Main view */}
      <View style={styles.viewContainer}>
        {viewMode === "compare" ? (
          <BeforeAfterSlider
            beforeUri={originalUri}
            afterBase64={enhancedBase64}
            afterEnhanced={demoMode}
          />
        ) : (
          <ZoomView
            beforeUri={originalUri}
            afterUri={afterUri}
            afterEnhanced={demoMode}
          />
        )}
      </View>

      {/* Hint */}
      <Text style={[styles.hint, { color: C.mutedForeground }]}>
        {viewMode === "compare" ? "← Drag to compare →" : "Pinch to zoom · double-tap resets"}
      </Text>

      {/* Stats */}
      <View style={[styles.statsRow, { backgroundColor: C.card, borderColor: C.border }]}>
        {stats.map((s, i) => (
          <React.Fragment key={s.label}>
            <View style={styles.statItem}>
              <Ionicons name={s.icon} size={14} color={s.highlight ? "#7C3AED" : C.mutedForeground} />
              <Text style={[styles.statValue, { color: s.highlight ? "#7C3AED" : C.foreground }]}>
                {s.value}
              </Text>
              <Text style={[styles.statLabel, { color: C.mutedForeground }]}>{s.label}</Text>
            </View>
            {i < stats.length - 1 && (
              <View style={[styles.statDivider, { backgroundColor: C.border }]} />
            )}
          </React.Fragment>
        ))}
      </View>

      {/* Actions */}
      <View style={[styles.actions, { paddingBottom: bottomPad + 16 }]}>
        <TouchableOpacity
          style={[styles.outlineBtn, { borderColor: C.border, backgroundColor: C.card }]}
          onPress={handleDownload}
          activeOpacity={0.8}
        >
          <Feather name="download" size={18} color={C.foreground} />
          <Text style={[styles.outlineBtnText, { color: C.foreground }]}>Save</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.gradientBtnWrapper} onPress={handleShare} activeOpacity={0.85}>
          <LinearGradient
            colors={["#7C3AED", "#2563EB"]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.gradientBtn}
          >
            <Feather name="share-2" size={18} color="white" />
            <Text style={styles.gradientBtnText}>Share</Text>
          </LinearGradient>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingBottom: 10,
  },
  headerTitle: { fontSize: 17, fontWeight: "700" },
  iconBtn: {
    width: 38,
    height: 38,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
  },
  modeToggle: {
    flexDirection: "row",
    marginHorizontal: 16,
    borderRadius: 12,
    borderWidth: 1,
    overflow: "hidden",
    marginBottom: 10,
  },
  modeBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingVertical: 9,
    overflow: "hidden",
    borderRadius: 11,
  },
  modeBtnActive: {},
  modeBtnText: { fontSize: 13, fontWeight: "600" },
  viewContainer: {
    flex: 1,
    marginHorizontal: 16,
    marginBottom: 8,
    borderRadius: 16,
    overflow: "hidden",
  },
  hint: { textAlign: "center", fontSize: 12, marginBottom: 10 },
  statsRow: {
    flexDirection: "row",
    alignItems: "center",
    marginHorizontal: 16,
    borderRadius: 16,
    borderWidth: 1,
    padding: 14,
    marginBottom: 10,
  },
  statItem: { flex: 1, alignItems: "center", gap: 3 },
  statValue: { fontSize: 13, fontWeight: "700" },
  statLabel: { fontSize: 11 },
  statDivider: { width: 1, height: 32 },
  actions: { flexDirection: "row", gap: 12, paddingHorizontal: 16, paddingTop: 4 },
  outlineBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    height: 52,
    borderRadius: 16,
    borderWidth: 1.5,
  },
  outlineBtnText: { fontSize: 15, fontWeight: "600" },
  gradientBtnWrapper: { flex: 1 },
  gradientBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    height: 52,
    borderRadius: 16,
  },
  gradientBtnText: { color: "white", fontSize: 15, fontWeight: "700" },
  emptyText: { textAlign: "center", fontSize: 16, marginTop: 40 },
  backBtn: { alignSelf: "center", marginTop: 16, padding: 12 },
});
