import 'package:flutter/material.dart';
import '../themes/app_theme.dart';

/// A drag-handle slider that reveals [after] on top of [before].
class BeforeAfterSlider extends StatefulWidget {
  final Widget before;
  final Widget after;

  const BeforeAfterSlider({
    super.key,
    required this.before,
    required this.after,
  });

  @override
  State<BeforeAfterSlider> createState() => _BeforeAfterSliderState();
}

class _BeforeAfterSliderState extends State<BeforeAfterSlider> {
  double _dividerPosition = 0.5;

  @override
  Widget build(BuildContext context) {
    return LayoutBuilder(
      builder: (context, constraints) {
        final width = constraints.maxWidth;
        final dividerX = width * _dividerPosition;

        return GestureDetector(
          onHorizontalDragUpdate: (details) {
            setState(() {
              _dividerPosition = ((_dividerPosition * width + details.delta.dx) / width)
                  .clamp(0.04, 0.96);
            });
          },
          child: Stack(
            fit: StackFit.expand,
            children: [
              // --- BEFORE (full) ---
              widget.before,

              // --- AFTER (clipped) ---
              ClipRect(
                child: Align(
                  alignment: Alignment.centerLeft,
                  widthFactor: _dividerPosition,
                  child: SizedBox(
                    width: width,
                    child: widget.after,
                  ),
                ),
              ),

              // --- Labels ---
              Positioned(
                top: 12,
                left: 12,
                child: _Label(text: 'BEFORE'),
              ),
              Positioned(
                top: 12,
                right: 12,
                child: _Label(text: 'AFTER', highlighted: true),
              ),

              // --- Divider line ---
              Positioned(
                left: dividerX - 1,
                top: 0,
                bottom: 0,
                width: 2,
                child: Container(color: Colors.white.withOpacity(0.9)),
              ),

              // --- Handle ---
              Positioned(
                left: dividerX - 22,
                top: 0,
                bottom: 0,
                child: Center(
                  child: Container(
                    width: 44,
                    height: 44,
                    decoration: BoxDecoration(
                      shape: BoxShape.circle,
                      color: Colors.white,
                      boxShadow: [
                        BoxShadow(
                          color: Colors.black.withOpacity(0.3),
                          blurRadius: 12,
                          spreadRadius: 2,
                        ),
                      ],
                    ),
                    child: Row(
                      mainAxisAlignment: MainAxisAlignment.center,
                      children: const [
                        Icon(Icons.chevron_left, size: 18, color: Colors.black87),
                        Icon(Icons.chevron_right, size: 18, color: Colors.black87),
                      ],
                    ),
                  ),
                ),
              ),
            ],
          ),
        );
      },
    );
  }
}

class _Label extends StatelessWidget {
  final String text;
  final bool highlighted;

  const _Label({required this.text, this.highlighted = false});

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 5),
      decoration: BoxDecoration(
        color: highlighted
            ? AppTheme.primaryPurple.withOpacity(0.85)
            : Colors.black.withOpacity(0.55),
        borderRadius: BorderRadius.circular(8),
      ),
      child: Text(
        text,
        style: const TextStyle(
          color: Colors.white,
          fontSize: 11,
          fontWeight: FontWeight.w700,
          letterSpacing: 1.0,
        ),
      ),
    );
  }
}
