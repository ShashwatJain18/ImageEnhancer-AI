import 'dart:io';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:image_picker/image_picker.dart';
import 'package:flutter_animate/flutter_animate.dart';
import 'package:gap/gap.dart';
import '../providers/image_enhancement_provider.dart';
import '../providers/settings_provider.dart';
import '../themes/app_theme.dart';
import '../utils/constants.dart';
import '../widgets/upload_card.dart';
import '../widgets/gradient_button.dart';
import '../widgets/loading_overlay.dart';
import 'result_screen.dart';
import 'settings_screen.dart';

class HomeScreen extends ConsumerWidget {
  const HomeScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final state = ref.watch(enhancementProvider);
    final notifier = ref.read(enhancementProvider.notifier);

    // Navigate to result screen when done
    ref.listen<EnhancementState>(enhancementProvider, (prev, next) {
      if (next.status == EnhancementStatus.done && next.result != null) {
        Navigator.of(context).push(
          PageRouteBuilder(
            pageBuilder: (_, __, ___) =>
                ResultScreen(result: next.result!),
            transitionsBuilder: (_, anim, __, child) =>
                FadeTransition(opacity: anim, child: child),
            transitionDuration: const Duration(milliseconds: 400),
          ),
        );
      }
      if (next.status == EnhancementStatus.error &&
          next.errorMessage != null) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(
            content: Text(next.errorMessage!),
            backgroundColor: Colors.red.shade800,
          ),
        );
      }
    });

    return LoadingOverlay(
      isLoading: state.isLoading,
      status: state.status,
      progress: state.uploadProgress,
      child: Scaffold(
        extendBodyBehindAppBar: true,
        appBar: AppBar(
          title: Row(
            mainAxisSize: MainAxisSize.min,
            children: [
              Container(
                width: 30,
                height: 30,
                decoration: BoxDecoration(
                  gradient: AppTheme.brandGradient,
                  borderRadius: BorderRadius.circular(8),
                ),
                child: const Icon(
                  Icons.auto_awesome_rounded,
                  color: Colors.white,
                  size: 16,
                ),
              ),
              const Gap(10),
              const Text('AI Enhancer'),
            ],
          ),
          actions: [
            IconButton(
              icon: const Icon(Icons.settings_outlined),
              onPressed: () => Navigator.of(context).push(
                MaterialPageRoute(
                  builder: (_) => const SettingsScreen(),
                ),
              ),
            ),
          ],
        ),
        body: Container(
          decoration: const BoxDecoration(gradient: AppTheme.bgGradient),
          child: SafeArea(
            child: SingleChildScrollView(
              padding: const EdgeInsets.symmetric(horizontal: 20, vertical: 12),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  const Gap(8),
                  _HeaderText(),
                  const Gap(24),
                  _UploadSection(
                    file: state.selectedFile,
                    onPickGallery: () => _pickImage(
                      context,
                      ref,
                      ImageSource.gallery,
                    ),
                    onPickCamera: () => _pickImage(
                      context,
                      ref,
                      ImageSource.camera,
                    ),
                    onClear: notifier.clearSelection,
                  ),
                  const Gap(24),
                  if (state.hasImage) ...[
                    _OptionsRow(ref: ref),
                    const Gap(24),
                    GradientButton(
                      label: 'Enhance Image',
                      icon: Icons.auto_fix_high_rounded,
                      onPressed: state.isLoading ? null : notifier.enhance,
                    ),
                    const Gap(24),
                  ],
                  if (!state.hasImage) _TipsSection(),
                  const Gap(20),
                ],
              ),
            ),
          ),
        ),
      ),
    );
  }

  Future<void> _pickImage(
    BuildContext context,
    WidgetRef ref,
    ImageSource source,
  ) async {
    final picker = ImagePicker();
    final xFile = await picker.pickImage(
      source: source,
      imageQuality: 100,
    );
    if (xFile == null) return;

    final file = File(xFile.path);
    final bytes = await file.length();

    if (bytes > AppConstants.maxFileSizeBytes) {
      if (context.mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(content: Text('Image must be under 10 MB.')),
        );
      }
      return;
    }

    ref.read(enhancementProvider.notifier).selectFile(file);
  }
}

