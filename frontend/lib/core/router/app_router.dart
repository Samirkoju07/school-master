import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../engines/auth/auth_provider.dart';
import '../../features/auth/presentation/pages/login_page.dart';
import '../../features/auth/presentation/pages/splash_page.dart';
import '../../features/auth/presentation/pages/force_password_change_page.dart';
import '../../features/dashboard/presentation/pages/dashboard_page.dart';
import '../../features/attendance/presentation/pages/attendance_page.dart';
import '../../features/attendance/presentation/pages/schedule_page.dart';
import '../../features/assignment/presentation/pages/assignments_page.dart';
import '../../features/assignment/presentation/pages/create_assignment_page.dart';
import '../../features/assignment/presentation/pages/assignment_detail_page.dart';
import '../../engines/assignment/assignment_repository.dart';
import '../../features/settings/presentation/pages/settings_page.dart';
import '../../features/notification/presentation/pages/notification_page.dart';
import '../../features/notification/presentation/pages/create_notice_page.dart';

import '../../features/exams/presentation/pages/exam_results_page.dart';
import '../../features/student/presentation/pages/my_assignments_page.dart';
import '../../features/student/presentation/pages/my_attendance_page.dart';
import '../../features/finance/presentation/pages/my_fees_page.dart';
import '../../features/notices/presentation/pages/noticeboard_page.dart';

import '../../features/teacher/presentation/pages/my_classes_page.dart';
import '../../features/teacher/presentation/pages/take_attendance_page.dart';
import '../../features/teacher/presentation/pages/enter_exam_results_page.dart';

import '../../features/profile/presentation/pages/id_card_page.dart';

import '../../features/parent/presentation/pages/parent_dashboard_page.dart';
import '../../features/parent/presentation/pages/child_details_page.dart';
import '../../engines/parent/parent_repository.dart';

/// Route names as constants to avoid typos
class AppRoutes {
  static const splash = '/';
  static const login = '/login';
  static const changePassword = '/change-password';
  static const dashboard = '/dashboard';
  static const attendance = '/attendance';
  static const schedule = '/schedule';
  static const assignments = '/assignments';
  static const assignmentDetail = '/assignments/detail';
  static const createAssignment = '/assignments/create';
  static const settings = '/settings';
  static const profile = '/profile';
  static const notifications = '/notifications';
  static const createNotice = '/create-notice';
  static const noticeboard = '/noticeboard';

  // Student routes
  static const studentResults = '/student/results';
  static const studentAssignments = '/student/assignments';
  static const studentAttendance = '/student/attendance';
  static const studentFees = '/student/fees';

  // Teacher routes
  static const teacherClasses = '/teacher/classes';
  static const teacherTakeAttendance = '/teacher/take-attendance';
  static const teacherExamResults = '/teacher/exam-results';

  // Parent routes
  static const parentDashboard = '/parent/dashboard';
  static const childDetails = '/parent/child';
  
  // Profile / ID Card
  static const idCard = '/id-card';
}

// A ChangeNotifier that listens to auth state changes and notifies GoRouter.
class _AuthNotifierBridge extends ChangeNotifier {
  _AuthNotifierBridge(this._ref) {
    _ref.listen<AuthState>(authProvider, (_, __) => notifyListeners());
  }
  final Ref _ref;
}

