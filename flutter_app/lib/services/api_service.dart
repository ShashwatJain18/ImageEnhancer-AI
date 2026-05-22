import 'dart:io';
import 'package:dio/dio.dart';
import '../models/enhancement_result.dart';

class ApiService {
  late final Dio _dio;
  String _baseUrl;

  ApiService({required String baseUrl}) : _baseUrl = baseUrl {
    _dio = Dio(
      BaseOptions(
        baseUrl: _baseUrl,
        connectTimeout: const Duration(seconds: 15),
        receiveTimeout: const Duration(minutes: 5),
        headers: {'Accept': 'application/json'},
      ),
    );

    _dio.interceptors.add(
      LogInterceptor(requestBody: false, responseBody: false),
    );
  }

  void updateBaseUrl(String url) {
    _baseUrl = url;
    _dio.options.baseUrl = url;
  }

  /// Check if the backend server is reachable and healthy.
  Future<Map<String, dynamic>> healthCheck() async {
    try {
      final response = await _dio.get('/health');
      return response.data as Map<String, dynamic>;
    } on DioException catch (e) {
      throw ApiException(_mapDioError(e));
    }
  }

  /// Upload [imageFile] for AI enhancement.
  ///
  /// [scale]        — upscaling factor (2 or 4).
  /// [restoreFaces] — whether to run GFPGAN face restoration.
  /// [onProgress]   — optional progress callback (0.0 – 1.0).
  Future<EnhancementResult> enhanceImage(
    File imageFile, {
    int scale = 4,
    bool restoreFaces = true,
    void Function(double progress)? onProgress,
  }) async {
    try {
      final formData = FormData.fromMap({
        'file': await MultipartFile.fromFile(
          imageFile.path,
          filename: imageFile.path.split('/').last,
        ),
        'scale': scale.toString(),
        'restore_faces': restoreFaces.toString(),
      });

      final response = await _dio.post(
        '/enhance',
        data: formData,
        onSendProgress: (sent, total) {
          if (total > 0) onProgress?.call(sent / total);
        },
      );

      return EnhancementResult.fromJson(
        response.data as Map<String, dynamic>,
        imageFile,
      );
    } on DioException catch (e) {
      throw ApiException(_mapDioError(e));
    }
  }

  String _mapDioError(DioException e) {
    switch (e.type) {
      case DioExceptionType.connectionTimeout:
      case DioExceptionType.sendTimeout:
      case DioExceptionType.receiveTimeout:
        return 'Connection timed out. Check the server URL in Settings.';
      case DioExceptionType.connectionError:
        return 'Cannot reach server. Make sure the backend is running.';
      case DioExceptionType.badResponse:
        final data = e.response?.data;
        if (data is Map && data['detail'] != null) {
          return data['detail'].toString();
        }
        return 'Server returned an error (${e.response?.statusCode}).';
      default:
        return e.message ?? 'An unexpected error occurred.';
    }
  }
}

class ApiException implements Exception {
  final String message;
  const ApiException(this.message);

  @override
  String toString() => message;
}
