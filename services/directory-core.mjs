/* FJ original search metadata and interface labels. Third-party dataset is
   separate and retains its own CC BY-SA 3.0 license. */
export const categoryKeys=['business','documents','productivity','design','media','learning','language','development','data','web','communication','privacy','maps','everyday','hosting'];
const rows={
en:'Business|Documents|Productivity|Design & images|Media|Learning|Language|Programming|Data & math|Web tools|Communication|Privacy & security|Maps|Everyday|Hosting',
sv:'Företag|Dokument|Produktivitet|Design & bilder|Media|Utbildning|Språk|Programmering|Data & matematik|Webbverktyg|Kommunikation|Integritet & säkerhet|Kartor|Vardag|Webbhotell',
am:'ንግድ|ሰነዶች|ምርታማነት|ዲዛይን እና ምስል|ሚዲያ|ትምህርት|ቋንቋ|ፕሮግራሚንግ|ውሂብ እና ሂሳብ|ድር መሳሪያዎች|ግንኙነት|ግላዊነት እና ደህንነት|ካርታ|ዕለታዊ ሕይወት|ድር ማስተናገድ',
ar:'الأعمال|المستندات|الإنتاجية|التصميم والصور|الوسائط|التعلم|اللغة|البرمجة|البيانات والرياضيات|أدوات الويب|التواصل|الخصوصية والأمان|الخرائط|الحياة اليومية|الاستضافة',
fr:'Entreprise|Documents|Productivité|Design et images|Médias|Apprentissage|Langues|Programmation|Données et maths|Outils web|Communication|Confidentialité et sécurité|Cartes|Vie quotidienne|Hébergement',
es:'Negocios|Documentos|Productividad|Diseño e imágenes|Multimedia|Aprendizaje|Idiomas|Programación|Datos y matemáticas|Herramientas web|Comunicación|Privacidad y seguridad|Mapas|Vida cotidiana|Alojamiento',
pt:'Negócios|Documentos|Produtividade|Design e imagens|Mídia|Aprendizagem|Idiomas|Programação|Dados e matemática|Ferramentas web|Comunicação|Privacidade e segurança|Mapas|Dia a dia|Hospedagem',
de:'Unternehmen|Dokumente|Produktivität|Design und Bilder|Medien|Lernen|Sprachen|Programmierung|Daten und Mathematik|Webwerkzeuge|Kommunikation|Datenschutz und Sicherheit|Karten|Alltag|Hosting',
it:'Impresa|Documenti|Produttività|Design e immagini|Media|Apprendimento|Lingue|Programmazione|Dati e matematica|Strumenti web|Comunicazione|Privacy e sicurezza|Mappe|Vita quotidiana|Hosting',
nl:'Bedrijf|Documenten|Productiviteit|Ontwerp en afbeeldingen|Media|Leren|Talen|Programmeren|Gegevens en wiskunde|Webhulpmiddelen|Communicatie|Privacy en beveiliging|Kaarten|Dagelijks leven|Hosting',
ru:'Бизнес|Документы|Продуктивность|Дизайн и изображения|Медиа|Обучение|Языки|Программирование|Данные и математика|Веб-инструменты|Общение|Приватность и безопасность|Карты|Повседневность|Хостинг',
uk:'Бізнес|Документи|Продуктивність|Дизайн і зображення|Медіа|Навчання|Мови|Програмування|Дані та математика|Веб-інструменти|Спілкування|Конфіденційність і безпека|Карти|Повсякденне життя|Хостинг',
zh:'商业|文档|生产力|设计与图像|媒体|学习|语言|编程|数据与数学|网页工具|沟通|隐私和安全|地图|日常生活|托管',
ja:'ビジネス|文書|生産性|デザインと画像|メディア|学習|言語|プログラミング|データと数学|ウェブツール|コミュニケーション|プライバシーとセキュリティ|地図|日常生活|ホスティング',
ko:'비즈니스|문서|생산성|디자인 및 이미지|미디어|학습|언어|프로그래밍|데이터 및 수학|웹 도구|소통|개인정보 및 보안|지도|일상생활|호스팅',
hi:'व्यवसाय|दस्तावेज़|उत्पादकता|डिज़ाइन और चित्र|मीडिया|शिक्षा|भाषा|प्रोग्रामिंग|डेटा और गणित|वेब उपकरण|संचार|निजता और सुरक्षा|मानचित्र|दैनिक जीवन|होस्टिंग',
tr:'İş|Belgeler|Verimlilik|Tasarım ve görseller|Medya|Öğrenme|Dil|Programlama|Veri ve matematik|Web araçları|İletişim|Gizlilik ve güvenlik|Haritalar|Günlük yaşam|Barındırma',
id:'Bisnis|Dokumen|Produktivitas|Desain dan gambar|Media|Pembelajaran|Bahasa|Pemrograman|Data dan matematika|Alat web|Komunikasi|Privasi dan keamanan|Peta|Sehari-hari|Hosting',
vi:'Kinh doanh|Tài liệu|Năng suất|Thiết kế và hình ảnh|Đa phương tiện|Học tập|Ngôn ngữ|Lập trình|Dữ liệu và toán|Công cụ web|Giao tiếp|Quyền riêng tư và bảo mật|Bản đồ|Đời sống|Lưu trữ web',
fa:'کسب‌وکار|اسناد|بهره‌وری|طراحی و تصویر|رسانه|یادگیری|زبان|برنامه‌نویسی|داده و ریاضی|ابزارهای وب|ارتباطات|حریم خصوصی و امنیت|نقشه|زندگی روزمره|میزبانی',
sw:'Biashara|Nyaraka|Uzalishaji|Ubunifu na picha|Vyombo vya habari|Kujifunza|Lugha|Programu|Data na hisabati|Zana za wavuti|Mawasiliano|Faragha na usalama|Ramani|Maisha ya kila siku|Upangishaji',
pl:'Biznes|Dokumenty|Produktywność|Projektowanie i obrazy|Multimedia|Nauka|Języki|Programowanie|Dane i matematyka|Narzędzia internetowe|Komunikacja|Prywatność i bezpieczeństwo|Mapy|Codzienne życie|Hosting',
he:'עסקים|מסמכים|פרודוקטיביות|עיצוב ותמונות|מדיה|למידה|שפה|תכנות|נתונים ומתמטיקה|כלי אינטרנט|תקשורת|פרטיות ואבטחה|מפות|חיי יום יום|אחסון',
};
export const languages={en:'English',sv:'Svenska',am:'አማርኛ',ar:'العربية',fr:'Français',es:'Español',pt:'Português',de:'Deutsch',it:'Italiano',nl:'Nederlands',ru:'Русский',uk:'Українська',zh:'中文',ja:'日本語',ko:'한국어',hi:'हिन्दी',tr:'Türkçe',id:'Bahasa Indonesia',vi:'Tiếng Việt',fa:'فارسی',sw:'Kiswahili',pl:'Polski',he:'עברית'};
export const categoryLabels=Object.fromEntries(Object.entries(rows).map(([lang,row])=>[lang,Object.fromEntries(categoryKeys.map((key,i)=>[key,row.split('|')[i]]))]));
const synonyms={
business:'company finance accounting invoice CRM inventory restaurant business företag ekonomi faktura bokföring ንግድ ደረሰኝ ሂሳብ تجارة شركة أعمال محاسبة فاتورة',
documents:'PDF file converter files spreadsheet form text document save merge split komprimera omvandla fil konvertera PDF dokument sammanfoga ፒዲኤፍ ፋይል ሰነድ ለውጥ ማዋሃድ تحويل ملف مستندات ملفات دمج ضغط',
productivity:'notes todo planner calendar tasks organize productivity anteckningar planera kalender uppgift göra ማስታወሻ ዕቅድ ቀን መቁጠሪያ قائمة مهام تخطيط ملاحظات تقويم',
design:'photo image picture drawing icon design graphics vector color bild foto bilder rita färg ፎቶ ምስል ስዕል ዲዛይን صورة صور رسم ألوان تصميم',
media:'video audio recording animation media sound video ljud musik film ቪዲዮ ድምፅ ድምጽ ሚዲያ فيديو صوت وسائط تسجيل',
learning:'education learn school study course books research science utbildning kurs skola studera lära ትምህርት ትምህርት ቤት ፊዚክስ መጽሐፍ تعليم تعلم دراسة مدرسة كتاب دورات',
language:'translate translation grammar dictionary spell words översätt översättning grammatik ordbok språk ትርጉም መዝገበ ቃላት ቋንቋ ترجمة مترجم قاموس قواعد لغة',
development:'code program programming developer javascript python compiler programmering utveckling kod ኮድ ፕሮግራሚንግ برمجة كود تطوير',
data:'math calculator statistics data charts graph numbers matematik matte kalkylator statistik räkna ሂሳብ ቁጥር ስታቲስቲክስ حساب رياضيات آلة حاسبة إحصاء بيانات',
web:'website browser accessibility seo web validation hemsida webbplats webbsida webben ድር ድረ ገጽ ድረገጽ موقع موقع الويب متصفح',
communication:'chat video call email message conference kommunikation samtal epost meddelande ውይይት ጥሪ መልእክት تواصل محادثة رسائل بريد اتصال',
privacy:'privacy password safety security breach lösenord integritet säkerhet የይለፍ ቃል ግላዊነት ደህንነት خصوصية أمان كلمة مرور',
maps:'map directions place travel navigation karta kartor resa väg ካርታ አቅጣጫ ጉዞ خريطة خرائط سفر اتجاهات',
everyday:'time food recipes games family weather daily life vardag mat recept tid klocka ምግብ ጊዜ ቀን حياة يومية طعام وصفات وقت',
hosting:'host selfhosted cloud server apps install software download webbhotell moln server program ሰርቨር ማስተናገድ ሶፍትዌር استضافة سحابة خادم برامج تطبيقات',
};
export const copy={
 en:{heading:'Explore tools',sub:'Public web resources and open-source projects.',search:'Search the directory',category:'Category',type:'Access',language:'Search language',all:'All',web:'Web tools',resource:'Resources',software:'Software · install',directory:'Directories',results:'results',empty:'No matches. Try another word or category.',previous:'Previous',next:'Next',open:'Open',provider:'Provider',source:'Source',license:'License listed by source'},
 sv:{heading:'Utforska verktyg',sub:'Publika webbresurser och projekt med öppen källkod.',search:'Sök i katalogen',category:'Kategori',type:'Åtkomst',language:'Sökspråk',all:'Alla',web:'Webbverktyg',resource:'Resurser',software:'Program · installation',directory:'Kataloger',results:'resultat',empty:'Inga träffar. Prova ett annat ord eller en kategori.',previous:'Föregående',next:'Nästa',open:'Öppna',provider:'Leverantör',source:'Källkod',license:'Licens enligt källan'},
 am:{heading:'መሳሪያዎችን ያስሱ',sub:'የድር ግብዓቶች እና ክፍት ሶፍትዌር።',search:'መሳሪያ ፈልግ',category:'ምድብ',type:'መዳረሻ',language:'የፍለጋ ቋንቋ',all:'ሁሉም',web:'ድር መሳሪያዎች',resource:'ግብዓቶች',software:'ሶፍትዌር · ጫን',directory:'ማውጫ',results:'ውጤቶች',empty:'ውጤት የለም። ሌላ ቃል ይሞክሩ።',previous:'ቀዳሚ',next:'ቀጣይ',open:'ክፈት',provider:'አቅራቢ',source:'የምንጭ ኮድ',license:'ፈቃድ'},
 ar:{heading:'استكشف الأدوات',sub:'موارد ويب عامة ومشاريع مفتوحة المصدر.',search:'ابحث في الدليل',category:'الفئة',type:'الوصول',language:'لغة البحث',all:'الكل',web:'أدوات الويب',resource:'موارد',software:'برامج · تثبيت',directory:'أدلة',results:'نتائج',empty:'لا توجد نتائج. جرّب كلمة أو فئة أخرى.',previous:'السابق',next:'التالي',open:'افتح',provider:'المزود',source:'المصدر',license:'الترخيص وفق المصدر'},
};
export const rtlLangs=new Set(['ar','fa','he']);
export function normalized(value){return String(value??'').normalize('NFKD').replace(/\p{M}/gu,'').toLocaleLowerCase('en').replace(/[\p{Z}\s]+/gu,' ').trim()}
export function safeExternalUrl(value){
 try{const u=new URL(String(value));if(u.protocol!=='https:'||u.username||u.password||u.port&&u.port!=='443'||!u.hostname.includes('.')||/^[\d.]+$/.test(u.hostname)||/\.(?:local|internal|invalid|test|localhost)$/.test(u.hostname)||/[\s\\]/.test(String(value)))return null;return u.href}catch{return null}
}
function validEntry(entry){return entry&&typeof entry.id==='string'&&typeof entry.title==='string'&&entry.title.trim()&&safeExternalUrl(entry.url)&&Array.isArray(entry.categories)&&entry.categories.every(c=>categoryKeys.includes(c))&&['web','resource','directory','software'].includes(entry.kind)}
export function prepareEntries(...groups){
 const seen=new Set(),out=[];
 for(const raw of groups.flat()){
  if(!validEntry(raw)||seen.has(raw.id))continue;seen.add(raw.id);
  const title=normalized(raw.title),body=normalized([raw.description,...(raw.tags||[]),...(raw.licenses||[]),raw.url].join(' '));
  const terms=normalized(raw.categories.map(c=>[c,synonyms[c],...Object.values(categoryLabels).map(l=>l[c])].join(' ')).join(' '));
  out.push({...raw,titleText:title,bodyText:body,categoryText:terms,searchText:[title,body,terms].join(' ')});
 }
 return out;
}
export function findEntries(entries,{query='',category='',kind=''}={}){
 const q=normalized(query).slice(0,200),tokens=q.split(' ').filter(Boolean);
 const ranked=[];
 for(const e of entries){
  if(category&&!e.categories.includes(category)||kind&&e.kind!==kind||!tokens.every(t=>e.searchText.includes(t)))continue;
  const rank=q?(e.titleText===q?100:e.titleText.startsWith(q)?80:e.titleText.includes(q)?60:tokens.every(t=>e.bodyText.includes(t))?25:10):0;
  ranked.push([rank,e]);
 }
 return ranked.sort((a,b)=>b[0]-a[0]||Number(a[1].kind==='software')-Number(b[1].kind==='software')||a[1].title.localeCompare(b[1].title)).map(([,entry])=>entry);
}
