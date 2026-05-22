import 'dart:io';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../models/enhancement_result.dart';
import '../services/api_service.dart';
import 'settings_provider.dart';

// ---------------------------------------------------------------------------
// API Service provider — rebuilds when the base URL changes
// ---------------------------------------------------------------------------
final apiServiceProvider = Provider<ApiService>((ref) {
  final settings = ref.watch(settingsProvider);
  return ApiService(baseUrl: settings.apiBaseUrl);
});

// ---------------------------------------------------------------------------
// Enhancement state
// ---------------------------------------------------------------------------
enum EnhancementStatus { idle, uploading, processing, done, error }

class EnhancementState {
  final EnhancementStatus status;
  final File? selectedFile;
  final EnhancementResult? result;
  final double uploadProgress;
  final String? errorMessage;
  final List<EnhancementHistoryItem> history;

  const EnhancementState({
    this.status = EnhancementStatus.idle,
    this.selectedFile,
    this.result,
    this.uploadProgress = 0,
    this.errorMessage,
    this.history = const [],
  });

  bool get hasImage => selectedFile != null;
  bool get isLoading =>
      status == EnhancementStatus.uploading ||
      status == EnhancementStatus.processing;

  EnhancementState copyWith({
    EnhancementStatus? status,
    File? selectedFile,
    EnhancementResult? result,
    double? uploadProgress,
    String? errorMessage,
    List<EnhancementHistoryItem>? history,
    bool clearResult = false,
    bool clearError = false,
    bool clearFile = false,
  }) {
    return EnhancementState(
      status: status ?? this.status,
      selectedFile: clearFile ? null : (selectedFile ?? this.selectedFile),
      result: clearResult ? null : (result ?? this.result),
      uploadProgress: uploadProgress ?? this.uploadProgress,
      errorMessage: clearError ? null : (errorMessage ?? this.errorMessage),
      history: history ?? this.history,
    );
  }
}

// ---------------------------------------------------------------------------
// Notifier
// ---------------------------------------------------------------------------
class EnhancementNotifier extends StateNotifier<EnhancementState> {
  final Ref _ref;

  EnhancementNotifier(this._ref) : super(const EnhancementState());

  void selectFile(File file) {
    state = state.copyWith(
      selectedFile: file,
      status: EnhancementStatus.idle,
      clearResult: true,
      clearError: true,
    );
  }

  void clearSelection() {
    state = const EnhancementState();
  }

  Future<void> enhance() async {
    final file = state.selectedFile;
    if (file == null) return;

    final settings = _ref.read(settingsProvider);
    final api = _ref.read(apiServiceProvider);

    state = state.copyWith(
      status: EnhancementStatus.uploading,
      uploadProgress: 0,
      clearError: true,
    );

    try {
      final result = await api.enhanceImage(
        file,
        scale: settings.enhanceScale,
        restoreFaces: settings.restoreFaces,
        onProgress: (p) {
          state = state.copyWith(
            uploadProgress: p,
            status: p >= 1.0
                ? EnhancementStatus.processing
                : EnhancementStatus.uploading,
          );
        },
      );

      final historyItem = EnhancementHistoryItem(
        id: DateTime.now().millisecondsSinceEpoch.toString(),
        originalPath: file.path,
        enhancedPath: result.enhancedImageUrl,
        createdAt: result.createdAt,
      );

      state = state.copyWith(
        status: EnhancementStatus.done,
        result: result,
        history: [historyItem, ...state.history],
      );
    } on ApiException catch (e) {
      state = state.copyWith(
        status: EnhancementStatus.error,
        errorMessage: e.message,
      );
    } catch (e) {
      state = state.copyWith(
        status: EnhancementStatus.error,
        errorMessage: 'Unexpected error: $e',
      );
    }
  }
}

final enhancementProvider =
    StateNotifierProvider<EnhancementNotifier, EnhancementState>((ref) {
  return EnhancementNotifier(ref);
});
