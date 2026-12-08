import 'dart:convert';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:shared_preferences/shared_preferences.dart';
import '../../core/network/api_client.dart';

class TenantBranding {
  final Color? primaryColor;
  final String? logoUrl;

  const TenantBranding({this.primaryColor, this.logoUrl});

  factory TenantBranding.fromJson(Map<String, dynamic> json) {
    Color? color;
    if (json['primary_color'] != null) {
      final hexString = json['primary_color'].toString();
      color = _colorFromHex(hexString);
    }
    return TenantBranding(
      primaryColor: color,
      logoUrl: json['logo_url'] as String?,
    );
  }

  Map<String, dynamic> toJson() {
    return {
      'primary_color': primaryColor != null ? '#${primaryColor!.toARGB32().toRadixString(16).padLeft(8, '0').substring(2)}' : null,
      'logo_url': logoUrl,
    };
  }

  static Color? _colorFromHex(String hexString) {
    final buffer = StringBuffer();
    if (hexString.length == 6 || hexString.length == 7) buffer.write('ff');
    buffer.write(hexString.replaceFirst('#', ''));
    final val = int.tryParse(buffer.toString(), radix: 16);
    if (val == null) return null;
    return Color(val);
  }
}

class BrandingNotifier extends StateNotifier<TenantBranding?> {
  final Ref ref;

  BrandingNotifier(this.ref) : super(null) {
    _loadFromPrefs();
  }

  Future<void> _loadFromPrefs() async {
    final prefs = await SharedPreferences.getInstance();
    final data = prefs.getString('tenant_branding');
    if (data != null) {
      try {
        state = TenantBranding.fromJson(jsonDecode(data));
      } catch (e) {
        // ignore
      }
    }
  }

  Future<void> fetchBranding() async {
    try {
      final dio = ref.read(dioProvider);
      final response = await dio.get('/branding/');
      if (response.statusCode == 200) {
        final branding = TenantBranding.fromJson(response.data);
        state = branding;
        final prefs = await SharedPreferences.getInstance();
        await prefs.setString('tenant_branding', jsonEncode(branding.toJson()));
      }
    } catch (e) {
      // Ignore if branding fetch fails
    }
  }

  Future<void> clearBranding() async {
    state = null;
    final prefs = await SharedPreferences.getInstance();
    await prefs.remove('tenant_branding');
  }
}

final brandingProvider = StateNotifierProvider<BrandingNotifier, TenantBranding?>((ref) {
  return BrandingNotifier(ref);
});
