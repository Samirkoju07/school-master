import 'dart:convert';
import 'package:dio/dio.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:web_socket_channel/web_socket_channel.dart';
import '../../core/network/api_client.dart';
import '../../engines/auth/auth_provider.dart';

class NotificationModel {
  final String id;
  final String type;
  final String title;
  final String message;
  final bool isRead;
  final DateTime createdAt;

  NotificationModel({
    required this.id,
    required this.type,
    required this.title,
    required this.message,
    required this.isRead,
    required this.createdAt,
  });

  factory NotificationModel.fromJson(Map<String, dynamic> json) {
    return NotificationModel(
      id: json['id'],
      type: json['type'],
      title: json['title'],
      message: json['message'],
      isRead: json['is_read'] ?? false,
      createdAt: DateTime.parse(json['created_at']),
    );
  }
}

class NotificationRepository {
  final Dio _dio;
  NotificationRepository(this._dio);

  Future<List<NotificationModel>> getNotifications() async {
    final res = await _dio.get('/notifications/');
    return (res.data as List).map((x) => NotificationModel.fromJson(x)).toList();
  }

  Future<void> markAsRead(String id) async {
    await _dio.patch('/notifications/$id/read');
  }

  Future<void> broadcastNotice(String title, String message, String? classId) async {
    await _dio.post('/notifications/broadcast', data: {
      'title': title,
      'message': message,
      if (classId != null) 'class_id': classId,
    });
  }
}

final notificationRepositoryProvider = Provider((ref) => NotificationRepository(ref.watch(dioProvider)));

class NotificationNotifier extends StateNotifier<List<NotificationModel>> {
  final NotificationRepository _repo;
  WebSocketChannel? _channel;
  
  NotificationNotifier(this._repo) : super([]) {
    _load();
  }

  Future<void> _load() async {
    try {
      final notifs = await _repo.getNotifications();
      state = notifs;
    } catch (e) {
      // Handle error
    }
  }

  void connectWebSocket(String token) {
    if (_channel != null) return;
    
    // Replace with your actual backend host
    final wsUrl = Uri.parse('ws://10.0.2.2:8000/api/v1/notifications/ws?token=$token');
    _channel = WebSocketChannel.connect(wsUrl);
    
    _channel!.stream.listen((message) {
      final decoded = jsonDecode(message);
      if (decoded['event'] == 'new_notification') {
        final newNotif = NotificationModel.fromJson(decoded['data']);
        state = [newNotif, ...state];
      }
    });
  }

  void disconnectWebSocket() {
    _channel?.sink.close();
    _channel = null;
  }

  Future<void> markAsRead(String id) async {
    await _repo.markAsRead(id);
    state = state.map((n) {
      if (n.id == id) {
        return NotificationModel(
          id: n.id,
          type: n.type,
          title: n.title,
          message: n.message,
          isRead: true,
          createdAt: n.createdAt,
        );
      }
      return n;
    }).toList();
  }

  Future<void> broadcastNotice(String title, String message, String? classId) async {
    await _repo.broadcastNotice(title, message, classId);
  }

  
  @override
  void dispose() {
    disconnectWebSocket();
    super.dispose();
  }
}

final notificationProvider = StateNotifierProvider<NotificationNotifier, List<NotificationModel>>((ref) {
  final repo = ref.watch(notificationRepositoryProvider);
  final notifier = NotificationNotifier(repo);
  
  // Watch auth state to connect/disconnect socket automatically
  ref.listen<AuthState>(authProvider, (previous, next) {
    if (next.status == AuthStatus.authenticated) {
      getToken().then((token) {
        if (token != null) notifier.connectWebSocket(token);
      });
    } else {
      notifier.disconnectWebSocket();
    }
  });
  
  // Initial connection if already authenticated
  final authState = ref.read(authProvider);
  if (authState.status == AuthStatus.authenticated) {
    getToken().then((token) {
      if (token != null) notifier.connectWebSocket(token);
    });
  }

  return notifier;
});
