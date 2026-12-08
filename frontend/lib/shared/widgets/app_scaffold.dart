import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import '../../../core/router/app_router.dart';
import '../../../core/theme/app_theme.dart';
import '../../../core/theme/theme_provider.dart';
import '../../../engines/auth/auth_provider.dart';
import '../../../engines/notification/notification_provider.dart';
import '../../../engines/branding/branding_provider.dart';

// ── Breakpoint ─────────────────────────────────────────────────────────────────
const double _kTabletBreakpoint = 720;

class AppScaffold extends ConsumerWidget {
  final Widget child;
  final String title;
  final List<Widget>? actions;
  final PreferredSizeWidget? bottom;

  const AppScaffold({
    super.key,
    required this.child,
    required this.title,
    this.actions,
    this.bottom,
  });

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final width = MediaQuery.sizeOf(context).width;
    final isMobile = width < _kTabletBreakpoint;

    return isMobile
        ? _MobileScaffold(title: title, actions: actions, bottom: bottom, child: child)
        : _DesktopScaffold(title: title, actions: actions, bottom: bottom, child: child);
  }
}

// ══════════════════════════════════════════════════════════════════════════════
// MOBILE SCAFFOLD — Drawer + Bottom Nav
// ══════════════════════════════════════════════════════════════════════════════

class _MobileScaffold extends ConsumerWidget {
  final Widget child;
  final String title;
  final List<Widget>? actions;
  final PreferredSizeWidget? bottom;
  const _MobileScaffold({required this.child, required this.title, this.actions, this.bottom});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final isDark = Theme.of(context).brightness == Brightness.dark;
    final bg = isDark ? AppColors.backgroundDark : AppColors.backgroundLight;
    final barBg = isDark ? const Color(0xFF0D1117) : Colors.white;
    final borderColor = isDark ? AppColors.borderDark : AppColors.borderLight;
    final textPrimary = isDark ? Colors.white : AppColors.textPrimaryLight;
    final textMuted = isDark ? AppColors.textSecondaryDark : AppColors.textSecondaryLight;
    final notifications = ref.watch(notificationProvider);
    final unreadCount = notifications.where((n) => !n.isRead).length;
    final currentRoute = GoRouterState.of(context).matchedLocation;
    final branding = ref.watch(brandingProvider);
    final brandColor = branding?.primaryColor ?? AppColors.primary;

    final navItems = _navItems;
    final currentIndex = navItems.indexWhere((n) => currentRoute.startsWith(n.route));

    return Scaffold(
      backgroundColor: bg,
      appBar: AppBar(
        backgroundColor: barBg,
        elevation: 0,
        titleSpacing: 0,
        leading: Builder(
          builder: (ctx) => IconButton(
            icon: Icon(Icons.menu_rounded, color: textPrimary, size: 22),
            onPressed: () => Scaffold.of(ctx).openDrawer(),
          ),
        ),
        title: Text(
          title,
          style: TextStyle(
            color: textPrimary,
            fontSize: 17,
            fontWeight: FontWeight.w700,
          ),
        ),
        bottom: bottom ?? PreferredSize(
          preferredSize: const Size.fromHeight(1),
          child: Container(height: 1, color: borderColor),
        ),
        actions: [
          if (actions != null) ...actions!,
          const SizedBox(width: 4),
          Stack(
            clipBehavior: Clip.none,
            children: [
              IconButton(
                icon: Icon(Icons.notifications_outlined, color: textMuted, size: 22),
                onPressed: () => _showNotifications(context, ref, isDark),
              ),
              if (unreadCount > 0)
                Positioned(
                  top: 8,
                  right: 8,
                  child: Container(
                    width: 8,
                    height: 8,
                    decoration: const BoxDecoration(
                      color: Color(0xFFEF4444),
                      shape: BoxShape.circle,
                    ),
                  ),
                ),
            ],
          ),
          const SizedBox(width: 4),
        ],
      ),
      drawer: _MobileDrawer(isDark: isDark, ref: ref),
      body: child,
      bottomNavigationBar: Container(
        decoration: BoxDecoration(
          color: barBg,
          border: Border(top: BorderSide(color: borderColor, width: 1)),
        ),
        child: SafeArea(
          child: SizedBox(
            height: 60,
            child: Row(
              mainAxisAlignment: MainAxisAlignment.spaceAround,
              children: navItems.asMap().entries.map((entry) {
                final i = entry.key;
                final item = entry.value;
                final isActive = currentIndex == i;
                return _BottomNavItem(
                  icon: item.icon,
                  label: item.label,
                  isActive: isActive,
                  isDark: isDark,
                  brandColor: brandColor,
                  onTap: () {
                    if (!isActive) context.go(item.route);
                  },
                );
              }).toList(),
            ),
          ),
        ),
      ),
    );
  }

  void _showNotifications(BuildContext context, WidgetRef ref, bool isDark) {
    context.push(AppRoutes.notifications);
  }
}

