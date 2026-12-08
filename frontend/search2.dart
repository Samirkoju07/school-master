import 'dart:io';

void main() {
  final dir = Directory('D:/school/eduos/frontend/lib');
  final files = dir.listSync(recursive: true).whereType<File>().where((f) => f.path.endsWith('.dart'));
  
  final out = File('D:/school/eduos/frontend/search_output.txt');
  final sb = StringBuffer();
  for (var file in files) {
    final content = file.readAsStringSync();
    if (content.contains('ExamResult') || content.contains('TeacherClass') || content.contains('subject_')) {
      sb.writeln(file.path);
    }
  }
  out.writeAsStringSync(sb.toString());
}
