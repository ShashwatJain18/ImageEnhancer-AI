import 'dart:convert';
import 'dart:io';
import 'dart:typed_data';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_animate/flutter_animate.dart';
import 'package:gap/gap.dart';
import 'package:path_provider/path_provider.dart';
import 'package:share_plus/share_plus.dart';
import 'package:gallery_saver/gallery_saver.dart';
import '../models/enhancement_result.dart';
import '../themes/app_theme.dart';
import '../widgets/before_after_slider.dart';
import '../widgets/gradient_button.dart';

class ResultScreen extends ConsumerStatefulWidget {
  final EnhancementResult result;

  const ResultScreen({super.key, required this.result});

  @override
  ConsumerState<ResultScreen> createState() => _ResultScreenState();
}

class _ResultScreenState extends ConsumerState<ResultScreen> {
  Uint8List? _enhancedBytes;
  bool _saving = false;
  bool _sharing = false;

  @override
  void initState() {
    super.initState();
    _decodeEnhanced();
  }

  void _decodeEnhanced() {
    if (widget.result.enhancedImageBase64.isNotEmpty) {
      setState(() {
        _enhancedBytes = base64Decode(widget.result.enhancedImageBase64);
      });
    }
  }

  Future<File> _getEnhancedFile() async {
    if (_enhancedBytes != null) {
      final dir = await getTemporaryDirectory();
      final file = File('${dir.path}/enhanced_${DateTime.now().millisecondsSinceEpoch}.png');
      await file.writeAsBytes(_enhancedBytes!);
      return file;
    }
    throw Exception('No enhanced image data available.');
  }

  Future<void> _downloadImage() async {
    if (_saving) return;
    setState(() => _saving = true);
    try {
      final file = await _getEnhancedFile();
      final result = await GallerySaver.saveImage(file.path);
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(
            content: Text(
              result == true ? 'Saved to gallery!' : 'Failed to save image.',
            ),
            backgroundColor: result == true ? Colors.green.shade700 : Colors.red.shade700,
          ),
        );
      }
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text('Error: $e'), backgroundColor: Colors.red.shade700),
        );
      }
    } finally {
      if (mounted) setState(() => _saving = false);
    }
  }

  Future<void> _shareImage() async {
    if (_sharing) return;
    setState(() => _sharing = true);
    try {
      final file = await _getEnhancedFile();
      await Share.shareXFiles(
        [XFile(file.path)],
        text: 'Enhanced with AI Enhancer — Real-ESRGAN 4× Upscale',
      );
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text('Error: $e'), backgroundColor: Colors.red.shade700),
        );
      }
    } finally {
      if (mounted) setState(() => _sharing = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final result = widget.result;

    return Scaffold(
      extendBodyBehindAppBar: true,
      appBar: AppBar(
        leading: IconButton(
          icon: const Icon(Icons.arrow_back_ios_new_rounded),
          onPressed: () => Navigator.of(context).pop(),
        ),
        title: const Text('Result'),
        actions: [
          if (_enhancedBytes != null)
            IconButton(
              icon: _sharing
                  ? const SizedBox(
                      width: 18,
                      height: 18,
                      child: CircularProgressIndicator(strokeWidth: 2),
                    )
                  : const Icon(Icons.ios_share_rounded),
              onPressed: _shareImage,
            ),
        ],
      ),
      body: Container(
        decoration: const BoxDecoration(gradient: AppTheme.bgGradient),
        child: SafeArea(
          child: Column(
            children: [
              // Before / After slider
              Expanded(
                child: Padding(
                  padding: const EdgeInsets.all(16),
                  child: ClipRRect(
                    borderRadius: BorderRadius.circular(20),
                    child: _enhancedBytes != null
                        ? BeforeAfterSlider(
                            before: Image.file(
                              result.originalFile,
                              fit: BoxFit.contain,
                            ),
                            after: Image.memory(
                              _enhancedBytes!,
                              fit: BoxFit.contain,
                            ),
                          )
                        : Center(
                            child: Column(
                              mainAxisSize: MainAxisSize.min,
                              children: const [
                                CircularProgressIndicator(),
                                Gap(12),
                                Text('Loading enhanced image…'),
                              ],
                            ),
                          ),
                  ),
                ),
              ).animate().fadeIn(duration: 400.ms),

              // Stats row
              _StatsRow(result: result)
                  .animate(delay: 150.ms)
                  .fadeIn(duration: 400.ms)
                  .slideY(begin: 0.2),

              // Action buttons
              Padding(
                padding: const EdgeInsets.fromLTRB(20, 12, 20, 20),
                child: Row(
                  children: [
                    Expanded(
                      child: _OutlineButton(
                        label: _saving ? 'Saving…' : 'Save',
                        icon: Icons.download_rounded,
                        onPressed: _enhancedBytes != null && !_saving
                            ? _downloadImage
                            : null,
                      ),
                    ),
                    const Gap(12),
                    Expanded(
                      child: GradientButton(
                        label: _sharing ? 'Sharing…' : 'Share',
                        icon: Icons.share_rounded,
                        onPressed: _enhancedBytes != null && !_sharing
                            ? _shareImage
                            : null,
                      ),
                    ),
                  ],
                ),
              ).animate(delay: 250.ms).fadeIn(duration: 400.ms).slideY(begin: 0.3),
            ],
          ),
        ),
      ),
    );
  }
}