// ── Mobile Drawer ──────────────────────────────────────────────────────────────

class _MobileDrawer extends ConsumerWidget {
  final bool isDark;
  final WidgetRef ref;
  const _MobileDrawer({required this.isDark, required this.ref});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final drawerBg = isDark ? const Color(0xFF0D1117) : Colors.white;
    final borderColor = isDark ? AppColors.borderDark : AppColors.borderLight;
    final textPrimary = isDark ? Colors.white : AppColors.textPrimaryLight;
    final textMuted = isDark ? AppColors.textSecondaryDark : AppColors.textSecondaryLight;
    final user = ref.watch(authProvider).user;
    final currentRoute = GoRouterState.of(context).matchedLocation;
    final branding = ref.watch(brandingProvider);
    final brandColor = branding?.primaryColor ?? AppColors.primary;

    return Drawer(
      backgroundColor: drawerBg,
      child: SafeArea(
        child: Column(
          children: [
            // Logo Header
            Container(
              padding: const EdgeInsets.all(20),
              decoration: BoxDecoration(
                border: Border(bottom: BorderSide(color: borderColor)),
              ),
              child: Row(
                children: [
                  if (branding?.logoUrl != null && branding!.logoUrl!.isNotEmpty)
                    Image.network(
                      branding.logoUrl!,
                      width: 40,
                      height: 40,
                      errorBuilder: (_, __, ___) => _buildDefaultLogo(brandColor),
                    )
                  else
                    _buildDefaultLogo(brandColor),
                  const SizedBox(width: 12),
                  Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text('EduOS', style: TextStyle(color: textPrimary, fontWeight: FontWeight.w800, fontSize: 18)),
                      Text('School Management', style: TextStyle(color: textMuted, fontSize: 11)),
                    ],
                  ),
                ],
              ),
            ),

            const SizedBox(height: 8),

            // Nav Items
            Expanded(
              child: ListView(
                padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 4),
                children: _allNavItems.map((item) {
                  final isActive = currentRoute.startsWith(item.route);
                  return _DrawerNavItem(
                    item: item,
                    isActive: isActive,
                    isDark: isDark,
                    brandColor: brandColor,
                    onTap: () {
                      Navigator.pop(context);
                      if (!isActive) context.go(item.route);
                    },
                  );
                }).toList(),
              ),
            ),

            // User Footer
            Container(
              padding: const EdgeInsets.all(16),
              decoration: BoxDecoration(
                border: Border(top: BorderSide(color: borderColor)),
              ),
              child: Row(
                children: [
                  CircleAvatar(
                    radius: 18,
                    backgroundColor: brandColor,
                    child: Text(
                      user?.firstName.substring(0, 1).toUpperCase() ?? 'U',
                      style: const TextStyle(color: Colors.white, fontWeight: FontWeight.bold, fontSize: 14),
                    ),
                  ),
                  const SizedBox(width: 10),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          user?.fullName ?? 'User',
                          style: TextStyle(color: textPrimary, fontSize: 13, fontWeight: FontWeight.w600),
                          overflow: TextOverflow.ellipsis,
                        ),
                        Text(
                          user?.email ?? '',
                          style: TextStyle(color: textMuted, fontSize: 11),
                          overflow: TextOverflow.ellipsis,
                        ),
                      ],
                    ),
                  ),
                  // Theme Toggle
                  IconButton(
                    onPressed: () => ref.read(themeProvider.notifier).toggleTheme(),
                    icon: Icon(
                      isDark ? Icons.wb_sunny_rounded : Icons.nightlight_round,
                      color: isDark ? const Color(0xFFF59E0B) : brandColor,
                      size: 20,
                    ),
                    tooltip: isDark ? 'Light Mode' : 'Dark Mode',
                  ),
                  // Logout
                  IconButton(
                    onPressed: () async {
                      Navigator.pop(context);
                      await ref.read(authProvider.notifier).logout();
                      if (context.mounted) context.go(AppRoutes.login);
                    },
                    icon: Icon(Icons.logout_rounded, color: textMuted, size: 20),
                    tooltip: 'Logout',
                  ),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildDefaultLogo(Color brandColor) {
    return Container(
      width: 40,
      height: 40,
      decoration: BoxDecoration(
        gradient: LinearGradient(
          colors: [brandColor, brandColor.withValues(alpha: 0.8)],
          begin: Alignment.topLeft,
          end: Alignment.bottomRight,
        ),
        borderRadius: BorderRadius.circular(12),
        boxShadow: [
          BoxShadow(
            color: brandColor.withValues(alpha: 0.35),
            blurRadius: 12,
          ),
        ],
      ),
      child: const Icon(Icons.school_rounded, color: Colors.white, size: 22),
    );
  }
}

