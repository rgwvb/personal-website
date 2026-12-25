// Placeholder intentionally fails closed. Replace using FlutterFire CLI:
// flutterfire configure --project=system-aeust --platforms=android,ios
import 'package:firebase_core/firebase_core.dart';
class DefaultFirebaseOptions {
  static FirebaseOptions get currentPlatform =>
      throw StateError('請先執行 flutterfire configure，產生 Android / iOS Firebase 設定');
}