// ---------------------------------------------------------------------------
// Sub-widgets
// ---------------------------------------------------------------------------

class _HeaderText extends StatelessWidget {
  @override
  Widget build(BuildContext context) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        const Text(
          'Upscale & Restore',
          style: TextStyle(
            fontSize: 28,
            fontWeight: FontWeight.w800,
            color: AppTheme.textPrimary,
            letterSpacing: -0.5,
          ),
        ).animate().fadeIn(duration: 500.ms).slideX(begin: -0.15),
        const Gap(6),
        const Text(
          'Powered by Real-ESRGAN & GFPGAN',
          style: TextStyle(
            fontSize: 13,
            color: AppTheme.textSecondary,
          ),
        ).animate(delay: 100.ms).fadeIn(duration: 500.ms),
      ],
    );
  }
}

class _UploadSection extends StatelessWidget {
  final File? file;
  final VoidCallback onPickGallery;
  final VoidCallback onPickCamera;
  final VoidCallback onClear;

  const _UploadSection({
    required this.file,
    required this.onPickGallery,
    required this.onPickCamera,
    required this.onClear,
  });

  @override
  Widget build(BuildContext context) {
    if (file != null) {
      return _PreviewCard(file: file!, onClear: onClear);
    }
    return UploadCard(
      onPickGallery: onPickGallery,
      onPickCamera: onPickCamera,
    );
  }
}

class _PreviewCard extends StatelessWidget {
  final File file;
  final VoidCallback onClear;

  const _PreviewCard({required this.file, required this.onClear});

  @override
  Widget build(BuildContext context) {
    return Container(
      decoration: BoxDecoration(
        borderRadius: BorderRadius.circular(AppConstants.cardRadius),
        border: Border.all(color: AppTheme.darkBorder),
      ),
      clipBehavior: Clip.antiAlias,
      child: Stack(
        children: [
          AspectRatio(
            aspectRatio: 1,
            child: Image.file(file, fit: BoxFit.cover),
          ),
          Positioned(
            top: 10,
            right: 10,
            child: GestureDetector(
              onTap: onClear,
              child: Container(
                width: 34,
                height: 34,
                decoration: BoxDecoration(
                  color: Colors.black54,
                  borderRadius: BorderRadius.circular(10),
                ),
                child: const Icon(
                  Icons.close_rounded,
                  color: Colors.white,
                  size: 18,
                ),
              ),
            ),
          ),
          Positioned(
            bottom: 0,
            left: 0,
            right: 0,
            child: Container(
              padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 10),
              decoration: BoxDecoration(
                gradient: LinearGradient(
                  begin: Alignment.topCenter,
                  end: Alignment.bottomCenter,
                  colors: [Colors.transparent, Colors.black.withOpacity(0.7)],
                ),
              ),
              child: Text(
                file.path.split('/').last,
                style: const TextStyle(
                  color: Colors.white,
                  fontSize: 12,
                  fontWeight: FontWeight.w500,
                ),
                maxLines: 1,
                overflow: TextOverflow.ellipsis,
              ),
            ),
          ),
        ],
      ),
    ).animate().fadeIn(duration: 400.ms).scale(
          begin: const Offset(0.95, 0.95),
          curve: Curves.easeOut,
        );
  }
}

class _OptionsRow extends StatelessWidget {
  final WidgetRef ref;

  const _OptionsRow({required this.ref});

