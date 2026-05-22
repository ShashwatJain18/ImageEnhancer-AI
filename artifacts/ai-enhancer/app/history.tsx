import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { LinearGradient } from "expo-linear-gradient";
import { router } from "expo-router";
import React, { useState } from "react";
import {
  Alert,
  Dimensions,
  FlatList,
  Image,
  Platform,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import colors from "@/constants/colors";
import { HistoryItem, useEnhancer } from "@/context/EnhancerContext";

const { width: SCREEN_WIDTH } = Dimensions.get("window");
const CARD_GAP = 12;
const PADDING = 16;
const NUM_COLS = 2;
const CARD_WIDTH = (SCREEN_WIDTH - PADDING * 2 - CARD_GAP * (NUM_COLS - 1)) / NUM_COLS;

function timeAgo(isoDate: string) {
  const diff = Date.now() - new Date(isoDate).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return "Just now";
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  return `${Math.floor(hrs / 24)}d ago`;
}

function HistoryCard({
  item,
  onOpen,
  onDelete,
}: {
  item: HistoryItem;
  onOpen: () => void;
  onDelete: () => void;
}) {
  const C = colors.dark;
  const [showAfter, setShowAfter] = useState(false);

  return (
    <View style={[styles.card, { backgroundColor: C.card, borderColor: C.border }]}>
      {/* Thumbnail */}
      <TouchableOpacity
        style={styles.thumbContainer}
        onPress={onOpen}
        activeOpacity={0.85}
        onLongPress={() => {
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
          onDelete();
        }}
      >
        {showAfter ? (
          <Image
            source={{ uri: `data:image/png;base64,${item.enhancedBase64}` }}
            style={styles.thumb}
            resizeMode="cover"
          />
        ) : (
          <Image
            source={{ uri: item.originalUri }}
            style={styles.thumb}
            resizeMode="cover"
          />
        )}

        {/* Toggle before/after overlay */}
        <TouchableOpacity
          style={[
            styles.toggleOverlay,
            { backgroundColor: showAfter ? "rgba(124,58,237,0.8)" : "rgba(0,0,0,0.5)" },
          ]}
          onPress={(e) => {
            e.stopPropagation();
            setShowAfter((v) => !v);
          }}
        >
          <Text style={styles.toggleText}>{showAfter ? "AFTER" : "BEFORE"}</Text>
        </TouchableOpacity>

        {/* Open icon */}
        <View style={styles.openIcon}>
          <Ionicons name="expand-outline" size={12} color="white" />
        </View>
      </TouchableOpacity>

      {/* Info */}
      <View style={styles.cardInfo}>
        <View style={styles.cardRow}>
          <View style={[styles.badge, { backgroundColor: "rgba(124,58,237,0.18)" }]}>
            <Text style={[styles.badgeText, { color: "#A78BFA" }]}>{item.scale}×</Text>
          </View>
          <Text style={[styles.dimText, { color: C.mutedForeground }]}>
            {item.enhancedWidth}×{item.enhancedHeight}
          </Text>
        </View>
        <Text style={[styles.dateText, { color: C.mutedForeground }]}>
          {timeAgo(item.createdAt)}
        </Text>
      </View>
    </View>
  );
}

export default function HistoryScreen() {
  const C = colors.dark;
  const insets = useSafeAreaInsets();
  const topPad = Platform.OS === "web" ? 67 : insets.top;
  const bottomPad = Platform.OS === "web" ? 34 : insets.bottom;

  const { history, setCurrentResult, clearHistory } = useEnhancer();
  const [deletedIds, setDeletedIds] = useState<Set<string>>(new Set());

  const visible = history.filter((h) => !deletedIds.has(h.id));

  const handleOpen = (item: HistoryItem) => {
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
  };

  const handleDelete = (item: HistoryItem) => {
    Alert.alert("Remove", "Remove this enhancement from history?", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Remove",
        style: "destructive",
        onPress: () => {
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
          setDeletedIds((prev) => new Set([...prev, item.id]));
        },
      },
    ]);
  };

  const handleClearAll = () => {
    Alert.alert("Clear History", "Remove all enhancements? This cannot be undone.", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Clear All",
        style: "destructive",
        onPress: () => {
          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
          clearHistory();
          setDeletedIds(new Set());
        },
      },
    ]);
  };

  const renderItem = ({ item }: { item: HistoryItem }) => (
    <HistoryCard
      item={item}
      onOpen={() => handleOpen(item)}
      onDelete={() => handleDelete(item)}
    />
  );

  const renderEmpty = () => (
    <View style={styles.emptyState}>
      <LinearGradient
        colors={["#7C3AED", "#2563EB"]}
        style={styles.emptyIcon}
      >
        <Ionicons name="images-outline" size={32} color="white" />
      </LinearGradient>
      <Text style={[styles.emptyTitle, { color: C.foreground }]}>No enhancements yet</Text>
      <Text style={[styles.emptySub, { color: C.mutedForeground }]}>
        Upload an image and tap Enhance to get started
      </Text>
      <TouchableOpacity
        style={[styles.emptyBtn, { backgroundColor: "#7C3AED" }]}
        onPress={() => router.back()}
      >
        <Ionicons name="sparkles" size={16} color="white" />
        <Text style={styles.emptyBtnText}>Enhance an Image</Text>
      </TouchableOpacity>
    </View>
  );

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
        <View style={styles.headerCenter}>
          <Text style={[styles.headerTitle, { color: C.foreground }]}>History</Text>
          {visible.length > 0 && (
            <View style={[styles.countBadge, { backgroundColor: "rgba(124,58,237,0.18)" }]}>
              <Text style={styles.countBadgeText}>{visible.length}</Text>
            </View>
          )}
        </View>
        {visible.length > 0 ? (
          <TouchableOpacity
            style={[styles.iconBtn, { backgroundColor: C.card, borderColor: C.border }]}
            onPress={handleClearAll}
          >
            <Ionicons name="trash-outline" size={17} color="#EF4444" />
          </TouchableOpacity>
        ) : (
          <View style={{ width: 38 }} />
        )}
      </View>

      {/* Stats bar */}
      {visible.length > 0 && (
        <View
          style={[styles.statsBar, { backgroundColor: C.card, borderColor: C.border }]}
        >
          <View style={styles.statCell}>
            <Text style={[styles.statNum, { color: C.foreground }]}>
              {visible.length}
            </Text>
            <Text style={[styles.statLbl, { color: C.mutedForeground }]}>
              Enhancements
            </Text>
          </View>
          <View style={[styles.statSep, { backgroundColor: C.border }]} />
          <View style={styles.statCell}>
            <Text style={[styles.statNum, { color: C.foreground }]}>
              {visible.filter((h) => h.scale === 4).length}
            </Text>
            <Text style={[styles.statLbl, { color: C.mutedForeground }]}>
              4× Upscale
            </Text>
          </View>
          <View style={[styles.statSep, { backgroundColor: C.border }]} />
          <View style={styles.statCell}>
            <Text style={[styles.statNum, { color: C.foreground }]}>
              {visible.length > 0
                ? (
                    visible.reduce((s, h) => s + h.processingTime, 0) / visible.length
                  ).toFixed(1) + "s"
                : "—"}
            </Text>
            <Text style={[styles.statLbl, { color: C.mutedForeground }]}>
              Avg Time
            </Text>
          </View>
        </View>
      )}

      {/* Hint */}
      {visible.length > 0 && (
        <Text style={[styles.hint, { color: C.mutedForeground }]}>
          Tap to open · tap BEFORE/AFTER to preview · long-press to delete
        </Text>
      )}

      {/* Grid */}
      <FlatList
        data={visible}
        renderItem={renderItem}
        keyExtractor={(item) => item.id}
        numColumns={NUM_COLS}
        columnWrapperStyle={visible.length > 0 ? styles.row : undefined}
        contentContainerStyle={[
          styles.grid,
          { paddingBottom: bottomPad + 20 },
          visible.length === 0 && styles.gridEmpty,
        ]}
        ListEmptyComponent={renderEmpty}
        showsVerticalScrollIndicator={false}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingBottom: 12,
  },
  headerCenter: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  headerTitle: { fontSize: 17, fontWeight: "700" },
  countBadge: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 20,
  },
  countBadgeText: { color: "#A78BFA", fontSize: 12, fontWeight: "700" },
  iconBtn: {
    width: 38,
    height: 38,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
  },
  statsBar: {
    flexDirection: "row",
    alignItems: "center",
    marginHorizontal: PADDING,
    borderRadius: 14,
    borderWidth: 1,
    paddingVertical: 12,
    marginBottom: 10,
  },
  statCell: { flex: 1, alignItems: "center" },
  statNum: { fontSize: 16, fontWeight: "700" },
  statLbl: { fontSize: 11, marginTop: 2 },
  statSep: { width: 1, height: 28 },
  hint: {
    fontSize: 11,
    textAlign: "center",
    marginBottom: 10,
    paddingHorizontal: 16,
  },
  grid: {
    paddingHorizontal: PADDING,
    paddingTop: 4,
    gap: CARD_GAP,
  },
  gridEmpty: { flex: 1 },
  row: { gap: CARD_GAP },

  // Card
  card: {
    width: CARD_WIDTH,
    borderRadius: 16,
    overflow: "hidden",
    borderWidth: 1,
  },
  thumbContainer: {
    width: CARD_WIDTH,
    height: CARD_WIDTH,
    overflow: "hidden",
  },
  thumb: {
    width: CARD_WIDTH,
    height: CARD_WIDTH,
  },
  toggleOverlay: {
    position: "absolute",
    bottom: 8,
    left: 8,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
  toggleText: { color: "white", fontSize: 10, fontWeight: "700", letterSpacing: 0.8 },
  openIcon: {
    position: "absolute",
    top: 8,
    right: 8,
    width: 26,
    height: 26,
    borderRadius: 8,
    backgroundColor: "rgba(0,0,0,0.55)",
    alignItems: "center",
    justifyContent: "center",
  },
  cardInfo: {
    paddingHorizontal: 10,
    paddingVertical: 8,
    gap: 4,
  },
  cardRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  badge: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
  },
  badgeText: { fontSize: 11, fontWeight: "700" },
  dimText: { fontSize: 11 },
  dateText: { fontSize: 11 },

  // Empty
  emptyState: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 40,
    gap: 14,
  },
  emptyIcon: {
    width: 80,
    height: 80,
    borderRadius: 28,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 8,
  },
  emptyTitle: { fontSize: 20, fontWeight: "800", textAlign: "center" },
  emptySub: { fontSize: 14, textAlign: "center", lineHeight: 22 },
  emptyBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 22,
    paddingVertical: 13,
    borderRadius: 16,
    marginTop: 8,
  },
  emptyBtnText: { color: "white", fontSize: 15, fontWeight: "700" },
});