class _DrawerNavItem extends StatelessWidget {
  final _NavItemData item;
  final bool isActive;
  final bool isDark;
  final Color brandColor;
  final VoidCallback onTap;
  const _DrawerNavItem({required this.item, required this.isActive, required this.isDark, required this.brandColor, required this.onTap});

  @override
  Widget build(BuildContext context) {
    final activeColor = brandColor;
    final textColor = isDark ? AppColors.textSecondaryDark : AppColors.textSecondaryLight;

    return Padding(
      padding: const EdgeInsets.only(bottom: 2),
      child: Material(
        color: Colors.transparent,
        child: InkWell(
          onTap: onTap,
          borderRadius: BorderRadius.circular(10),
          child: Container(
            padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 12),
            decoration: BoxDecoration(
              color: isActive ? activeColor.withValues(alpha: 0.1) : Colors.transparent,
              borderRadius: BorderRadius.circular(10),
            ),
            child: Row(
              children: [
                Icon(
                  item.icon,
                  size: 19,
                  color: isActive ? activeColor : textColor,
                ),
                const SizedBox(width: 14),
                Text(
                  item.label,
                  style: TextStyle(
                    color: isActive ? activeColor : textColor,
                    fontSize: 14,
                    fontWeight: isActive ? FontWeight.w600 : FontWeight.w500,
                  ),
                ),
                if (isActive) ...[
                  const Spacer(),
                  Container(
                    width: 6,
                    height: 6,
                    decoration: BoxDecoration(color: activeColor, shape: BoxShape.circle),
                  ),
                ],
              ],
            ),
          ),
        ),
      ),
    );
  }
}

class _BottomNavItem extends StatelessWidget {
  final IconData icon;
  final String label;
  final bool isActive;
  final bool isDark;
  final Color brandColor;
  final VoidCallback onTap;
  const _BottomNavItem({required this.icon, required this.label, required this.isActive, required this.isDark, required this.brandColor, required this.onTap});

