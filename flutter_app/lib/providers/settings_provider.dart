import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:shared_preferences/shared_preferences.dart';
import '../utils/constants.dart';

class AppSettings {
  final bool darkMode;
  final String apiBaseUrl;
  final int enhanceScale;
  final bool restoreFaces;

  const AppSettings({
    this.darkMode = true,
    this.apiBaseUrl = AppConstants.defaultApiBaseUrl,
    this.enhanceScale = AppConstants.defaultScale,
    this.restoreFaces = AppConstants.defaultRestoreFaces,
  });

  AppSettings copyWith({
    bool? darkMode,
    String? apiBaseUrl,
    int? enhanceScale,
    bool? restoreFaces,
  }) {
    return AppSettings(
      darkMode: darkMode ?? this.darkMode,
      apiBaseUrl: apiBaseUrl ?? this.apiBaseUrl,
      enhanceScale: enhanceScale ?? this.enhanceScale,
      restoreFaces: restoreFaces ?? this.restoreFaces,
    );
  }
}

class SettingsNotifier extends StateNotifier<AppSettings> {
  SettingsNotifier() : super(const AppSettings()) {
    _load();
  }

  Future<void> _load() async {
    final prefs = await SharedPreferences.getInstance();
    state = AppSettings(
      darkMode: prefs.getBool(AppConstants.prefDarkMode) ?? true,
      apiBaseUrl:
          prefs.getString(AppConstants.prefApiUrl) ?? AppConstants.defaultApiBaseUrl,
      enhanceScale: prefs.getInt(AppConstants.prefEnhanceScale) ?? 4,
      restoreFaces: prefs.getBool(AppConstants.prefRestoreFaces) ?? true,
    );
  }

  Future<void> setDarkMode(bool value) async {
    final prefs = await SharedPreferences.getInstance();
    await prefs.setBool(AppConstants.prefDarkMode, value);
    state = state.copyWith(darkMode: value);
  }

  Future<void> setApiUrl(String url) async {
    final prefs = await SharedPreferences.getInstance();
    await prefs.setString(AppConstants.prefApiUrl, url);
    state = state.copyWith(apiBaseUrl: url);
  }

  Future<void> setEnhanceScale(int scale) async {
    final prefs = await SharedPreferences.getInstance();
    await prefs.setInt(AppConstants.prefEnhanceScale, scale);
    state = state.copyWith(enhanceScale: scale);
  }

  Future<void> setRestoreFaces(bool value) async {
    final prefs = await SharedPreferences.getInstance();
    await prefs.setBool(AppConstants.prefRestoreFaces, value);
    state = state.copyWith(restoreFaces: value);
  }
}

final settingsProvider =
    StateNotifierProvider<SettingsNotifier, AppSettings>((ref) {
  return SettingsNotifier();
});