class _StatsRow extends StatelessWidget {
  final EnhancementResult result;
  const _StatsRow({required this.result});

  @override
  Widget build(BuildContext context) {
    return Container(
      margin: const EdgeInsets.symmetric(horizontal: 20),
      padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 14),
      decoration: BoxDecoration(
        color: AppTheme.darkCard,
        borderRadius: BorderRadius.circular(16),
        border: Border.all(color: AppTheme.darkBorder),
      ),
      child: Row(
        mainAxisAlignment: MainAxisAlignment.spaceAround,
        children: [
          _StatItem(
            label: 'Original',
            value: '${result.originalWidth}×${result.originalHeight}',
            icon: Icons.photo_outlined,
          ),
          Container(width: 1, height: 36, color: AppTheme.darkBorder),
          _StatItem(
            label: 'Enhanced',
            value: '${result.enhancedWidth}×${result.enhancedHeight}',
            icon: Icons.auto_awesome_rounded,
            highlighted: true,
          ),
          Container(width: 1, height: 36, color: AppTheme.darkBorder),
          _StatItem(
            label: 'Time',
            value: '${result.processingTimeSeconds.toStringAsFixed(1)}s',
            icon: Icons.timer_outlined,
          ),
        ],
      ),
    );
  }
}

class _StatItem extends StatelessWidget {
  final String label;
  final String value;
  final IconData icon;
  final bool highlighted;

  const _StatItem({
    required this.label,
    required this.value,
    required this.icon,
    this.highlighted = false,
  });

  @override
  Widget build(BuildContext context) {
    return Column(
      mainAxisSize: MainAxisSize.min,
      children: [
        Icon(
          icon,
          size: 16,
          color:
              highlighted ? AppTheme.primaryPurple : AppTheme.textSecondary,
        ),
        const Gap(4),
        Text(
          value,
          style: TextStyle(
            fontSize: 13,
            fontWeight: FontWeight.w700,
            color: highlighted ? AppTheme.primaryPurple : AppTheme.textPrimary,
          ),
        ),
        const Gap(2),
        Text(
          label,
          style: const TextStyle(
            fontSize: 11,
            color: AppTheme.textSecondary,
          ),
        ),
      ],
    );
  }
}

class _OutlineButton extends StatelessWidget {
  final String label;
  final IconData icon;
  final VoidCallback? onPressed;

  const _OutlineButton({
    required this.label,
    required this.icon,
    this.onPressed,
  });

  @override
  Widget build(BuildContext context) {
    return OutlinedButton.icon(
      onPressed: onPressed,
      icon: Icon(icon, size: 18),
      label: Text(label),
      style: OutlinedButton.styleFrom(
        foregroundColor: AppTheme.textPrimary,
        side: const BorderSide(color: AppTheme.darkBorder, width: 1.5),
        minimumSize: const Size(double.infinity, 54),
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(16),
        ),
        textStyle: const TextStyle(
          fontSize: 15,
          fontWeight: FontWeight.w600,
        ),
      ),
    );
  }
}