  @override
  Widget build(BuildContext context) {
    final activeColor = brandColor;
    final inactiveColor = isDark ? AppColors.textSecondaryDark : AppColors.textSecondaryLight;

    return Expanded(
      child: GestureDetector(
        onTap: onTap,
        behavior: HitTestBehavior.opaque,
        child: Column(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            AnimatedContainer(
              duration: const Duration(milliseconds: 200),
              padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 5),
              decoration: BoxDecoration(
                color: isActive ? activeColor.withValues(alpha: 0.12) : Colors.transparent,
                borderRadius: BorderRadius.circular(20),
              ),
              child: Icon(icon, color: isActive ? activeColor : inactiveColor, size: 21),
            ),
            const SizedBox(height: 2),
            Text(
              label,
              style: TextStyle(
                color: isActive ? activeColor : inactiveColor,
                fontSize: 10,
                fontWeight: isActive ? FontWeight.w600 : FontWeight.w400,
              ),
            ),
          ],
        ),
      ),
    );
  }
}

// ══════════════════════════════════════════════════════════════════════════════
// DESKTOP/TABLET SCAFFOLD — Collapsible Sidebar
// ══════════════════════════════════════════════════════════════════════════════

class _DesktopScaffold extends ConsumerStatefulWidget {
  final Widget child;
  final String title;
  final List<Widget>? actions;
  final PreferredSizeWidget? bottom;
  const _DesktopScaffold({required this.child, required this.title, this.actions, this.bottom});

  @override
  ConsumerState<_DesktopScaffold> createState() => _DesktopScaffoldState();
}

class _DesktopScaffoldState extends ConsumerState<_DesktopScaffold>
    with SingleTickerProviderStateMixin {
  bool _collapsed = false;
  late final AnimationController _ctrl;
  late final Animation<double> _widthAnim;

  static const double _expanded = 220.0;
  static const double _collapsed_ = 64.0;

  @override
  void initState() {
    super.initState();
    _ctrl = AnimationController(vsync: this, duration: const Duration(milliseconds: 240), value: 1.0);
    _widthAnim = Tween<double>(begin: _collapsed_, end: _expanded)
        .animate(CurvedAnimation(parent: _ctrl, curve: Curves.easeInOut));
  }

  @override
  void dispose() {
    _ctrl.dispose();
    super.dispose();
  }

  void _toggle() {
    setState(() => _collapsed = !_collapsed);
    _collapsed ? _ctrl.reverse() : _ctrl.forward();
  }

  @override
  Widget build(BuildContext context) {
    final isDark = Theme.of(context).brightness == Brightness.dark;
    final bg = isDark ? AppColors.backgroundDark : AppColors.backgroundLight;
    final sidebarBg = isDark ? const Color(0xFF0D1117) : const Color(0xFFF8FAFC);
    final borderColor = isDark ? AppColors.borderDark : AppColors.borderLight;

    return Scaffold(
      backgroundColor: bg,
      body: Row(
        children: [
          AnimatedBuilder(
            animation: _widthAnim,
            builder: (ctx, _) => SizedBox(
              width: _widthAnim.value,
              child: _DesktopSidebar(
                collapsed: _collapsed,
                onToggle: _toggle,
                sidebarBg: sidebarBg,
                borderColor: borderColor,
                isDark: isDark,
                ref: ref,
              ),
            ),
          ),
          Expanded(
            child: Column(
              children: [
                _DesktopTopBar(title: widget.title, actions: widget.actions, isDark: isDark, borderColor: borderColor),
                if (widget.bottom != null) widget.bottom!,
                Expanded(child: widget.child),
              ],
            ),
          ),
        ],
      ),
    );
  }
}

class _DesktopSidebar extends StatelessWidget {
  final bool collapsed;
  final VoidCallback onToggle;
  final Color sidebarBg;
  final Color borderColor;
  final bool isDark;
  final WidgetRef ref;
  const _DesktopSidebar({required this.collapsed, required this.onToggle, required this.sidebarBg, required this.borderColor, required this.isDark, required this.ref});

