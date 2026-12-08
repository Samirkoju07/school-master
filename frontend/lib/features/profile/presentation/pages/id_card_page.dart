
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../../../shared/widgets/app_scaffold.dart';
import '../../../../engines/auth/auth_repository.dart';

class IdCardPage extends ConsumerWidget {
  const IdCardPage({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final profileAsync = ref.watch(myOrgProfileProvider);

    return AppScaffold(
      title: 'My ID Card',
      child: profileAsync.when(
        data: (profile) => _IdCardView(profile: profile),
        loading: () => const Center(
          child: CircularProgressIndicator(),
        ),
        error: (error, _) => Center(
          child: Padding(
            padding: const EdgeInsets.all(24),
            child: Column(
              mainAxisAlignment: MainAxisAlignment.center,
              children: [
                const Icon(
                  Icons.error_outline,
                  size: 48,
                  color: Colors.redAccent,
                ),
                const SizedBox(height: 16),
                Text(
                  'Could not load profile',
                  style: Theme.of(context).textTheme.titleMedium,
                ),
                const SizedBox(height: 8),
                Text(
                  error.toString(),
                  textAlign: TextAlign.center,
                  style: Theme.of(context)
                      .textTheme
                      .bodySmall
                      ?.copyWith(color: Colors.grey),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}

class _IdCardView extends StatelessWidget {
  final OrgProfile profile;

  const _IdCardView({required this.profile});

  @override
  Widget build(BuildContext context) {
    final screenWidth = MediaQuery.of(context).size.width;
    final cardWidth = (screenWidth - 48).clamp(240.0, 380.0);
    final cardHeight = cardWidth * 1.588;

    const primaryColor = Color(0xFF4F46E5);

    return SingleChildScrollView(
      padding: const EdgeInsets.symmetric(horizontal: 24, vertical: 32),
      child: Column(
        children: [
          Text(
            'Your Digital ID Card',
            style: Theme.of(context)
                .textTheme
                .headlineSmall
                ?.copyWith(fontWeight: FontWeight.bold),
          ),
          const SizedBox(height: 6),
          Text(
            'CR80 Standard Card Size',
            style: Theme.of(context)
                .textTheme
                .bodySmall
                ?.copyWith(color: Colors.grey),
          ),
          const SizedBox(height: 32),

          Hero(
            tag: 'id_card_${profile.id}',
            child: _NativeIdCard(
              profile: profile,
              width: cardWidth,
              height: cardHeight,
              primaryColor: primaryColor,
            ),
          ),

          const SizedBox(height: 32),

          Container(
            padding: const EdgeInsets.all(16),
            decoration: BoxDecoration(
              color: Colors.grey.withValues(alpha: 0.08),
              borderRadius: BorderRadius.circular(16),
              border: Border.all(
                color: Colors.grey.withValues(alpha: 0.12),
              ),
            ),
            child: Column(
              children: [
                const Icon(
                  Icons.info_outline,
                  size: 20,
                  color: Colors.grey,
                ),
                const SizedBox(height: 8),
                Text(
                  'This is your official digital ID card. '
                  'Show it to verify your identity within the institution.',
                  textAlign: TextAlign.center,
                  style: Theme.of(context)
                      .textTheme
                      .bodySmall
                      ?.copyWith(color: Colors.grey[600]),
                ),
              ],
            ),
          ),
          const SizedBox(height: 40),
        ],
      ),
    );
  }
}

class _NativeIdCard extends StatelessWidget {
  final OrgProfile profile;
  final double width;
  final double height;
  final Color primaryColor;

  const _NativeIdCard({
    required this.profile,
    required this.width,
    required this.height,
    required this.primaryColor,
  });

  @override
  Widget build(BuildContext context) {
    final topBandHeight = height * 0.30;
    final photoSize = width * 0.38;
    final isStaff = profile.staffType != null;

    return Container(
      width: width,
      height: height,
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(18),
        boxShadow: [
          BoxShadow(
            color: primaryColor.withValues(alpha: 0.25),
            blurRadius: 30,
            spreadRadius: 2,
            offset: const Offset(0, 12),
          ),
          BoxShadow(
            color: Colors.black.withValues(alpha: 0.08),
            blurRadius: 10,
            offset: const Offset(0, 4),
          ),
        ],
      ),
      clipBehavior: Clip.antiAlias,
      child: Stack(
        children: [
          Positioned(
            top: 0,
            left: 0,
            right: 0,
            height: topBandHeight,
            child: Container(
              decoration: BoxDecoration(
                gradient: LinearGradient(
                  colors: [
                    primaryColor,
                    primaryColor.withValues(alpha: 0.75),
                  ],
                  begin: Alignment.topLeft,
                  end: Alignment.bottomRight,
                ),
              ),
            ),
          ),

          Positioned(
            top: -width * 0.15,
            right: -width * 0.1,
            child: Container(
              width: width * 0.45,
              height: width * 0.45,
              decoration: BoxDecoration(
                shape: BoxShape.circle,
                color: Colors.white.withValues(alpha: 0.1),
              ),
            ),
          ),

          Positioned(
            top: width * 0.05,
            left: -width * 0.12,
            child: Container(
              width: width * 0.3,
              height: width * 0.3,
              decoration: BoxDecoration(
                shape: BoxShape.circle,
                color: Colors.white.withValues(alpha: 0.07),
              ),
            ),
          ),

          Positioned(
            bottom: 0,
            left: 0,
            right: 0,
            height: 4,
            child: Container(color: primaryColor),
          ),

          Padding(
            padding: EdgeInsets.symmetric(horizontal: width * 0.06),
            child: Column(
              children: [
                SizedBox(height: topBandHeight * 0.12),

                Text(
                  'STUDENT IDENTITY CARD',
                  style: TextStyle(
                    color: Colors.white,
                    fontSize: width * 0.047,
                    fontWeight: FontWeight.w800,
                    letterSpacing: 1.2,
                  ),
                ),

                SizedBox(height: topBandHeight * 0.08),

                Container(
                  width: photoSize,
                  height: photoSize,
                  decoration: BoxDecoration(
                    borderRadius: BorderRadius.circular(14),
                    border: Border.all(
                      color: Colors.white,
                      width: 3,
                    ),
                    boxShadow: [
                      BoxShadow(
                        color: Colors.black.withValues(alpha: 0.18),
                        blurRadius: 12,
                        offset: const Offset(0, 4),
                      ),
                    ],
                  ),
                  clipBehavior: Clip.antiAlias,
                  child: profile.photoUrl != null &&
                          profile.photoUrl!.isNotEmpty
                      ? Image.network(
                          profile.photoUrl!,
                          fit: BoxFit.cover,
                          errorBuilder: (_, __, ___) =>
                              _photoPlaceholder(photoSize),
                        )
                      : _photoPlaceholder(photoSize),
                ),

                SizedBox(height: height * 0.025),

                Text(
                  profile.fullName.toUpperCase(),
                  textAlign: TextAlign.center,
                  style: TextStyle(
                    fontSize: width * 0.055,
                    fontWeight: FontWeight.w900,
                    color: const Color(0xFF1A1A2E),
                    letterSpacing: 0.8,
                    height: 1.1,
                  ),
                ),

                SizedBox(height: height * 0.008),

                Container(
                  padding: EdgeInsets.symmetric(
                    horizontal: width * 0.04,
                    vertical: 2,
                  ),
                  decoration: BoxDecoration(
                    color: primaryColor.withValues(alpha: 0.12),
                    borderRadius: BorderRadius.circular(20),
                  ),
                  child: Text(
                    isStaff
                        ? (profile.staffType ?? 'Staff').toUpperCase()
                        : 'STUDENT',
                    style: TextStyle(
                      fontSize: width * 0.032,
                      fontWeight: FontWeight.w700,
                      color: primaryColor,
                      letterSpacing: 1.5,
                    ),
                  ),
                ),

                SizedBox(height: height * 0.022),

                Divider(
                  color: Colors.grey.withValues(alpha: 0.15),
                  thickness: 1,
                ),

                SizedBox(height: height * 0.012),

                Expanded(
                  child: Column(
                    children: [
                      _infoRow('ID No.', profile.idNumber, width, bold: true),
                      if (profile.className != null)
                        _infoRow('Class', profile.className!, width),
                      if (profile.designation != null)
                        _infoRow(
                          'Designation',
                          profile.designation!,
                          width,
                        ),
                      if (profile.dateOfBirth != null)
                        _infoRow('D.O.B.', profile.dateOfBirth!, width),
                      if (profile.bloodGroup != null)
                        _infoRow(
                          'Blood Grp',
                          profile.bloodGroup!,
                          width,
                          isRed: true,
                        ),
                      if (profile.phone != null)
                        _infoRow('Phone', profile.phone!, width),
                      if (profile.guardianName != null)
                        _infoRow(
                          'Guardian',
                          profile.guardianName!,
                          width,
                        ),
                      if (profile.guardianPhone != null)
                        _infoRow(
                          'Contact',
                          profile.guardianPhone!,
                          width,
                        ),
                      if (profile.address != null)
                        _infoRow(
                          'Address',
                          profile.address!,
                          width,
                          isAddress: true,
                        ),
                    ],
                  ),
                ),

                SizedBox(height: height * 0.018),
              ],
            ),
          ),
        ],
      ),
    );
  }

  // Fixed: photoSize and primaryColor are passed as parameters.
  Widget _photoPlaceholder(double photoSize) {
    return Container(
      color: const Color(0xFFE8EAF6),
      child: Center(
        child: Text(
          '${profile.firstName.isNotEmpty ? profile.firstName[0] : ''}'
          '${profile.lastName.isNotEmpty ? profile.lastName[0] : ''}',
          style: TextStyle(
            fontSize: photoSize * 0.4,
            fontWeight: FontWeight.w300,
            color: primaryColor,
          ),
        ),
      ),
    );
  }

  Widget _infoRow(
    String label,
    String value,
    double cardWidth, {
    bool bold = false,
    bool isRed = false,
    bool isAddress = false,
  }) {
    return Padding(
      padding: EdgeInsets.symmetric(vertical: height * 0.005),
      child: Row(
        crossAxisAlignment: isAddress
            ? CrossAxisAlignment.start
            : CrossAxisAlignment.center,
        children: [
          SizedBox(
            width: cardWidth * 0.28,
            child: Text(
              label,
              style: TextStyle(
                fontSize: cardWidth * 0.033,
                color: Colors.grey[500],
                fontWeight: FontWeight.w500,
              ),
            ),
          ),
          Expanded(
            child: Text(
              value,
              textAlign: TextAlign.right,
              maxLines: isAddress ? 2 : 1,
              overflow: TextOverflow.ellipsis,
              style: TextStyle(
                fontSize: cardWidth * 0.034,
                fontWeight: bold ? FontWeight.w800 : FontWeight.w600,
                color: isRed
                    ? Colors.red[700]
                    : const Color(0xFF1A1A2E),
              ),
            ),
          ),
        ],
      ),
    );
  }
}
