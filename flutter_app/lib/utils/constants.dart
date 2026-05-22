class AppConstants {
  AppConstants._();

  // API defaults — override in Settings screen
  static const String defaultApiBaseUrl = 'http://10.0.2.2:8000';

  // Shared-pref keys
  static const String prefApiUrl = 'api_base_url';
  static const String prefDarkMode = 'dark_mode';
  static const String prefEnhanceScale = 'enhance_scale';
  static const String prefRestoreFaces = 'restore_faces';

  // Enhance options
  static const int defaultScale = 4;
  static const bool defaultRestoreFaces = true;

  // File constraints (bytes)
  static const int maxFileSizeBytes = 10 * 1024 * 1024; // 10 MB

  // UI
  static const double cardRadius = 20.0;
  static const double buttonRadius = 16.0;
  static const Duration animDuration = Duration(milliseconds: 350);
  static const Duration splashDuration = Duration(milliseconds: 2200);
}
