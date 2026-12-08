import 'package:flutter/material.dart';

/// A card that scales up and brightens its border on hover/press,
/// giving a premium interactive feel on desktop/tablet.
class AnimatedHoverCard extends StatefulWidget {
  final Widget child;
  final Color? borderColor;
  final Color? hoverBorderColor;
  final Color? backgroundColor;
  final BorderRadius? borderRadius;
  final EdgeInsetsGeometry? padding;
  final VoidCallback? onTap;

  const AnimatedHoverCard({
    super.key,
    required this.child,
    this.borderColor,
    this.hoverBorderColor,
    this.backgroundColor,
    this.borderRadius,
    this.padding,
    this.onTap,
  });

  @override
  State<AnimatedHoverCard> createState() => _AnimatedHoverCardState();
}

class _AnimatedHoverCardState extends State<AnimatedHoverCard>
    with SingleTickerProviderStateMixin {
  bool _hovering = false;
  bool _pressing = false;

  @override
  Widget build(BuildContext context) {
    final isDark = Theme.of(context).brightness == Brightness.dark;
    final defaultBorder = isDark ? const Color(0xFF1F2937) : const Color(0xFFE2E8F0);
    final hoverBorder = widget.hoverBorderColor ?? const Color(0xFF6366F1);
    final defaultBg = isDark ? const Color(0xFF111827) : Colors.white;

    final isActive = _hovering || _pressing;

    return MouseRegion(
      onEnter: (_) => setState(() => _hovering = true),
      onExit: (_) => setState(() => _hovering = false),
      child: GestureDetector(
        onTapDown: (_) => setState(() => _pressing = true),
        onTapUp: (_) {
          setState(() => _pressing = false);
          widget.onTap?.call();
        },
        onTapCancel: () => setState(() => _pressing = false),
        child: AnimatedContainer(
          duration: const Duration(milliseconds: 180),
          curve: Curves.easeOut,
          transform: Matrix4.identity()..scaleByDouble(isActive ? 1.015 : 1.0, isActive ? 1.015 : 1.0, 1.0, 1.0),
          transformAlignment: Alignment.center,
          padding: widget.padding,
          decoration: BoxDecoration(
            color: widget.backgroundColor ?? defaultBg,
            borderRadius: widget.borderRadius ?? BorderRadius.circular(16),
            border: Border.all(
              color: isActive ? hoverBorder : (widget.borderColor ?? defaultBorder),
              width: isActive ? 1.5 : 1.0,
            ),
            boxShadow: isActive
                ? [
                    BoxShadow(
                      color: const Color(0xFF6366F1).withValues(alpha: 0.15),
                      blurRadius: 20,
                      offset: const Offset(0, 8),
                    ),
                  ]
                : [],
          ),
          child: widget.child,
        ),
      ),
    );
  }
}
