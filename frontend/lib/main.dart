import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import 'core/router/app_router.dart';
import 'core/theme/app_theme.dart';
import 'core/theme/theme_provider.dart';
import 'engines/branding/branding_provider.dart';

void main() async {
  WidgetsFlutterBinding.ensureInitialized();

  final container = ProviderContainer();
  await container.read(themeProvider.notifier).init();
  // Ensure branding is loaded from shared prefs on app start if available
  // The notifier constructor does this via _loadFromPrefs, but we might want to wait.
  // It's mostly synchronous after shared_prefs init, but we'll let it be.

  runApp(
    UncontrolledProviderScope(
      container: container,
      child: const EduOSApp(),
    ),
  );
}

class EduOSApp extends ConsumerWidget {
  const EduOSApp({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final router = ref.watch(appRouterProvider);
    final themeMode = ref.watch(themeProvider);
    final branding = ref.watch(brandingProvider);

    return MaterialApp.router(
      title: 'EduOS',
      debugShowCheckedModeBanner: false,
      theme: AppTheme.lightTheme(branding?.primaryColor),
      darkTheme: AppTheme.darkTheme(branding?.primaryColor),
      themeMode: themeMode,
      routerConfig: router,
    );
  }
}