  @override
  Widget build(BuildContext context) {
    final user = ref.watch(authProvider).user;
    final textPrimary = isDark ? Colors.white : AppColors.textPrimaryLight;
    final textMuted = isDark ? AppColors.textSecondaryDark : AppColors.textSecondaryLight;
    final currentRoute = GoRouterState.of(context).matchedLocation;
    final branding = ref.watch(brandingProvider);
    final brandColor = branding?.primaryColor ?? AppColors.primary;

    return Container(
      decoration: BoxDecoration(
        color: sidebarBg,
        border: Border(right: BorderSide(color: borderColor)),
      ),
      child: Column(
        children: [
          // Logo
          SizedBox(
            height: 60,
            child: Row(
              children: [
                const SizedBox(width: 14),
                if (branding?.logoUrl != null && branding!.logoUrl!.isNotEmpty)
                  Image.network(
                    branding.logoUrl!,
                    width: 34,
                    height: 34,
                    errorBuilder: (_, __, ___) => _buildDefaultLogo(brandColor),
                  )
                else
                  _buildDefaultLogo(brandColor),
                if (!collapsed) ...[
                  const SizedBox(width: 10),
                  Expanded(
                    child: Text(
                      'EduOS',
                      style: TextStyle(color: textPrimary, fontWeight: FontWeight.w800, fontSize: 17),
                      overflow: TextOverflow.ellipsis,
                    ),
                  ),
                ],
                const Spacer(),
                GestureDetector(
                  onTap: onToggle,
                  child: Container(
                    margin: const EdgeInsets.only(right: 8),
                    padding: const EdgeInsets.all(5),
                    decoration: BoxDecoration(
                      color: isDark ? const Color(0xFF1F2937) : const Color(0xFFE2E8F0),
                      borderRadius: BorderRadius.circular(8),
                    ),
                    child: AnimatedRotation(
                      turns: collapsed ? 0.5 : 0,
                      duration: const Duration(milliseconds: 240),
                      child: Icon(Icons.chevron_left_rounded, size: 16, color: textMuted),
                    ),
                  ),
                ),
              ],
            ),
          ),
          Divider(color: borderColor, height: 1),
          const SizedBox(height: 6),
          Expanded(
            child: ListView(
              padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
              children: _allNavItems.map((item) => _DesktopNavItem(
                item: item,
                currentRoute: currentRoute,
                collapsed: collapsed,
                isDark: isDark,
                brandColor: brandColor,
              )).toList(),
            ),
          ),
          Divider(color: borderColor, height: 1),
          Padding(
            padding: const EdgeInsets.all(10),
            child: collapsed
                ? Column(
                    children: [
                      _ThemeBtn(isDark: isDark, ref: ref, brandColor: brandColor),
                      const SizedBox(height: 8),
                      CircleAvatar(
                        radius: 15,
                        backgroundColor: brandColor,
                        child: Text(
                          user?.firstName.substring(0, 1).toUpperCase() ?? 'U',
                          style: const TextStyle(color: Colors.white, fontWeight: FontWeight.bold, fontSize: 12),
                        ),
                      ),
                    ],
                  )
                : Row(
                    children: [
                      CircleAvatar(
                        radius: 16,
                        backgroundColor: brandColor,
                        child: Text(
                          user?.firstName.substring(0, 1).toUpperCase() ?? 'U',
                          style: const TextStyle(color: Colors.white, fontWeight: FontWeight.bold, fontSize: 13),
                        ),
                      ),
                      const SizedBox(width: 8),
                      Expanded(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text(user?.fullName ?? 'User', style: TextStyle(color: textPrimary, fontSize: 12, fontWeight: FontWeight.w600), overflow: TextOverflow.ellipsis),
                            Text(user?.email ?? '', style: TextStyle(color: textMuted, fontSize: 10), overflow: TextOverflow.ellipsis),
                          ],
                        ),
                      ),
                      _ThemeBtn(isDark: isDark, ref: ref, brandColor: brandColor),
                      GestureDetector(
                        onTap: () async {
                          await ref.read(authProvider.notifier).logout();
                          if (context.mounted) context.go(AppRoutes.login);
                        },
                        child: Padding(
                          padding: const EdgeInsets.all(4),
                          child: Icon(Icons.logout_rounded, color: textMuted, size: 16),
                        ),
                      ),
                    ],
                  ),
          ),
        ],
      ),
    );
  }

  Widget _buildDefaultLogo(Color brandColor) {
    return Container(
      width: 34,
      height: 34,
      decoration: BoxDecoration(
        gradient: LinearGradient(
          colors: [brandColor, brandColor.withValues(alpha: 0.8)],
          begin: Alignment.topLeft,
          end: Alignment.bottomRight,
        ),
        borderRadius: BorderRadius.circular(10),
      ),
      child: const Icon(Icons.school_rounded, color: Colors.white, size: 18),
    );
  }
}