  @override
  Widget build(BuildContext context) {
    final settings = ref.watch(settingsProvider);
    final notifier = ref.read(settingsProvider.notifier);

    return Row(
      children: [
        Expanded(
          child: _OptionChip(
            label: '${settings.enhanceScale}× Scale',
            icon: Icons.zoom_out_map_rounded,
            onTap: () {
              final next = settings.enhanceScale == 4 ? 2 : 4;
              notifier.setEnhanceScale(next);
            },
          ),
        ),
        const Gap(12),
        Expanded(
          child: _OptionChip(
            label: 'Face Restore',
            icon: Icons.face_retouching_natural_rounded,
            isActive: settings.restoreFaces,
            onTap: () => notifier.setRestoreFaces(!settings.restoreFaces),
          ),
        ),
      ],
    );
  }
}

class _OptionChip extends StatelessWidget {
  final String label;
  final IconData icon;
  final bool isActive;
  final VoidCallback onTap;

  const _OptionChip({
    required this.label,
    required this.icon,
    this.isActive = true,
    required this.onTap,
  });

  @override
  Widget build(BuildContext context) {
    return GestureDetector(
      onTap: onTap,
      child: AnimatedContainer(
        duration: const Duration(milliseconds: 200),
        padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 12),
        decoration: BoxDecoration(
          color: isActive
              ? AppTheme.primaryPurple.withOpacity(0.15)
              : AppTheme.darkCard,
          borderRadius: BorderRadius.circular(14),
          border: Border.all(
            color: isActive
                ? AppTheme.primaryPurple.withOpacity(0.6)
                : AppTheme.darkBorder,
            width: 1.5,
          ),
        ),
        child: Row(
          mainAxisSize: MainAxisSize.min,
          children: [
            Icon(
              icon,
              size: 16,
              color:
                  isActive ? AppTheme.primaryPurple : AppTheme.textSecondary,
            ),
            const Gap(8),
            Flexible(
              child: Text(
                label,
                style: TextStyle(
                  fontSize: 13,
                  fontWeight: FontWeight.w600,
                  color: isActive
                      ? AppTheme.textPrimary
                      : AppTheme.textSecondary,
                ),
                maxLines: 1,
                overflow: TextOverflow.ellipsis,
              ),
            ),
          ],
        ),
      ),
    );
  }
}

class _TipsSection extends StatelessWidget {
  @override
  Widget build(BuildContext context) {
    final tips = [
      ('Auto-download models', 'Real-ESRGAN & GFPGAN weights are fetched on first run.', Icons.cloud_download_outlined),
      ('GPU accelerated', 'CUDA is used when available; CPU fallback is automatic.', Icons.speed_rounded),
      ('Up to 4× upscale', 'Export crystal-clear images at up to 4× resolution.', Icons.zoom_in_rounded),
    ];

    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        const Text(
          'What you get',
          style: TextStyle(
            fontSize: 16,
            fontWeight: FontWeight.w700,
            color: AppTheme.textPrimary,
          ),
        ),
        const Gap(14),
        ...tips.map(
          (t) => Padding(
            padding: const EdgeInsets.only(bottom: 12),
            child: _TipTile(title: t.$1, subtitle: t.$2, icon: t.$3),
          ),
        ),
      ],
    ).animate(delay: 200.ms).fadeIn(duration: 500.ms).slideY(begin: 0.1);
  }
}

class _TipTile extends StatelessWidget {
  final String title;
  final String subtitle;
  final IconData icon;

  const _TipTile({
    required this.title,
    required this.subtitle,
    required this.icon,
  });

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(
        color: AppTheme.darkCard,
        borderRadius: BorderRadius.circular(14),
        border: Border.all(color: AppTheme.darkBorder),
      ),
      child: Row(
        children: [
          Container(
            width: 40,
            height: 40,
            decoration: BoxDecoration(
              gradient: AppTheme.brandGradient,
              borderRadius: BorderRadius.circular(10),
            ),
            child: Icon(icon, color: Colors.white, size: 18),
          ),
          const Gap(14),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  title,
                  style: const TextStyle(
                    fontSize: 13,
                    fontWeight: FontWeight.w600,
                    color: AppTheme.textPrimary,
                  ),
                ),
                const Gap(2),
                Text(
                  subtitle,
                  style: const TextStyle(
                    fontSize: 12,
                    color: AppTheme.textSecondary,
                  ),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}
