import 'package:cloud_firestore/cloud_firestore.dart';
import 'package:firebase_auth/firebase_auth.dart';
import 'graduate_data.dart';

class CloudVersion {
  const CloudVersion(this.hash,this.data);
  final String? hash;
  final Map<String,String> data;
}
class CloudStore {
  CloudStore(this.uid);
  final String uid;
  final db=FirebaseFirestore.instance;
  void checkUser(){if(FirebaseAuth.instance.currentUser?.uid!=uid) throw StateError('帳號已切換');}
  DocumentReference<Map<String,dynamic>> doc(String id)=>db.collection('users').doc(uid).collection('graduationSync').doc(id);
  DocumentReference<Map<String,dynamic>> get head=>doc('head');
  Map<String,dynamic> validatedHead(DocumentSnapshot<Map<String,dynamic>> s) {
    final h=s.data();
    if(h==null || h['schema']!=1 || !intIn(h['count'],1,18) || h['hash'] is! String || !RegExp(r'^[a-f0-9]{64}$').hasMatch(h['hash'] as String)) throw const FormatException('雲端版本格式錯誤');
    return h;
  }
  Stream<DocumentSnapshot<Map<String,dynamic>>> watch()=>head.snapshots(includeMetadataChanges:true).where((s)=>!s.metadata.isFromCache&&!s.metadata.hasPendingWrites);
  Future<CloudVersion> read() async {
    checkUser();
    const options=GetOptions(source:Source.server);
    for(var a=0;a<3;a++){
      final first=await head.get(options);
      checkUser();
      if(!first.exists) return const CloudVersion(null,{});
      final h=validatedHead(first);
      final hash=h['hash'] as String;
      final parts=await Future.wait(List.generate(h['count'] as int,(i)=>doc('chunk-$i').get(options)));
      final last=await head.get(options);
      checkUser();
      if(!last.exists || last.data()?['hash']!=hash || parts.any((p)=>!p.exists||p.data()?['hash']!=hash||p.data()?['payload'] is! String)) continue;
      return CloudVersion(hash,decodeChunks(hash,parts.map((p)=>p.data()!['payload'] as String).toList()));
    }
    throw StateError('資料正在更新，請重新整理');
  }
  Future<void> write(Map<String,String> data,String? expected) async {
    checkUser();
    final chunks=encodeChunks(data),hash=digest(data);
    await db.runTransaction((tx) async {
      checkUser();
      final old=await tx.get(head);
      final h=old.exists?validatedHead(old):null;
      if(h?['hash']!=expected) throw StateError('另一部裝置已更新，重新載入後再操作');
      for(var i=0;i<chunks.length;i++){tx.set(doc('chunk-$i'),{'hash':hash,'payload':chunks[i]});}
      for(var i=chunks.length;i<(h?['count'] as int? ??0);i++){tx.delete(doc('chunk-$i'));}
      tx.set(head,{'schema':1,'hash':hash,'count':chunks.length,'updatedAt':FieldValue.serverTimestamp()});
    });
  }
}
