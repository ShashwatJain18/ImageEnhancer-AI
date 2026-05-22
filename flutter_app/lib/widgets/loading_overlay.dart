import 'package:flutter/material.dart';
import 'package:flutter_animate/flutter_animate.dart';
import 'package:gap/gap.dart';
import '../providers/image_enhancement_provider.dart';
import '../themes/app_theme.dart';

class LoadingOverlay extends StatelessWidget {
  final bool isLoading;
  final EnhancementStatus status;
  final double progress;
  final Widget child;

  const LoadingOverlay({
    super.key,
    required this.isLoading,
    required this.status,
    required this.progress,
    required this.child,
  });

  String get _statusLabel {
    switch (status) {
      case EnhancementStatus.uploading:
        return 'Uploading image…';
      case EnhancementStatus.processing:
        return 'Enhancing with AI…';
      default:
        return 'Processing…';
    }
  }

  String get _subLabel {
    switch (status) {
      case EnhancementStatus.uploading:
        return '${(progress * 100).toInt()}% uploaded';
      case EnhancementStatus.processing:
        return 'Real-ESRGAN + GFPGAN running';
      default:
        return '';
    }
  }

  @override
  Widget build(BuildContext context) {
    return Stack(
      children: [
        child,
        if (isLoading)
          Positioned.fill(
            child: Container(
              color: Colors.black.withOpacity(0.72),
              child: Column(
                mainAxisAlignment: MainAxisAlignment.center,
                children: [
                  // Animated ring
                  SizedBox(
                    width: 88,
                    height: 88,
                    child: Stack(
                      alignment: Alignment.center,
                      children: [
                        CircularProgressIndicator(
                          value: status == EnhancementStatus.uploading
                              ? progress
                              : null,
                          strokeWidth: 3,
                          valueColor: const AlwaysStoppedAnimation<Color>(
                            AppTheme.primaryPurple,
                          ),
                          backgroundColor:
                              AppTheme.primaryPurple.withOpacity(0.15),
                        ),
                        Container(
                          width: 60,
                          height: 60,
                          decoration: BoxDecoration(
                            gradient: AppTheme.brandGradient,
                            shape: BoxShape.circle,
                            boxShadow: [
                              BoxShadow(
                                color: AppTheme.primaryPurple.withOpacity(0.5),
                                blurRadius: 20,
                              ),
                            ],
                          ),
                          child: const Icon(
                            Icons.auto_awesome_rounded,
                            color: Colors.white,
                            size: 26,
                          ),
                        )
                            .animate(onPlay: (c) => c.repeat(reverse: true))
                            .scale(
                              begin: const Offset(0.92, 0.92),
                              end: const Offset(1.0, 1.0),
                              duration: 900.ms,
                              curve: Curves.easeInOut,
                            ),
                      ],
                    ),
                  ),

                  const Gap(24),

                  Text(
                    _statusLabel,
                    style: const TextStyle(
                      color: AppTheme.textPrimary,
                      fontSize: 17,
                      fontWeight: FontWeight.w700,
                    ),
                  ),

                  const Gap(6),

                  Text(
                    _subLabel,
                    style: const TextStyle(
                      color: AppTheme.textSecondary,
                      fontSize: 13,
                    ),
                  ),

                  const Gap(28),

                  // Upload progress bar
                  if (status == EnhancementStatus.uploading)
                    Padding(
                      padding: const EdgeInsets.symmetric(horizontal: 60),
                      child: ClipRRect(
                        borderRadius: BorderRadius.circular(8),
                        child: LinearProgressIndicator(
                          value: progress,
                          minHeight: 6,
                          backgroundColor:
                              AppTheme.primaryPurple.withOpacity(0.15),
                          valueColor: const AlwaysStoppedAnimation<Color>(
                            AppTheme.primaryPurple,
                          ),
                        ),
                      ),
                    ),
                ],
              ),
            ).animate().fadeIn(duration: 250.ms),
          ),
      ],
    );
  }
}