class _DesktopNavItem extends StatefulWidget {
  final _NavItemData item;
  final String currentRoute;
  final bool collapsed;
  final bool isDark;
  final Color brandColor;
  const _DesktopNavItem({required this.item, required this.currentRoute, required this.collapsed, required this.isDark, required this.brandColor});

  @override
  State<_DesktopNavItem> createState() => _DesktopNavItemState();
}

class _DesktopNavItemState extends State<_DesktopNavItem> {
  bool _hovering = false;

  @override
  Widget build(BuildContext context) {
    final isActive = widget.currentRoute.startsWith(widget.item.route);
    final activeColor = widget.brandColor;
    final textColor = widget.isDark ? AppColors.textSecondaryDark : AppColors.textSecondaryLight;
    final hoverBg = widget.isDark ? Colors.white.withValues(alpha: 0.04) : Colors.black.withValues(alpha: 0.04);

    return Tooltip(
      message: widget.collapsed ? widget.item.label : '',
      preferBelow: false,
      child: MouseRegion(
        onEnter: (_) => setState(() => _hovering = true),
        onExit: (_) => setState(() => _hovering = false),
        child: GestureDetector(
          onTap: () { if (!isActive) context.go(widget.item.route); },
          child: AnimatedContainer(
            duration: const Duration(milliseconds: 150),
            margin: const EdgeInsets.only(bottom: 2),
            padding: EdgeInsets.symmetric(
              horizontal: widget.collapsed ? 0 : 10,
              vertical: 10,
            ),
            decoration: BoxDecoration(
              color: isActive
                  ? activeColor.withValues(alpha: 0.1)
                  : (_hovering ? hoverBg : Colors.transparent),
              borderRadius: BorderRadius.circular(10),
            ),
            child: widget.collapsed
                ? Center(
                    child: Icon(widget.item.icon, color: isActive ? activeColor : textColor, size: 19),
                  )
                : Row(
                    children: [
                      Icon(widget.item.icon, color: isActive ? activeColor : textColor, size: 17),
                      const SizedBox(width: 10),
                      Expanded(
                        child: Text(
                          widget.item.label,
                          style: TextStyle(
                            color: isActive ? activeColor : textColor,
                            fontSize: 13,
                            fontWeight: isActive ? FontWeight.w600 : FontWeight.w500,
                          ),
                        ),
                      ),
                      if (isActive)
                        Container(width: 5, height: 5, decoration: BoxDecoration(color: activeColor, shape: BoxShape.circle)),
                    ],
                  ),
          ),
        ),
      ),
    );
  }
}

