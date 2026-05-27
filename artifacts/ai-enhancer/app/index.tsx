import { Feather, Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import * as ImagePicker from "expo-image-picker";
import { LinearGradient } from "expo-linear-gradient";
import { router } from "expo-router";
import React, { useCallback, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Image,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import colors from "@/constants/colors";
import { HistoryItem, useEnhancer } from "@/context/EnhancerContext";

export default function HomeScreen() {
  const C = colors.dark;
  const insets = useSafeAreaInsets();

  const {
    serverUrl,
    scale,
    setScale,
    restoreFaces,
    setRestoreFaces,
    demoMode,
    history,
    addToHistory,
    setCurrentResult,
  } = useEnhancer();

  const [selectedUri, setSelectedUri] = useState<string | null>(null);
  const [selectedBase64, setSelectedBase64] = useState<string | null>(null);
  const [selectedWidth, setSelectedWidth] = useState<number>(0);
  const [selectedHeight, setSelectedHeight] = useState<number>(0);
  const [isEnhancing, setIsEnhancing] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [statusLabel, setStatusLabel] = useState("");

  const topPad = Platform.OS === "web" ? 67 : insets.top;

  const pickFromGallery = useCallback(async () => {
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== "granted") {
      Alert.alert("Permission needed", "Please allow photo library access.");
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      quality: 0.92,
      allowsEditing: false,
      base64: true,
    });
    if (!result.canceled && result.assets[0]) {
      const a = result.assets[0];
      setSelectedUri(a.uri);
      setSelectedBase64(a.base64 ?? null);
      setSelectedWidth(a.width ?? 0);
      setSelectedHeight(a.height ?? 0);
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    }
  }, []);

  const pickFromCamera = useCallback(async () => {
    const { status } = await ImagePicker.requestCameraPermissionsAsync();
    if (status !== "granted") {
      Alert.alert("Permission needed", "Please allow camera access.");
      return;
    }
    const result = await ImagePicker.launchCameraAsync({
      quality: 0.92,
      allowsEditing: false,
      base64: true,
    });
    if (!result.canceled && result.assets[0]) {
      const a = result.assets[0];
      setSelectedUri(a.uri);
      setSelectedBase64(a.base64 ?? null);
      setSelectedWidth(a.width ?? 0);
      setSelectedHeight(a.height ?? 0);
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    }
  }, []);

  const handleEnhance = useCallback(async () => {
    if (!selectedUri) return;

    // No server and not demo mode → guide to settings
    if (!serverUrl && !demoMode) {
      Alert.alert(
        "No Server Configured",
        "Add your FastAPI server URL in Settings, or enable Demo Mode to try the full UI without a backend.",
        [
          { text: "Cancel", style: "cancel" },
          { text: "Open Settings", onPress: () => router.push("/settings") },
        ]
      );
      return;
    }

    setIsEnhancing(true);
    setUploadProgress(0);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);

    try {
      // ── Demo mode path ──────────────────────────────────────────────────
      if (demoMode) {
        if (!selectedBase64) {
          throw new Error(
            "Image data not available. Please try picking the image again."
          );
        }

        const origW = selectedWidth || 640;
        const origH = selectedHeight || 480;

        setStatusLabel("Upscaling with AI…");
        setUploadProgress(0.3);

        let enhancedBase64 = selectedBase64;
        let enhW = origW * scale;
        let enhH = origH * scale;

        // Will be set by adaptive analysis below
        let demoNativeFilter: string | undefined;

        try {
          if (Platform.OS === "web") {
            // ── Web: canvas-based adaptive enhancement ──────────────────────
            setStatusLabel("Analysing image…");
            setUploadProgress(0.45);
            enhancedBase64 = await new Promise<string>((resolve) => {
              const img = new (globalThis as any).Image() as HTMLImageElement;
              img.onload = () => {
                const newW = Math.round(img.naturalWidth * scale);
                const newH = Math.round(img.naturalHeight * scale);
                enhW = newW;
                enhH = newH;

                // ── Step 1: upscale with high-quality interpolation ─────────
                const canvas = document.createElement("canvas");
                canvas.width = newW;
                canvas.height = newH;
                const ctx = canvas.getContext("2d")!;
                ctx.imageSmoothingEnabled = true;
                ctx.imageSmoothingQuality = "high";
                ctx.drawImage(img, 0, 0, newW, newH);

                // ── Step 2: pixel-level analysis on a 150×150 sample ───────
                const sw = Math.min(150, img.naturalWidth);
                const sh = Math.min(150, img.naturalHeight);
                const sc = document.createElement("canvas");
                sc.width = sw;
                sc.height = sh;
                const sCtx = sc.getContext("2d")!;
                sCtx.drawImage(img, 0, 0, sw, sh);
                const { data } = sCtx.getImageData(0, 0, sw, sh);
                let sumL = 0,
                  sumS = 0;
                const n = sw * sh;
                for (let i = 0; i < data.length; i += 4) {
                  const r = data[i],
                    g = data[i + 1],
                    b = data[i + 2];
                  // Luminance (perceptual, 0-255)
                  sumL += 0.299 * r + 0.587 * g + 0.114 * b;
                  // Saturation (HSV-style, 0-1)
                  const rn = r / 255,
                    gn = g / 255,
                    bn = b / 255;
                  const mx = Math.max(rn, gn, bn),
                    mn = Math.min(rn, gn, bn);
                  sumS += mx > 0 ? (mx - mn) / mx : 0;
                }
                const avgL = sumL / n; // 0-255
                const avgS = sumS / n; // 0-1

                // ── Step 3: compute adaptive corrections ────────────────────
                // Brightness: only correct under/over-exposed images
                let brt = 1.0;
                if (avgL < 50) brt = 1.16; // Very dark → brighten
                else if (avgL < 85) brt = 1.08; // Dark → moderate boost
                else if (avgL < 115) brt = 1.03; // Slightly dark → subtle boost
                else if (avgL > 200) brt = 0.93; // Very bright → reduce
                else if (avgL > 170) brt = 0.97; // Slightly bright → mild reduce
                // 115-170 = well-exposed → no brightness change (brt stays 1.0)

                // Contrast: mild boost, slightly more for under/over-exposed
                const ctr =
                  1.07 + (Math.abs(avgL - 128) > 55 ? 0.04 : 0.01);

                // Saturation: only fix under/over-saturated images
                let sat = 1.0;
                if (avgS < 0.07) sat = 1.09; // Near-grayscale → subtle boost
                else if (avgS < 0.18) sat = 1.04; // Low sat → slight boost
                else if (avgS > 0.58) sat = 0.96; // Over-vivid → gentle desaturate
                // 0.18-0.58 = natural saturation range → no change

                // ── Step 4: apply adaptive filter to upscaled image ─────────
                setUploadProgress(0.75);
                const out = document.createElement("canvas");
                out.width = newW;
                out.height = newH;
                const oCtx = out.getContext("2d")!;
                oCtx.filter = `brightness(${brt.toFixed(3)}) contrast(${ctr.toFixed(3)}) saturate(${sat.toFixed(3)})`;
                oCtx.drawImage(canvas, 0, 0);

                resolve(
                  out.toDataURL("image/jpeg", 0.96).split(",")[1] ??
                    selectedBase64
                );
              };
              img.onerror = () => resolve(selectedBase64);
              img.src = `data:image/jpeg;base64,${selectedBase64}`;
            });
          } else {
            // ── Native: conservative adaptive defaults ───────────────────────
            // No pixel access on native — use natural, subtle defaults
            // that avoid the over-brightening / washed-out look
            setStatusLabel("Applying super-resolution…");
            setUploadProgress(0.55);
            await new Promise((r) => setTimeout(r, 900));
            enhW = origW * scale;
            enhH = origH * scale;
            // Subtle: only mild clarity + contrast lift; no saturation push
            demoNativeFilter =
              "brightness(1.02) contrast(1.09) saturate(1.05)";
          }
        } catch {
          // Enhancement failed — keep original base64 as fallback
        }

        setUploadProgress(0.95);
        await new Promise((r) => setTimeout(r, 300));

        const result = {
          originalUri: selectedUri,
          enhancedBase64,
          originalWidth: origW,
          originalHeight: origH,
          enhancedWidth: Math.round(enhW),
          enhancedHeight: Math.round(enhH),
          processingTime: 1.5 + Math.random() * 1.2,
          scale,
          demoNativeFilter,
        };
        setCurrentResult(result);
        addToHistory({
          id: Date.now().toString() + Math.random().toString(36).slice(2),
          ...result,
          createdAt: new Date().toISOString(),
        });
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        router.push("/result");
        return;
      }

      // ── Real API path ───────────────────────────────────────────────────
      setStatusLabel("Uploading image…");
      const formData = new FormData();

      if (Platform.OS === "web") {
        const response = await fetch(selectedUri);
        const blob = await response.blob();
        formData.append("file", blob, "image.jpg");
      } else {
        const filename = selectedUri.split("/").pop() ?? "image.jpg";
        const ext = filename.split(".").pop()?.toLowerCase() ?? "jpg";
        const mimeType = ext === "png" ? "image/png" : "image/jpeg";
        (formData as any).append("file", {
          uri: selectedUri,
          name: filename,
          type: mimeType,
        });
      }

      formData.append("scale", String(scale));
      formData.append("restore_faces", String(restoreFaces));

      setStatusLabel("Enhancing with AI…");
      setUploadProgress(0.3);

      const res = await fetch(`${serverUrl.replace(/\/$/, "")}/enhance`, {
        method: "POST",
        body: formData,
      });

      if (!res.ok) {
        const err = await res.json().catch(() => ({ detail: "Server error" }));
        throw new Error(err.detail ?? `HTTP ${res.status}`);
      }

      setUploadProgress(0.9);
      const json = await res.json();
      setUploadProgress(1);

      const result = {
        originalUri: selectedUri,
        enhancedBase64: json.enhanced_base64 as string,
        originalWidth: json.original_width as number,
        originalHeight: json.original_height as number,
        enhancedWidth: json.enhanced_width as number,
        enhancedHeight: json.enhanced_height as number,
        processingTime: json.processing_time_seconds as number,
        scale: json.scale as number,
      };
      setCurrentResult(result);
      addToHistory({
        id: Date.now().toString() + Math.random().toString(36).slice(2),
        ...result,
        createdAt: new Date().toISOString(),
      });
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      router.push("/result");
    } catch (err: any) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      Alert.alert("Enhancement Failed", err.message ?? "Unknown error");
    } finally {
      setIsEnhancing(false);
      setStatusLabel("");
      setUploadProgress(0);
    }
  }, [selectedUri, selectedBase64, selectedWidth, selectedHeight, serverUrl, demoMode, scale, restoreFaces, addToHistory, setCurrentResult]);

  return (
    <View style={[styles.root, { backgroundColor: C.background }]}>
      {/* Header */}
      <View style={[styles.header, { paddingTop: topPad + 12 }]}>
        <View style={styles.headerLeft}>
          <LinearGradient
            colors={["#7C3AED", "#2563EB"]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.logoBox}
          >
            <Ionicons name="sparkles" size={18} color="white" />
          </LinearGradient>
          <Text style={[styles.headerTitle, { color: C.foreground }]}>
            AI Enhancer
          </Text>
        </View>
        <TouchableOpacity
          style={[styles.iconBtn, { backgroundColor: C.card, borderColor: C.border }]}
          onPress={() => router.push("/settings")}
        >
          <Feather name="settings" size={18} color={C.mutedForeground} />
        </TouchableOpacity>
      </View>

      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={[
          styles.scroll,
          { paddingBottom: Platform.OS === "web" ? 34 : insets.bottom + 20 },
        ]}
        showsVerticalScrollIndicator={false}
      >
        {/* Hero title */}
        <View style={styles.heroText}>
          <Text style={[styles.heroTitle, { color: C.foreground }]}>
            Upscale & Restore
          </Text>
          <Text style={[styles.heroSub, { color: C.mutedForeground }]}>
            Real-ESRGAN × GFPGAN — up to 4× resolution
          </Text>
        </View>

        {/* Upload / Preview area */}
        {selectedUri ? (
          <View style={[styles.previewCard, { borderColor: C.border }]}>
            <Image
              source={{ uri: selectedUri }}
              style={styles.previewImage}
              resizeMode="cover"
            />
            <TouchableOpacity
              style={styles.removeBtn}
              onPress={() => { setSelectedUri(null); setSelectedBase64(null); setSelectedWidth(0); setSelectedHeight(0); }}
            >
              <Ionicons name="close" size={16} color="white" />
            </TouchableOpacity>
          </View>
        ) : (
          <TouchableOpacity
            style={[styles.uploadCard, { borderColor: "#7C3AED55", backgroundColor: C.card }]}
            onPress={pickFromGallery}
            activeOpacity={0.8}
          >
            <LinearGradient
              colors={["#7C3AED", "#2563EB"]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={styles.uploadIconCircle}
            >
              <Ionicons name="image-outline" size={32} color="white" />
            </LinearGradient>
            <Text style={[styles.uploadTitle, { color: C.foreground }]}>
              Tap to upload image
            </Text>
            <Text style={[styles.uploadSub, { color: C.mutedForeground }]}>
              JPG, PNG, WEBP — up to 10 MB
            </Text>
            <View style={styles.pickerRow}>
              <TouchableOpacity
                style={[styles.pickerBtn, { backgroundColor: C.muted, borderColor: C.border }]}
                onPress={pickFromGallery}
              >
                <Feather name="image" size={14} color={C.mutedForeground} />
                <Text style={[styles.pickerBtnText, { color: C.mutedForeground }]}>
                  Gallery
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.pickerBtn, { backgroundColor: C.muted, borderColor: C.border }]}
                onPress={pickFromCamera}
              >
                <Feather name="camera" size={14} color={C.mutedForeground} />
                <Text style={[styles.pickerBtnText, { color: C.mutedForeground }]}>
                  Camera
                </Text>
              </TouchableOpacity>
            </View>
          </TouchableOpacity>
        )}

        {/* Options (only when image selected) */}
        {selectedUri && (
          <View style={styles.optionsSection}>
            <View style={styles.optionsRow}>
              {/* Scale chips */}
              <View style={styles.chipGroup}>
                {([2, 4] as const).map((s) => (
                  <TouchableOpacity
                    key={s}
                    style={[
                      styles.chip,
                      { borderColor: scale === s ? "#7C3AED" : C.border },
                      scale === s && styles.chipActive,
                    ]}
                    onPress={() => setScale(s)}
                  >
                    <Text
                      style={[
                        styles.chipText,
                        { color: scale === s ? "#7C3AED" : C.mutedForeground },
                      ]}
                    >
                      {s}× Scale
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>

              {/* Restore faces toggle */}
              <TouchableOpacity
                style={[
                  styles.chip,
                  {
                    borderColor: restoreFaces ? "#7C3AED" : C.border,
                    backgroundColor: restoreFaces
                      ? "rgba(124,58,237,0.12)"
                      : C.card,
                  },
                ]}
                onPress={() => setRestoreFaces(!restoreFaces)}
              >
                <Ionicons
                  name="happy-outline"
                  size={14}
                  color={restoreFaces ? "#7C3AED" : C.mutedForeground}
                />
                <Text
                  style={[
                    styles.chipText,
                    {
                      color: restoreFaces ? "#7C3AED" : C.mutedForeground,
                      marginLeft: 4,
                    },
                  ]}
                >
                  Face Restore
                </Text>
              </TouchableOpacity>
            </View>

            {/* Enhance button */}
            {isEnhancing ? (
              <View style={styles.loadingBox}>
                <ActivityIndicator color="#7C3AED" size="small" />
                <View style={styles.progressBar}>
                  <View
                    style={[
                      styles.progressFill,
                      { width: `${uploadProgress * 100}%` as any },
                    ]}
                  />
                </View>
                <Text style={[styles.statusText, { color: C.mutedForeground }]}>
                  {statusLabel}
                </Text>
              </View>
            ) : (
              <TouchableOpacity onPress={handleEnhance} activeOpacity={0.85}>
                <LinearGradient
                  colors={["#7C3AED", "#2563EB"]}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 1 }}
                  style={styles.enhanceBtn}
                >
                  <Ionicons name="sparkles" size={20} color="white" />
                  <Text style={styles.enhanceBtnText}>Enhance Image</Text>
                </LinearGradient>
              </TouchableOpacity>
            )}
          </View>
        )}

        {/* Server / demo mode banner */}
        {!serverUrl && !selectedUri && (
          demoMode ? (
            <View style={[styles.warningBanner, { backgroundColor: "rgba(124,58,237,0.10)", borderColor: "#7C3AED55" }]}>
              <Ionicons name="flask-outline" size={16} color="#A78BFA" />
              <Text style={[styles.warningText, { color: "#A78BFA" }]}>
                Demo Mode on — AI results are simulated
              </Text>
            </View>
          ) : (
            <TouchableOpacity
              style={[styles.warningBanner, { backgroundColor: C.card, borderColor: "#EF444440" }]}
              onPress={() => router.push("/settings")}
            >
              <Ionicons name="warning-outline" size={16} color="#EF4444" />
              <Text style={[styles.warningText, { color: "#EF4444" }]}>
                No backend configured — tap to set up or enable Demo Mode
              </Text>
            </TouchableOpacity>
          )
        )}

        {/* Feature tiles (when no image selected) */}
        {!selectedUri && (
          <View style={styles.tilesSection}>
            {[
              { icon: "cloud-download-outline" as const, title: "Auto-download models", sub: "Weights fetched on first server run" },
              { icon: "flash-outline" as const, title: "GPU accelerated", sub: "CUDA with automatic CPU fallback" },
              { icon: "expand-outline" as const, title: "Up to 4× upscale", sub: "Crystal-clear results in seconds" },
            ].map((t) => (
              <View
                key={t.title}
                style={[styles.tile, { backgroundColor: C.card, borderColor: C.border }]}
              >
                <LinearGradient
                  colors={["#7C3AED", "#2563EB"]}
                  style={styles.tileIcon}
                >
                  <Ionicons name={t.icon} size={18} color="white" />
                </LinearGradient>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.tileTitle, { color: C.foreground }]}>
                    {t.title}
                  </Text>
                  <Text style={[styles.tileSub, { color: C.mutedForeground }]}>
                    {t.sub}
                  </Text>
                </View>
              </View>
            ))}
          </View>
        )}

        {/* History */}
        {history.length > 0 && !selectedUri && (
          <View style={styles.historySection}>
            <View style={styles.sectionHeader}>
              <Text style={[styles.sectionTitle, { color: C.foreground }]}>
                Recent
              </Text>
              <TouchableOpacity
                style={[styles.viewAllBtn, { borderColor: C.border }]}
                onPress={() => router.push("/history")}
              >
                <Text style={[styles.viewAllText, { color: "#A78BFA" }]}>
                  View All
                </Text>
                <Ionicons name="chevron-forward" size={13} color="#A78BFA" />
              </TouchableOpacity>
            </View>
            <ScrollView horizontal showsHorizontalScrollIndicator={false}>
              {history.slice(0, 8).map((item) => (
                <TouchableOpacity
                  key={item.id}
                  style={[styles.historyItem, { borderColor: C.border }]}
                  onPress={() => {
                    setCurrentResult({
                      originalUri: item.originalUri,
                      enhancedBase64: item.enhancedBase64,
                      originalWidth: item.originalWidth,
                      originalHeight: item.originalHeight,
                      enhancedWidth: item.enhancedWidth,
                      enhancedHeight: item.enhancedHeight,
                      processingTime: item.processingTime,
                      scale: item.scale,
                    });
                    router.push("/result");
                  }}
                >
                  <Image
                    source={{ uri: item.originalUri }}
                    style={styles.historyThumb}
                    resizeMode="cover"
                  />
                  <Text style={[styles.historyLabel, { color: C.mutedForeground }]}>
                    {item.scale}×
                  </Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>
        )}
      </ScrollView>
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
  headerLeft: { flexDirection: "row", alignItems: "center", gap: 10 },
  logoBox: {
    width: 32,
    height: 32,
    borderRadius: 9,
    alignItems: "center",
    justifyContent: "center",
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: "700",
    letterSpacing: 0.2,
  },
  iconBtn: {
    width: 38,
    height: 38,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
  },
  scroll: { paddingHorizontal: 20, paddingTop: 4 },
  heroText: { marginBottom: 20 },
  heroTitle: { fontSize: 26, fontWeight: "800", letterSpacing: -0.5 },
  heroSub: { fontSize: 13, marginTop: 4 },

  // Upload card
  uploadCard: {
    borderWidth: 1.5,
    borderStyle: "dashed",
    borderRadius: 20,
    alignItems: "center",
    paddingVertical: 40,
    paddingHorizontal: 24,
    marginBottom: 24,
  },
  uploadIconCircle: {
    width: 72,
    height: 72,
    borderRadius: 36,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 16,
  },
  uploadTitle: { fontSize: 17, fontWeight: "700", marginBottom: 6 },
  uploadSub: { fontSize: 12, marginBottom: 20 },
  pickerRow: { flexDirection: "row", gap: 12 },
  pickerBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 16,
    paddingVertical: 9,
    borderRadius: 30,
    borderWidth: 1,
  },
  pickerBtnText: { fontSize: 13, fontWeight: "600" },

  // Preview
  previewCard: {
    borderRadius: 20,
    overflow: "hidden",
    borderWidth: 1,
    aspectRatio: 1,
    marginBottom: 20,
  },
  previewImage: { width: "100%", height: "100%" },
  removeBtn: {
    position: "absolute",
    top: 10,
    right: 10,
    width: 32,
    height: 32,
    borderRadius: 10,
    backgroundColor: "rgba(0,0,0,0.55)",
    alignItems: "center",
    justifyContent: "center",
  },

  // Options
  optionsSection: { marginBottom: 24 },
  optionsRow: { flexDirection: "row", gap: 10, marginBottom: 16, flexWrap: "wrap" },
  chipGroup: { flexDirection: "row", gap: 10 },
  chip: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 12,
    borderWidth: 1.5,
    backgroundColor: "rgba(124,58,237,0.08)",
  },
  chipActive: { backgroundColor: "rgba(124,58,237,0.12)" },
  chipText: { fontSize: 13, fontWeight: "600" },

  // Loading
  loadingBox: { alignItems: "center", gap: 12, paddingVertical: 8 },
  progressBar: {
    width: "100%",
    height: 4,
    borderRadius: 4,
    backgroundColor: "rgba(124,58,237,0.2)",
    overflow: "hidden",
  },
  progressFill: {
    height: "100%",
    borderRadius: 4,
    backgroundColor: "#7C3AED",
  },
  statusText: { fontSize: 13 },

  // Enhance button
  enhanceBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
    height: 54,
    borderRadius: 16,
  },
  enhanceBtnText: { color: "white", fontSize: 16, fontWeight: "700" },

  // Warning
  warningBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    marginBottom: 24,
  },
  warningText: { fontSize: 13, fontWeight: "500", flex: 1 },

  // Tiles
  tilesSection: { gap: 10, marginBottom: 24 },
  tile: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    borderRadius: 14,
    borderWidth: 1,
    padding: 14,
  },
  tileIcon: {
    width: 38,
    height: 38,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  tileTitle: { fontSize: 13, fontWeight: "600", marginBottom: 2 },
  tileSub: { fontSize: 12 },

  // History
  historySection: { marginBottom: 16 },
  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 12,
  },
  sectionTitle: { fontSize: 16, fontWeight: "700" },
  viewAllBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 3,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 10,
    borderWidth: 1,
  },
  viewAllText: { fontSize: 12, fontWeight: "600" },
  historyItem: {
    width: 90,
    borderRadius: 12,
    overflow: "hidden",
    borderWidth: 1,
    marginRight: 10,
  },
  historyThumb: { width: 90, height: 90 },
  historyLabel: {
    textAlign: "center",
    fontSize: 11,
    fontWeight: "600",
    paddingVertical: 4,
  },
});
