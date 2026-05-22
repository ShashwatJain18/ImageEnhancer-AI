import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import React, { useState } from "react";
import {
  Alert,
  Platform,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import colors from "@/constants/colors";
import { useEnhancer } from "@/context/EnhancerContext";

export default function SettingsScreen() {
  const C = colors.dark;
  const insets = useSafeAreaInsets();
  const topPad = Platform.OS === "web" ? 67 : insets.top;
  const bottomPad = Platform.OS === "web" ? 34 : insets.bottom;

  const {
    serverUrl,
    setServerUrl,
    scale,
    setScale,
    restoreFaces,
    setRestoreFaces,
    demoMode,
    setDemoMode,
    clearHistory,
  } = useEnhancer();

  const [urlInput, setUrlInput] = useState(serverUrl);
  const [testing, setTesting] = useState(false);

  const testConnection = async () => {
    const url = urlInput.trim();
    if (!url) {
      Alert.alert("Empty URL", "Please enter a server URL first.");
      return;
    }
    setTesting(true);
    try {
      const res = await fetch(`${url.replace(/\/$/, "")}/health`, {
        signal: AbortSignal.timeout(8000),
      });
      if (res.ok) {
        const json = await res.json();
        Alert.alert(
          "Connected ✓",
          `Server is healthy.\nModels loaded: ${json.models_loaded ? "Yes" : "No"}`
        );
      } else {
        Alert.alert("Connection Failed", `Server returned HTTP ${res.status}`);
      }
    } catch (e: any) {
      Alert.alert("Cannot Reach Server", e.message ?? "Check your server URL and network.");
    } finally {
      setTesting(false);
    }
  };

  const saveUrl = async () => {
    await setServerUrl(urlInput.trim());
    Alert.alert("Saved", "Server URL updated.");
  };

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
        <Text style={[styles.headerTitle, { color: C.foreground }]}>Settings</Text>
        <View style={{ width: 38 }} />
      </View>

      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={[styles.scroll, { paddingBottom: bottomPad + 24 }]}
        showsVerticalScrollIndicator={false}
      >
        {/* Backend Server */}
        <Text style={[styles.sectionHeader, { color: C.mutedForeground }]}>
          BACKEND SERVER
        </Text>
        <View style={[styles.card, { backgroundColor: C.card, borderColor: C.border }]}>
          <Text style={[styles.inputLabel, { color: C.mutedForeground }]}>
            API Base URL
          </Text>
          <TextInput
            style={[styles.input, { color: C.foreground, borderColor: C.border, backgroundColor: C.muted }]}
            value={urlInput}
            onChangeText={setUrlInput}
            placeholder="http://192.168.x.x:8000"
            placeholderTextColor={C.mutedForeground}
            autoCapitalize="none"
            autoCorrect={false}
            keyboardType="url"
          />
          <Text style={[styles.inputHint, { color: C.mutedForeground }]}>
            Use your computer's LAN IP so Expo Go can reach it (e.g. 192.168.1.x:8000).
            Emulator: 10.0.2.2:8000
          </Text>
          <View style={styles.btnRow}>
            <TouchableOpacity
              style={[styles.outlineBtn, { borderColor: C.border }]}
              onPress={testConnection}
              disabled={testing}
            >
              <Ionicons
                name={testing ? "sync-outline" : "wifi-outline"}
                size={15}
                color={C.mutedForeground}
              />
              <Text style={[styles.outlineBtnText, { color: C.mutedForeground }]}>
                {testing ? "Testing…" : "Test"}
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.fillBtn, { backgroundColor: "#7C3AED" }]}
              onPress={saveUrl}
            >
              <Ionicons name="save-outline" size={15} color="white" />
              <Text style={styles.fillBtnText}>Save</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Demo Mode */}
        <Text style={[styles.sectionHeader, { color: C.mutedForeground }]}>
          DEMO MODE
        </Text>
        <View style={[styles.card, { backgroundColor: C.card, borderColor: C.border }]}>
          <View style={styles.row}>
            <View style={styles.rowLeft}>
              <Ionicons name="flask-outline" size={18} color="#7C3AED" />
              <View>
                <Text style={[styles.rowTitle, { color: C.foreground }]}>
                  Demo Mode
                </Text>
                <Text style={[styles.rowSub, { color: C.mutedForeground }]}>
                  Try the full UI without a backend server
                </Text>
              </View>
            </View>
            <Switch
              value={demoMode}
              onValueChange={setDemoMode}
              trackColor={{ false: C.border, true: "rgba(124,58,237,0.4)" }}
              thumbColor={demoMode ? "#7C3AED" : C.mutedForeground}
            />
          </View>
          {demoMode && (
            <View style={[styles.demoNote, { backgroundColor: "rgba(124,58,237,0.08)", borderColor: "#7C3AED33" }]}>
              <Ionicons name="information-circle-outline" size={14} color="#A78BFA" />
              <Text style={[styles.demoNoteText, { color: "#A78BFA" }]}>
                Enhancement is simulated — the original image is shown as the result with fake stats. Disable this and set a server URL for real AI upscaling.
              </Text>
            </View>
          )}
        </View>

        {/* Enhancement */}
        <Text style={[styles.sectionHeader, { color: C.mutedForeground }]}>
          ENHANCEMENT
        </Text>
        <View style={[styles.card, { backgroundColor: C.card, borderColor: C.border }]}>
          {/* Scale */}
          <View style={styles.row}>
            <View style={styles.rowLeft}>
              <Ionicons name="expand-outline" size={18} color="#7C3AED" />
              <Text style={[styles.rowTitle, { color: C.foreground }]}>
                Upscale Factor
              </Text>
            </View>
            <View style={styles.chipRow}>
              {([2, 4] as const).map((s) => (
                <TouchableOpacity
                  key={s}
                  style={[
                    styles.scaleChip,
                    {
                      borderColor: scale === s ? "#7C3AED" : C.border,
                      backgroundColor:
                        scale === s ? "rgba(124,58,237,0.15)" : C.muted,
                    },
                  ]}
                  onPress={() => setScale(s)}
                >
                  <Text
                    style={[
                      styles.scaleChipText,
                      { color: scale === s ? "#7C3AED" : C.mutedForeground },
                    ]}
                  >
                    {s}×
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>

          <View style={[styles.divider, { backgroundColor: C.border }]} />

          {/* Face restore */}
          <View style={styles.row}>
            <View style={styles.rowLeft}>
              <Ionicons name="happy-outline" size={18} color="#7C3AED" />

              <View>
                <Text style={[styles.rowTitle, { color: C.foreground }]}>
                  Face Restoration
                </Text>
                <Text style={[styles.rowSub, { color: C.mutedForeground }]}>
                  Run GFPGAN on detected faces
                </Text>
              </View>
            </View>
            <Switch
              value={restoreFaces}
              onValueChange={setRestoreFaces}
              trackColor={{ false: C.border, true: "rgba(124,58,237,0.4)" }}
              thumbColor={restoreFaces ? "#7C3AED" : C.mutedForeground}
            />
          </View>
        </View>

        {/* Data */}
        <Text style={[styles.sectionHeader, { color: C.mutedForeground }]}>
          DATA
        </Text>
        <View style={[styles.card, { backgroundColor: C.card, borderColor: C.border }]}>
          <TouchableOpacity
            style={styles.row}
            onPress={() => {
              Alert.alert(
                "Clear History",
                "Remove all past enhancement records?",
                [
                  { text: "Cancel", style: "cancel" },
                  {
                    text: "Clear",
                    style: "destructive",
                    onPress: clearHistory,
                  },
                ]
              );
            }}
          >
            <View style={styles.rowLeft}>
              <Ionicons name="trash-outline" size={18} color="#EF4444" />
              <Text style={[styles.rowTitle, { color: "#EF4444" }]}>
                Clear History
              </Text>
            </View>
            <Ionicons name="chevron-forward" size={16} color={C.mutedForeground} />
          </TouchableOpacity>
        </View>

        {/* About */}
        <Text style={[styles.sectionHeader, { color: C.mutedForeground }]}>
          ABOUT
        </Text>
        <View style={[styles.card, { backgroundColor: C.card, borderColor: C.border }]}>
          {[
            { icon: "information-circle-outline" as const, label: "Version", value: "1.0.0" },
            { icon: "server-outline" as const, label: "Backend", value: "FastAPI · Python 3.11" },
            { icon: "eye-outline" as const, label: "SR Model", value: "Real-ESRGAN x4plus" },
            { icon: "person-outline" as const, label: "Face Model", value: "GFPGANv1.4" },
          ].map((item, i, arr) => (
            <React.Fragment key={item.label}>
              <View style={styles.row}>
                <View style={styles.rowLeft}>
                  <Ionicons name={item.icon} size={18} color="#7C3AED" />
                  <Text style={[styles.rowTitle, { color: C.foreground }]}>
                    {item.label}
                  </Text>
                </View>
                <Text style={[styles.rowValue, { color: C.mutedForeground }]}>
                  {item.value}
                </Text>
              </View>
              {i < arr.length - 1 && (
                <View style={[styles.divider, { backgroundColor: C.border }]} />
              )}
            </React.Fragment>
          ))}
        </View>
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
  headerTitle: { fontSize: 17, fontWeight: "700" },
  iconBtn: {
    width: 38,
    height: 38,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
  },
  scroll: { paddingHorizontal: 20, paddingTop: 8 },
  sectionHeader: {
    fontSize: 11,
    fontWeight: "700",
    letterSpacing: 1.2,
    marginBottom: 10,
    marginTop: 20,
  },
  card: {
    borderRadius: 16,
    borderWidth: 1,
    paddingHorizontal: 16,
    paddingVertical: 4,
  },
  inputLabel: { fontSize: 12, fontWeight: "600", marginTop: 12, marginBottom: 6 },
  input: {
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    marginBottom: 6,
  },
  inputHint: { fontSize: 11, lineHeight: 16, marginBottom: 12 },
  btnRow: { flexDirection: "row", gap: 10, marginBottom: 14 },
  outlineBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    height: 42,
    borderRadius: 12,
    borderWidth: 1,
  },
  outlineBtnText: { fontSize: 14, fontWeight: "600" },
  fillBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    height: 42,
    borderRadius: 12,
  },
  fillBtnText: { color: "white", fontSize: 14, fontWeight: "600" },
  row: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 14,
  },
  rowLeft: { flexDirection: "row", alignItems: "center", gap: 12, flex: 1 },
  rowTitle: { fontSize: 14, fontWeight: "600" },
  rowSub: { fontSize: 12, marginTop: 1 },
  rowValue: { fontSize: 13 },
  chipRow: { flexDirection: "row", gap: 8 },
  scaleChip: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 10,
    borderWidth: 1.5,
  },
  scaleChipText: { fontSize: 13, fontWeight: "700" },
  divider: { height: 1, marginHorizontal: -16 },
  demoNote: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 8,
    borderWidth: 1,
    borderRadius: 10,
    padding: 10,
    marginBottom: 12,
  },
  demoNoteText: { fontSize: 12, lineHeight: 17, flex: 1 },
});