class _DesktopTopBar extends ConsumerWidget {
  final String title;
  final List<Widget>? actions;
  final bool isDark;
  final Color borderColor;
  const _DesktopTopBar({required this.title, this.actions, required this.isDark, required this.borderColor});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final notifications = ref.watch(notificationProvider);
    final unread = notifications.where((n) => !n.isRead).length;
    final textPrimary = isDark ? Colors.white : AppColors.textPrimaryLight;
    final textMuted = isDark ? AppColors.textSecondaryDark : AppColors.textSecondaryLight;
    final barBg = isDark ? const Color(0xFF0D1117) : Colors.white;

    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 20, vertical: 14),
      decoration: BoxDecoration(
        color: barBg,
        border: Border(bottom: BorderSide(color: borderColor)),
      ),
      child: Row(
        children: [
          Text(title, style: TextStyle(color: textPrimary, fontSize: 17, fontWeight: FontWeight.w700)),
          const Spacer(),
          if (actions != null) ...actions!,
          const SizedBox(width: 10),
          GestureDetector(
            onTap: () => context.push(AppRoutes.notifications),
            child: Stack(
              clipBehavior: Clip.none,
              children: [
                Container(
                  padding: const EdgeInsets.all(7),
                  decoration: BoxDecoration(
                    color: isDark ? const Color(0xFF111827) : const Color(0xFFF8FAFC),
                    borderRadius: BorderRadius.circular(10),
                    border: Border.all(color: borderColor),
                  ),
                  child: Icon(Icons.notifications_outlined, color: textMuted, size: 19),
                ),
                if (unread > 0)
                  Positioned(
                    top: -3,
                    right: -3,
                    child: Container(
                      width: 8,
                      height: 8,
                      decoration: const BoxDecoration(color: Color(0xFFEF4444), shape: BoxShape.circle),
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

// ── Theme Button ───────────────────────────────────────────────────────────────

class _ThemeBtn extends StatelessWidget {
  final bool isDark;
  final WidgetRef ref;
  final Color brandColor;
  const _ThemeBtn({required this.isDark, required this.ref, required this.brandColor});

  @override
  Widget build(BuildContext context) {
    return GestureDetector(
      onTap: () => ref.read(themeProvider.notifier).toggleTheme(),
      child: Container(
        padding: const EdgeInsets.all(5),
        decoration: BoxDecoration(
          color: isDark ? const Color(0xFF1F2937) : const Color(0xFFE2E8F0),
          borderRadius: BorderRadius.circular(8),
        ),
        child: AnimatedSwitcher(
          duration: const Duration(milliseconds: 250),
          child: Icon(
            isDark ? Icons.wb_sunny_rounded : Icons.nightlight_round,
            key: ValueKey(isDark),
            size: 15,
            color: isDark ? const Color(0xFFF59E0B) : brandColor,
          ),
        ),
      ),
    );
  }
}


// ── Nav Data ───────────────────────────────────────────────────────────────────

class _NavItemData {
  final IconData icon;
  final String label;
  final String route;
  const _NavItemData(this.icon, this.label, this.route);
}

/// Items shown in the bottom nav bar (mobile) — max 5
const List<_NavItemData> _navItems = [
  _NavItemData(Icons.dashboard_rounded, 'Home', AppRoutes.dashboard),
  _NavItemData(Icons.calendar_view_day_rounded, 'Schedule', AppRoutes.schedule),
  _NavItemData(Icons.event_note_rounded, 'Attendance', AppRoutes.attendance),
  _NavItemData(Icons.assignment_rounded, 'Assignments', AppRoutes.assignments),
  _NavItemData(Icons.settings_rounded, 'Settings', AppRoutes.settings),
];

/// Full list shown in Drawer (mobile) and Sidebar (desktop)
const List<_NavItemData> _allNavItems = [
  _NavItemData(Icons.dashboard_rounded, 'Dashboard', AppRoutes.dashboard),
  _NavItemData(Icons.calendar_view_day_rounded, 'Schedule', AppRoutes.schedule),
  _NavItemData(Icons.campaign_rounded, 'Notice Board', AppRoutes.notifications),
  _NavItemData(Icons.event_note_rounded, 'Attendance', AppRoutes.attendance),
  _NavItemData(Icons.assignment_rounded, 'Assignments', AppRoutes.assignments),
  _NavItemData(Icons.settings_rounded, 'Settings', AppRoutes.settings),
];
