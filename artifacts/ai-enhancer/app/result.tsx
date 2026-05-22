import { Feather, Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { LinearGradient } from "expo-linear-gradient";
import { router } from "expo-router";
import React from "react";
import {
  Alert,
  Platform,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import BeforeAfterSlider from "@/components/BeforeAfterSlider";
import colors from "@/constants/colors";
import { useEnhancer } from "@/context/EnhancerContext";

export default function ResultScreen() {
  const C = colors.dark;
  const insets = useSafeAreaInsets();
  const { currentResult } = useEnhancer();
  const topPad = Platform.OS === "web" ? 67 : insets.top;
  const bottomPad = Platform.OS === "web" ? 34 : insets.bottom;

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

  const handleDownload = async () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);

    if (Platform.OS === "web") {
      const link = document.createElement("a");
      link.href = `data:image/png;base64,${enhancedBase64}`;
      link.download = `enhanced_${Date.now()}.png`;
      link.click();
      return;
    }

    // Native: save to camera roll
    try {
      const { default: FileSystem } = await import("expo-file-system");
      const { default: MediaLibrary } = await import("expo-media-library");
      const { status } = await MediaLibrary.requestPermissionsAsync();
      if (status !== "granted") {
        Alert.alert("Permission needed", "Please allow media library access.");
        return;
      }
      const fileUri = `${FileSystem.cacheDirectory}enhanced_${Date.now()}.png`;
      await FileSystem.writeAsStringAsync(fileUri, enhancedBase64, {
        encoding: FileSystem.EncodingType.Base64,
      });
      await MediaLibrary.saveToLibraryAsync(fileUri);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      Alert.alert("Saved!", "Enhanced image saved to your photo library.");
    } catch (e: any) {
      Alert.alert("Error", e.message ?? "Could not save image.");
    }
  };

  const handleShare = async () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);

    if (Platform.OS === "web") {
      if (navigator.share) {
        try {
          const blob = await (
            await fetch(`data:image/png;base64,${enhancedBase64}`)
          ).blob();
          await navigator.share({
            files: [new File([blob], "enhanced.png", { type: "image/png" })],
            title: "AI Enhanced Image",
          });
        } catch {}
      } else {
        Alert.alert("Not supported", "Web sharing is not available in this browser.");
      }
      return;
    }

    try {
      const { default: FileSystem } = await import("expo-file-system");
      const { default: Sharing } = await import("expo-sharing");
      const fileUri = `${FileSystem.cacheDirectory}enhanced_${Date.now()}.png`;
      await FileSystem.writeAsStringAsync(fileUri, enhancedBase64, {
        encoding: FileSystem.EncodingType.Base64,
      });
      await Sharing.shareAsync(fileUri, { mimeType: "image/png" });
    } catch (e: any) {
      Alert.alert("Error", e.message ?? "Could not share image.");
    }
  };

  const stats = [
    {
      label: "Original",
      value: `${originalWidth}×${originalHeight}`,
      icon: "image-outline" as const,
      highlight: false,
    },
    {
      label: "Enhanced",
      value: `${enhancedWidth}×${enhancedHeight}`,
      icon: "sparkles" as const,
      highlight: true,
    },
    {
      label: "Time",
      value: `${processingTime.toFixed(1)}s`,
      icon: "timer-outline" as const,
      highlight: false,
    },
    {
      label: "Scale",
      value: `${scale}×`,
      icon: "expand-outline" as const,
      highlight: false,
    },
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
        <Text style={[styles.headerTitle, { color: C.foreground }]}>Result</Text>
        <TouchableOpacity
          style={[styles.iconBtn, { backgroundColor: C.card, borderColor: C.border }]}
          onPress={handleShare}
        >
          <Feather name="share" size={18} color={C.mutedForeground} />
        </TouchableOpacity>
      </View>

      {/* Before / After slider */}
      <View style={styles.sliderContainer}>
        <BeforeAfterSlider
          beforeUri={originalUri}
          afterBase64={enhancedBase64}
        />
      </View>

      {/* Drag hint */}
      <Text style={[styles.hint, { color: C.mutedForeground }]}>
        ← Drag to compare →
      </Text>

      {/* Stats row */}
      <View
        style={[styles.statsRow, { backgroundColor: C.card, borderColor: C.border }]}
      >
        {stats.map((s, i) => (
          <React.Fragment key={s.label}>
            <View style={styles.statItem}>
              <Ionicons
                name={s.icon}
                size={14}
                color={s.highlight ? "#7C3AED" : C.mutedForeground}
              />
              <Text
                style={[
                  styles.statValue,
                  { color: s.highlight ? "#7C3AED" : C.foreground },
                ]}
              >
                {s.value}
              </Text>
              <Text style={[styles.statLabel, { color: C.mutedForeground }]}>
                {s.label}
              </Text>
            </View>
            {i < stats.length - 1 && (
              <View
                style={[styles.statDivider, { backgroundColor: C.border }]}
              />
            )}
          </React.Fragment>
        ))}
      </View>

      {/* Action buttons */}
      <View
        style={[
          styles.actions,
          { paddingBottom: bottomPad + 16 },
        ]}
      >
        <TouchableOpacity
          style={[
            styles.outlineBtn,
            { borderColor: C.border, backgroundColor: C.card },
          ]}
          onPress={handleDownload}
          activeOpacity={0.8}
        >
          <Feather name="download" size={18} color={C.foreground} />
          <Text style={[styles.outlineBtnText, { color: C.foreground }]}>
            Save
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.gradientBtnWrapper}
          onPress={handleShare}
          activeOpacity={0.85}
        >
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
    paddingBottom: 12,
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
  sliderContainer: {
    flex: 1,
    marginHorizontal: 16,
    marginBottom: 8,
    borderRadius: 16,
    overflow: "hidden",
  },
  hint: {
    textAlign: "center",
    fontSize: 12,
    marginBottom: 12,
  },
  statsRow: {
    flexDirection: "row",
    alignItems: "center",
    marginHorizontal: 16,
    borderRadius: 16,
    borderWidth: 1,
    padding: 14,
    marginBottom: 12,
  },
  statItem: { flex: 1, alignItems: "center", gap: 3 },
  statValue: { fontSize: 13, fontWeight: "700" },
  statLabel: { fontSize: 11 },
  statDivider: { width: 1, height: 32 },
  actions: {
    flexDirection: "row",
    gap: 12,
    paddingHorizontal: 16,
    paddingTop: 4,
  },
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