final appRouterProvider = Provider<GoRouter>((ref) {
  final bridge = _AuthNotifierBridge(ref);

  return GoRouter(
    initialLocation: AppRoutes.splash,
    debugLogDiagnostics: true,
    refreshListenable: bridge,
    redirect: (context, state) {
      final status = ref.read(authProvider).status;
      final location = state.matchedLocation;

      // Still loading — stay on splash
      if (status == AuthStatus.loading) {
        return location == AppRoutes.splash ? null : AppRoutes.splash;
      }

      // Authenticated — redirect away from splash/login
      if (status == AuthStatus.authenticated) {
        final user = ref.read(authProvider).user;
        final forcePasswordChange = user?.forcePasswordChange ?? false;
        
        // If they need to change their password, and they aren't already on that screen
        if (forcePasswordChange) {
          if (location != AppRoutes.changePassword) {
            return AppRoutes.changePassword;
          }
          return null; // Already on the change password screen
        }

        // If they are on change password but don't need it, send them home
        if (location == AppRoutes.changePassword && !forcePasswordChange) {
           final role = user?.role;
           return role == 'parent' ? AppRoutes.parentDashboard : AppRoutes.dashboard;
        }

        if (location == AppRoutes.splash || location == AppRoutes.login) {
          final role = user?.role;
          if (role == 'parent') {
            return AppRoutes.parentDashboard;
          }
          return AppRoutes.dashboard;
        }
        return null;
      }

      // Unauthenticated — send to login unless already there
      if (location != AppRoutes.login) {
        return AppRoutes.login;
      }
      return null;
    },
    routes: [
      GoRoute(
        path: AppRoutes.splash,
        builder: (context, state) => const SplashPage(),
      ),
      GoRoute(
        path: AppRoutes.login,
        builder: (context, state) => const LoginPage(),
      ),
      GoRoute(
        path: AppRoutes.changePassword,
        builder: (context, state) => const ForcePasswordChangePage(),
      ),
      GoRoute(
        path: AppRoutes.dashboard,
        builder: (context, state) => const DashboardPage(),
      ),
      GoRoute(
        path: AppRoutes.idCard,
        builder: (context, state) => const IdCardPage(),
      ),
      GoRoute(
        path: AppRoutes.attendance,
        builder: (context, state) => const AttendancePage(),
      ),
      GoRoute(
        path: AppRoutes.schedule,
        builder: (context, state) => const SchedulePage(),
      ),
      GoRoute(
        path: AppRoutes.assignments,
        builder: (context, state) => const AssignmentsPage(),
      ),
      GoRoute(
        path: AppRoutes.assignmentDetail,
        builder: (context, state) => AssignmentDetailPage(
          assignment: state.extra as Assignment,
        ),
      ),
      GoRoute(
        path: AppRoutes.createAssignment,
        builder: (context, state) => const CreateAssignmentPage(),
      ),
      GoRoute(
        path: AppRoutes.settings,
        builder: (context, state) => const SettingsPage(),
      ),
      GoRoute(
        path: AppRoutes.notifications,
        builder: (context, state) => const NotificationPage(),
      ),
      GoRoute(
        path: AppRoutes.createNotice,
        builder: (context, state) => const CreateNoticePage(),
      ),
      GoRoute(
        path: AppRoutes.noticeboard,
        builder: (context, state) => const NoticeboardPage(),
      ),
      GoRoute(
        path: AppRoutes.studentResults,
        builder: (context, state) => const ExamResultsPage(),
      ),
      GoRoute(
        path: AppRoutes.studentAssignments,
        builder: (context, state) => const MyAssignmentsPage(),
      ),
      GoRoute(
        path: AppRoutes.studentAttendance,
        builder: (context, state) => const MyAttendancePage(),
      ),
      GoRoute(
        path: AppRoutes.studentFees,
        builder: (context, state) => const MyFeesPage(),
      ),
      GoRoute(
        path: AppRoutes.teacherClasses,
        builder: (context, state) => const MyClassesPage(),
      ),
      GoRoute(
        path: AppRoutes.teacherTakeAttendance,
        builder: (context, state) => const TakeAttendancePage(),
      ),
      GoRoute(
        path: AppRoutes.teacherExamResults,
        builder: (context, state) => const EnterExamResultsPage(),
      ),
      GoRoute(
        path: AppRoutes.parentDashboard,
        builder: (context, state) => const ParentDashboardPage(),
      ),
      GoRoute(
        path: AppRoutes.childDetails,
        builder: (context, state) => ChildDetailsPage(
          childProfile: state.extra as ChildProfile,
        ),
      ),
    ],
  );
});
