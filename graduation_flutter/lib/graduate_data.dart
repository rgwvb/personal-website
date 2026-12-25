import 'dart:convert';
import 'dart:math' as math;
import 'package:crypto/crypto.dart';

const keys = ['aeust-general','aeust-settings','aeust-credits','aeust-creditsAudit','aeust-creditsminorTarget','hank113mine','hank113mineAudit','hank113mineminorTarget'];
const categories = ['基礎通識','核心通識','博雅通識','專業必修','專業選修','零學分課','輔系'];
const statuses = ['未修','修習中','已通過','未通過','預排'];
const terms = ['一上','一下','二上','二下','三上','三下','四上','四下'];
const maxBytes = 2600000;
const chunkSize = 150000;
bool intIn(dynamic n,int lo,int hi) => n is int && n >= lo && n <= hi;
Map<String,String> ordered(Map<String,String> data) {
  if(data.keys.any((k)=>!keys.contains(k))) throw const FormatException('未知資料欄位');
  final result = <String,String>{};
  for(final k in keys) {
    if(!data.containsKey(k)) continue;
    final raw=data[k]!;
    final v=jsonDecode(raw);
    if(k=='aeust-general') {
      if(v is! bool) throw const FormatException('模式格式錯誤');
    } else if(k=='aeust-settings') {
      if(v is! Map || v['dept'] is! String || (v['dept'] as String).length>40 || !intIn(v['year'],100,150) || v['goals'] is! List || (v['goals'] as List).length!=5 || !(v['goals'] as List).every((x)=>intIn(x,0,300))) throw const FormatException('學系設定錯誤');
    } else if(k.endsWith('minorTarget')) {
      if(!intIn(v,20,100)) throw const FormatException('輔系目標錯誤');
    } else if(k.endsWith('Audit')) {
      // Audit records are not edited by this client; preserve exact raw JSON.
      if(v is! Map || v['logs'] is! List || v['courses'] is! List) throw const FormatException('畢業門檻格式錯誤');
    } else {
      if(v is! List || v.length>10000 || !v.every((x)=>x is Map && x['n'] is String && (x['n'] as String).isNotEmpty && (x['n'] as String).length<=200 && intIn(x['u'],0,12) && intIn(x['t'],0,7) && intIn(x['k'],0,6) && intIn(x['s'],0,4) && (x['g']==null || intIn(x['g'],0,11)) && (x['id']==null || x['id'] is String && RegExp(r'^[A-Za-z0-9_-]+$').hasMatch(x['id'])) && ['grade','actual','mid','code','im','dir'].every((p)=>x[p]==null || x[p] is String) && (x['im']==null || ['必修','選修','待確認'].contains(x['im'])))) throw const FormatException('課程格式錯誤');
    }
    result[k]=raw;
  }
  if(utf8.encode(jsonEncode(result)).length>maxBytes) throw const FormatException('同步容量超出限制');
  return result;
}
String digest(Map<String,String> data)=>sha256.convert(utf8.encode(jsonEncode(ordered(data)))).toString();
List<String> encodeChunks(Map<String,String> data) {
  final s=jsonEncode(ordered(data)); final result=<String>[];
  var i=0;
  while(i<s.length) {
    var end=math.min(i+chunkSize,s.length);
    if(end<s.length && s.codeUnitAt(end-1)>=0xD800 && s.codeUnitAt(end-1)<=0xDBFF) end--;
    result.add(s.substring(i,end)); i=end;
  }
  return result;
}
Map<String,String> decodeChunks(String expected,List<String> parts){
  if(parts.isEmpty || parts.length>18 || !RegExp(r'^[a-f0-9]{64}$').hasMatch(expected)) throw const FormatException('雲端格式錯誤');
  final decoded=Map<String,String>.from(jsonDecode(parts.join()) as Map);
  final validated=ordered(decoded);
  if(digest(validated)!=expected) throw const FormatException('雲端校驗失敗');
  return validated;
}
class GraduationData {
  GraduationData(this.raw);
  final Map<String,String> raw;
  dynamic get(String key)=>raw[key]==null?null:jsonDecode(raw[key]!);
  bool get general => get('aeust-general') as bool? ?? (raw['hank113mine']==null);
  String get courseKey=>general?'aeust-credits':'hank113mine';
  Map<String,dynamic> get settings=>Map<String,dynamic>.from(get('aeust-settings') as Map? ?? {'dept':'','year':115,'goals':[0,0,0,0,0]});
  List<int> get goals=>general?List<int>.from(settings['goals'] as List):[12,8,8,58,42];
  List<Map<String,dynamic>> get courses=> (get(courseKey) as List? ?? []).map((x)=>Map<String,dynamic>.from(x as Map)).toList();
  List<int> progress(Set<int> allowed) {
    final rows=courses.where((r)=>allowed.contains(r['s'])).toList();
    int sum(bool Function(Map<String,dynamic>) filter)=>rows.where(filter).fold(0,(int a,x)=>a+(x['u'] as int));
    final out=List.generate(5,(i)=>math.min(goals[i],sum((r)=>r['k']==i)));
    if(!general) out[1]=List.generate(4,(i)=>math.min(2,sum((r)=>r['g']==i))).fold(0,(a,b)=>a+b);
    return out;
  }
  int get target=>goals.fold(0,(a,b)=>a+b);
  int get passed=>progress({2}).fold(0,(a,b)=>a+b);
  int get projected=>progress({1,2,4}).fold(0,(a,b)=>a+b);
  int get minorTarget=>get('${courseKey}minorTarget') as int? ??20;
  int minor(Set<int> status)=>courses.where((r)=>r['k']==6 && status.contains(r['s']) && (r['im']=='必修'||r['im']=='選修'||r['im']==null&&(r['code']=='1IM1065'||r['n']=='工業管理導論'))).fold(0,(int a,r)=>a+(r['u'] as int));
  Map<String,String> updateStatus(int index,int status){
    if(!intIn(status,0,4)) throw const FormatException('狀態錯誤');
    final rows=courses; rows[index]['s']=status;
    return ordered({...raw,courseKey:jsonEncode(rows)});
  }
}
