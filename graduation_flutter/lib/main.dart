import 'dart:async';
import 'package:flutter/material.dart';
import 'package:firebase_core/firebase_core.dart';
import 'package:firebase_auth/firebase_auth.dart';
import 'package:cloud_firestore/cloud_firestore.dart';
import 'package:google_sign_in/google_sign_in.dart';
import 'package:url_launcher/url_launcher.dart';
import 'firebase_options.dart';
import 'graduate_data.dart';
import 'cloud_store.dart';

final website=Uri.parse('https://rgwvb.github.io/personal-website/graduation/');
Future<void> openWeb() async {await launchUrl(website,mode:LaunchMode.externalApplication);}
void main() async {
  WidgetsFlutterBinding.ensureInitialized();
  String? failure;
  try {await Firebase.initializeApp(options:DefaultFirebaseOptions.currentPlatform); FirebaseFirestore.instance.settings=const Settings(persistenceEnabled:false);}
  catch(_){failure='尚未完成 Firebase 原生 App 設定。可先使用示範畫面，正式同步需完成專案設定。';}
  runApp(GraduationApp(failure:failure));
}
class GraduationApp extends StatelessWidget {
  const GraduationApp({super.key,this.failure});
  final String? failure;
  @override Widget build(BuildContext context)=>MaterialApp(
    title:'畢業進度',debugShowCheckedModeBanner:false,
    theme:ThemeData(colorScheme:ColorScheme.fromSeed(seedColor:const Color(0xff165b81)),useMaterial3:true,scaffoldBackgroundColor:const Color(0xfff1f5f8)),
    home:failure!=null?LoginPage(failure:failure):StreamBuilder<User?>(stream:FirebaseAuth.instance.authStateChanges(),builder:(context,s){
      if(s.connectionState==ConnectionState.waiting)return const Scaffold(body:Center(child:CircularProgressIndicator()));
      if(s.hasError)return const LoginPage(failure:'登入服務無法使用，請稍後重新開啟。');
      final u=s.data; return u==null?const LoginPage():Dashboard(key:ValueKey(u.uid),user:u);
    }),
  );
}
bool googleReady=false;
class LoginPage extends StatefulWidget {
  const LoginPage({super.key,this.failure});
  final String? failure;
  @override State<LoginPage> createState()=>_LoginPageState();
}
class _LoginPageState extends State<LoginPage>{
  final email=TextEditingController(),password=TextEditingController();
  bool busy=false,show=false; String? notice;
  @override void dispose(){email.dispose();password.dispose();super.dispose();}
  Future<void> run(Future<void> Function() action)async{
    if(busy)return;setState((){busy=true;notice=null;});
    try{await action();}
    on FirebaseAuthException catch(e){if(mounted)setState(()=>notice=switch(e.code){'invalid-credential'=>'電子郵件或密碼不正確','email-already-in-use'=>'此電子郵件已有帳號，請登入','weak-password'=>'請使用至少 6 個字元的密碼','invalid-email'=>'請輸入有效的電子郵件','account-exists-with-different-credential'=>'請使用原登入方式，不要另建帳號','network-request-failed'=>'網路連線失敗',_=>'登入服務暫時無法完成操作'});}
    catch(_){if(mounted)setState(()=>notice='操作未完成，請確認平台設定或稍後重試。');}
    finally{if(mounted)setState(()=>busy=false);}
  }
  @override Widget build(BuildContext context)=>Scaffold(
    body:SafeArea(child:Center(child:SingleChildScrollView(padding:const EdgeInsets.all(24),child:ConstrainedBox(constraints:const BoxConstraints(maxWidth:440),child:Column(crossAxisAlignment:CrossAxisAlignment.stretch,children:[
      const Align(alignment:Alignment.centerLeft,child:CircleAvatar(radius:33,backgroundColor:Color(0xff173d60),child:Icon(Icons.school_rounded,color:Colors.white,size:36))),
      const SizedBox(height:20),Text('畢業進度管理',style:Theme.of(context).textTheme.headlineMedium?.copyWith(fontWeight:FontWeight.bold)),const Text('登入同一帳號，接續你的修課紀錄。'),const SizedBox(height:24),
      if(widget.failure!=null) Text(widget.failure!,style:TextStyle(color:Theme.of(context).colorScheme.error)),
      if(widget.failure==null)...[
      TextField(controller:email,keyboardType:TextInputType.emailAddress,autofillHints:const [AutofillHints.email],decoration:const InputDecoration(labelText:'電子郵件',prefixIcon:Icon(Icons.mail_outline),border:OutlineInputBorder())),
      const SizedBox(height:12),TextField(controller:password,obscureText:!show,autofillHints:const [AutofillHints.password],decoration:InputDecoration(labelText:'密碼',prefixIcon:const Icon(Icons.lock_outline),border:const OutlineInputBorder(),suffixIcon:IconButton(onPressed:()=>setState(()=>show=!show),icon:Icon(show?Icons.visibility_off:Icons.visibility)))),
      const SizedBox(height:16),FilledButton(onPressed:busy?null:()=>run(()async{await FirebaseAuth.instance.signInWithEmailAndPassword(email:email.text.trim(),password:password.text);}),child:const Text('登入')),
      Row(mainAxisAlignment:MainAxisAlignment.spaceBetween,children:[TextButton(onPressed:busy?null:()=>run(()async{await FirebaseAuth.instance.createUserWithEmailAndPassword(email:email.text.trim(),password:password.text);}),child:const Text('註冊帳號')),TextButton(onPressed:busy?null:()=>run(()async{await FirebaseAuth.instance.sendPasswordResetEmail(email:email.text.trim());if(mounted)setState(()=>notice='若該地址可使用重設服務，請前往信箱查收。');}),child:const Text('忘記密碼？'))]),
      OutlinedButton.icon(onPressed:busy?null:()=>run(()async{if(!googleReady){await GoogleSignIn.instance.initialize();googleReady=true;}final account=await GoogleSignIn.instance.authenticate();final token=account.authentication.idToken;if(token==null)throw StateError('無法取得 Google 授權');await FirebaseAuth.instance.signInWithCredential(GoogleAuthProvider.credential(idToken:token));}),icon:const Icon(Icons.account_circle_outlined),label:const Text('使用 Google 帳號登入')),
      ],
      if(busy)const LinearProgressIndicator(),if(notice!=null)Padding(padding:const EdgeInsets.symmetric(vertical:12),child:Text(notice!)),
      TextButton(onPressed:()=>Navigator.of(context).push(MaterialPageRoute<void>(builder:(_)=>const Dashboard())),child:const Text('查看示範（不寫入雲端）')),
      TextButton(onPressed:openWeb,child:const Text('使用完整網頁版'))
    ]))))),
  );
}
class Dashboard extends StatefulWidget{
  const Dashboard({super.key,this.user});
  final User? user;
  @override State<Dashboard> createState()=>_DashboardState();
}
class _DashboardState extends State<Dashboard>{
  CloudStore? store; CloudVersion? version; StreamSubscription? watch;
  bool loading=true,saving=false; int tab=0,request=0; String? error; String query='';
  bool get demo=>widget.user==null;
  @override void initState(){super.initState();if(demo){version=const CloudVersion(null,{'aeust-general':'true','aeust-settings':'{"dept":"示範學系","year":115,"goals":[12,8,8,58,42]}','aeust-credits':'[{"n":"示範：程式設計","u":3,"t":0,"k":3,"s":2},{"n":"示範：電子學","u":3,"t":1,"k":3,"s":1},{"n":"示範：通識課程","u":2,"t":0,"k":0,"s":2}]'});loading=false;}else{store=CloudStore(widget.user!.uid);watch=store!.watch().listen((_)=>refresh(),onError:(_){if(mounted)setState(()=>error='無法監聽雲端資料，請確認網路或存取權限。');});refresh();}}
  @override void dispose(){watch?.cancel();super.dispose();}
  Future<void> refresh()async{
    if(demo)return;final id=++request;
    try{final next=await store!.read();if(mounted&&id==request)setState((){version=next;loading=false;error=null;});}
    catch(_){if(mounted&&id==request)setState((){loading=false;error='讀取失敗；未修改雲端資料，請重新整理。';});}
  }
  Future<void> update(int index,int s,CloudVersion shown)async{
    if(demo||saving||version==null||version!.hash!=shown.hash)return;
    setState(()=>saving=true);
    try{final next=GraduationData(shown.data).updateStatus(index,s);await store!.write(next,shown.hash);await refresh();}
    catch(_){await refresh();if(mounted)setState(()=>error='變更未確認。請檢查最新資料，再試一次。');}
    finally{if(mounted)setState(()=>saving=false);}
  }
  Future<void> logout()async{
    if(saving)return; if(googleReady){try{await GoogleSignIn.instance.signOut();}catch(_){}}
    await FirebaseAuth.instance.signOut();
  }
  @override Widget build(BuildContext context){
    final shown=version, data=shown==null?null:GraduationData(shown.data);
    return Scaffold(appBar:AppBar(title:Text(demo?'畢業進度・示範':'畢業進度'),actions:[if(!demo)IconButton(onPressed:saving?null:refresh,icon:const Icon(Icons.refresh),tooltip:'重新整理'),if(!demo)IconButton(onPressed:saving?null:logout,icon:const Icon(Icons.logout),tooltip:'登出')]),
      body:Column(children:[
        if(saving)const LinearProgressIndicator(),
        if(error!=null)MaterialBanner(content:Text(error!),actions:[TextButton(onPressed:refresh,child:const Text('重試'))]),
        Expanded(child:loading?const Center(child:CircularProgressIndicator()):data==null?const Center(child:Text('尚未取得資料')):ListView(padding:const EdgeInsets.all(16),children:[
          if(!demo&&shown!.hash==null)const Card(child:Padding(padding:EdgeInsets.all(16),child:Text('此帳號尚無雲端資料。請先在完整網頁版匯入或遷移既有紀錄。'))),
          if(demo)const Text('以下為虛構示範，不會同步。'),
          if(tab==0)...overview(data),
          if(tab==1)...[
            TextField(onChanged:(v)=>setState(()=>query=v),decoration:const InputDecoration(prefixIcon:Icon(Icons.search),hintText:'搜尋課程',border:OutlineInputBorder())),
            const SizedBox(height:12),
            for(final pair in data.courses.asMap().entries.where((e)=>('${e.value['n']} ${e.value['actual']??''} ${e.value['code']??''}').contains(query)))
            Card(child:ListTile(title:Text((pair.value['actual']??pair.value['n']) as String),subtitle:Text('${terms[pair.value['t'] as int]} · ${categories[pair.value['k'] as int]} · ${pair.value['u']} 學分'),trailing:DropdownButton<int>(value:pair.value['s'] as int,items:List.generate(statuses.length,(i)=>DropdownMenuItem(value:i,child:Text(statuses[i]))),onChanged:demo||saving||error!=null||shown!.hash==null?null:(v){if(v!=null)update(pair.key,v,shown!);})) ),
            if(data.courses.isEmpty)const Padding(padding:EdgeInsets.all(20),child:Text('尚無課程；請透過網頁匯入或新增。')),
          ],
          if(tab==2)...[
            Card(child:Padding(padding:const EdgeInsets.all(20),child:Column(crossAxisAlignment:CrossAxisAlignment.start,children:[Text('輔系學分',style:Theme.of(context).textTheme.titleLarge),Text('${data.minor({2})} / ${data.minorTarget}',style:Theme.of(context).textTheme.headlineLarge),LinearProgressIndicator(value:(data.minor({2})/data.minorTarget).clamp(0,1).toDouble()),const SizedBox(height:12),Text('含在修與預排：${data.minor({1,2,4})} 學分')]))),
            for(final row in data.courses.where((r)=>r['k']==6))Card(child:ListTile(title:Text(row['n'] as String),subtitle:Text('${row['im']??'待確認'} · ${row['u']} 學分'),trailing:Text(statuses[row['s'] as int]))),
            const Text('只計入認列課程。指定科目及認列方式請以校方公告為準。'),
          ],
          if(tab==3)...[
            ListTile(leading:const Icon(Icons.account_circle_outlined),title:Text(demo?'示範模式':widget.user!.email??'已登入'),subtitle:Text(demo?'不連接 Firestore':'同一 Firebase 帳號同步')),
            ListTile(leading:const Icon(Icons.open_in_new),title:const Text('完整網站功能'),subtitle:const Text('匯入、OCR、設定、畢業門檻、列印與備份'),onTap:openWeb),
            const ListTile(leading:Icon(Icons.privacy_tip_outlined),title:Text('個人雲端資料'),subtitle:Text('僅於登入帳號的 UID 路徑讀寫；不另建公開資料庫。')),
            const Text('學生自主製作，非正式畢業審查。'),
          ]
        ]))
      ]),
      bottomNavigationBar:NavigationBar(selectedIndex:tab,onDestinationSelected:(i)=>setState(()=>tab=i),destinations:const [
      NavigationDestination(icon:Icon(Icons.dashboard_outlined),label:'總覽'),NavigationDestination(icon:Icon(Icons.list_alt),label:'課程'),NavigationDestination(icon:Icon(Icons.school_outlined),label:'輔系'),NavigationDestination(icon:Icon(Icons.settings_outlined),label:'設定')]),
    );
  }
  List<Widget> overview(GraduationData data){
    final goals=data.goals,passed=data.progress({2}),projected=data.projected;
    return [
      Text(data.general?(data.settings['dept'] as String).isEmpty?'學分總覽':data.settings['dept'] as String:'113 電子工程系',style:Theme.of(context).textTheme.titleLarge?.copyWith(fontWeight:FontWeight.bold)),
      const SizedBox(height:12),
      Card(color:const Color(0xff163c58),child:Padding(padding:const EdgeInsets.all(24),child:Column(crossAxisAlignment:CrossAxisAlignment.start,children:[
        const Text('已通過計入學分',style:TextStyle(color:Colors.white70)),
        Text('${data.passed} / ${data.target==0?'—':data.target}',style:const TextStyle(color:Colors.white,fontSize:42,fontWeight:FontWeight.bold)),
        const SizedBox(height:12),LinearProgressIndicator(value:data.target==0?0:(data.passed/data.target).clamp(0,1).toDouble(),backgroundColor:Colors.white24,color:const Color(0xff64dcc4)),
        const SizedBox(height:16),Text('尚缺 ${data.target-data.passed} 學分　·　含預排 $projected 學分',style:const TextStyle(color:Colors.white)),
      ]))),
      const SizedBox(height:16),Text('分類進度',style:Theme.of(context).textTheme.titleLarge),
      for(var i=0;i<5;i++)Card(child:Padding(padding:const EdgeInsets.all(16),child:Column(crossAxisAlignment:CrossAxisAlignment.start,children:[Row(mainAxisAlignment:MainAxisAlignment.spaceBetween,children:[Text(categories[i]),Text('${passed[i]} / ${goals[i]}')]),const SizedBox(height:10),LinearProgressIndicator(value:goals[i]==0?0:passed[i]/goals[i])]))),
      const Text('主修學分試算不代表符合全部畢業門檻，請至完整網站核對。')
    ];
  }
}
