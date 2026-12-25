import 'dart:convert';
import 'dart:io';
import 'package:flutter_test/flutter_test.dart';
import 'package:graduation_flutter/graduate_data.dart';
void main(){
 test('decodes exact web fixture and preserves unrelated data',(){
   final f=jsonDecode(File('test/web_fixture.json').readAsStringSync()) as Map;
   final d=Map<String,String>.from(f['data'] as Map);
   final hash=f['hash'] as String;
   expect(digest(d),hash);
   expect(decodeChunks(hash,List<String>.from(f['chunks'] as List)),d);
   final g=GraduationData(d);
   expect(g.passed,3);
   final changed=g.updateStatus(0,1);
   expect(changed['hank113mineAudit'],d['hank113mineAudit']);
   expect(GraduationData(changed).passed,0);
   expect(GraduationData(changed).projected,3);
   expect(()=>decodeChunks(hash,encodeChunks(changed)),throwsFormatException);
 });
 test('template credit calculation caps four core categories',(){
   final g=GraduationData({'aeust-general':'false','hank113mine':jsonEncode([{'n':'A','u':3,'t':0,'k':1,'g':0,'s':2},{'n':'B','u':2,'t':1,'k':1,'g':0,'s':2},{'n':'C','u':2,'t':1,'k':1,'g':1,'s':2}])});
   expect(g.progress({2})[1],4);
 });
}
