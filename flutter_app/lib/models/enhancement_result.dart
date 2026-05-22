import 'dart:io';

class EnhancementResult {
  final File originalFile;
  final String enhancedImageUrl;
  final String enhancedImageBase64;
  final int originalWidth;
  final int originalHeight;
  final int enhancedWidth;
  final int enhancedHeight;
  final double processingTimeSeconds;
  final DateTime createdAt;

  const EnhancementResult({
    required this.originalFile,
    required this.enhancedImageUrl,
    required this.enhancedImageBase64,
    required this.originalWidth,
    required this.originalHeight,
    required this.enhancedWidth,
    required this.enhancedHeight,
    required this.processingTimeSeconds,
    required this.createdAt,
  });

  factory EnhancementResult.fromJson(Map<String, dynamic> json, File original) {
    return EnhancementResult(
      originalFile: original,
      enhancedImageUrl: json['enhanced_url'] as String? ?? '',
      enhancedImageBase64: json['enhanced_base64'] as String? ?? '',
      originalWidth: json['original_width'] as int? ?? 0,
      originalHeight: json['original_height'] as int? ?? 0,
      enhancedWidth: json['enhanced_width'] as int? ?? 0,
      enhancedHeight: json['enhanced_height'] as int? ?? 0,
      processingTimeSeconds:
          (json['processing_time_seconds'] as num?)?.toDouble() ?? 0.0,
      createdAt: DateTime.now(),
    );
  }
}

class EnhancementHistoryItem {
  final String id;
  final String originalPath;
  final String enhancedPath;
  final DateTime createdAt;

  const EnhancementHistoryItem({
    required this.id,
    required this.originalPath,
    required this.enhancedPath,
    required this.createdAt,
  });
}
