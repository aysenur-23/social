import type { ContentFormat, WeeklyRecommendation } from "@/lib/types";
import { clampStr } from "@/lib/types";

export type SectorGroupId =
  | "lifestyle"
  | "tech_commerce"
  | "health_edu"
  | "real_estate_local"
  | "custom";

export interface SectorStarterIdea {
  title: string;
  format: ContentFormat;
  hookIdea: string;
  hookType: string;
  rationale: string;
  targetGoal: string;
  suggestedSlot: string;
}

export interface SectorProfile {
  id: string;
  groupId: SectorGroupId;
  groupLabel: string;
  label: string;
  shortDescription: string;
  isCustom?: boolean;
  recommendedFormats: ContentFormat[];
  hookArchetypes: string[];
  visualArtDirection: string;
  clichesToAvoid: string[];
  peakDays: string[];
  peakHours: string[];
  defaultPillars: string;
  defaultTone: string;
  starterIdeas: SectorStarterIdea[];
  keywords: string[];
}

export const SECTOR_GROUPS: {
  id: Exclude<SectorGroupId, "custom">;
  label: string;
  shortLabel: string;
  description: string;
}[] = [
  {
    id: "lifestyle",
    label: "Moda, Kozmetik, Gıda ve Yaşam Tarzı",
    shortLabel: "Moda & Yaşam",
    description: "Giyim, cilt bakımı, gastronomi, kafe ve ev dekorasyonu markaları",
  },
  {
    id: "tech_commerce",
    label: "Yazılım, SaaS, Fintech ve E-Ticaret",
    shortLabel: "Yazılım & E-Ticaret",
    description: "Dijital ürünler, SaaS araçları, finans uygulamaları ve D2C mağazalar",
  },
  {
    id: "health_edu",
    label: "Sağlık, Klinik, Spor ve Eğitim",
    shortLabel: "Sağlık & Eğitim",
    description: "Klinikler, spor stüdyoları, beslenme uzmanları ve online akademiler",
  },
  {
    id: "real_estate_local",
    label: "Emlak, Mimarlık, Turizm ve Yerel Hizmetler",
    shortLabel: "Emlak & Yerel",
    description: "Gayrimenkul, iç mimarlık ofisleri, butik oteller ve yerel atölyeler",
  },
];

export const SECTOR_CATALOG: SectorProfile[] = [
  // 1. Moda, Kozmetik, Gıda ve Yaşam Tarzı
  {
    id: "fashion_apparel",
    groupId: "lifestyle",
    groupLabel: "Moda, Kozmetik, Gıda ve Yaşam Tarzı",
    label: "Moda & Hazır Giyim",
    shortDescription: "Giyim markaları, kapsül koleksiyonlar ve aksesuar atölyeleri",
    recommendedFormats: ["reels", "carousel", "post"],
    hookArchetypes: [
      "Tek Parça 3 Farklı Kombin",
      "Kumaş Doku & Dikiş Yakın Planı",
      "Atölyeden Sokağa Hazırlık Anı",
      "Gardırop Hataları & Doğru Kalıp",
    ],
    visualArtDirection:
      "Doğal sokak veya gün ışıklı atölye atmosferi, kumaş dokusunu ve hareket akışını gösteren gerçekçi 35mm editoryal kadraj, yapay stüdyo mankenliğinden uzak doğal duruş.",
    clichesToAvoid: [
      "Aşırı filtreli showroom pozları",
      "Klişe hızlı geçişli alışveriş torbası şovları",
      "Yapay neon stüdyo fonları",
    ],
    peakDays: ["Çarşamba", "Cuma", "Pazar"],
    peakHours: ["19:30", "21:00"],
    defaultPillars: "Kumaş ve kalıp hikayesi · Gerçek kombin önerileri · Atölye arkası",
    defaultTone: "Zarif, ilham verici, abartıdan uzak dergi editörü dili",
    keywords: ["moda", "giyim", "tekstil", "butik", "kıyafet", "fashion", "aksesuar", "takı", "çanta", "ayakkabı"],
    starterIdeas: [
      {
        title: "Tek kalıp ceketle sabahtan akşama 3 gerçek geçiş",
        format: "reels",
        hookIdea: "Dolabında en çok giydiğin parça aslında en sade olanı.",
        hookType: "Kombin Dönüşümü",
        rationale: "Gerçek kombin akışları moda kategorisinde kaydetme ve DM paylaşımını katlar.",
        targetGoal: "Kaydetme ve ürün sayfası ziyareti",
        suggestedSlot: "Cuma · 19:30",
      },
      {
        title: "Bu kumaşı 10 yıkama sonra bile bozulmayan şey ne?",
        format: "carousel",
        hookIdea: "Etikette yazan 3 kelime, bir parçanın ömrünü belirler.",
        hookType: "Malzeme Kanıtı",
        rationale: "Kumaş bilgisi veren karuseller kalite algısını ve marka güvenini yükseltir.",
        targetGoal: "Kaydetme ve koleksiyon keşfi",
        suggestedSlot: "Çarşamba · 20:00",
      },
      {
        title: "Yeni koleksiyonun tek bir dikiş detayında saklı hikaye",
        format: "post",
        hookIdea: "İlk bakışta fark edilmeyen ama üzerindeyken hissettiren ayrıntı.",
        hookType: "Atölye Yakın Planı",
        rationale: "Sakin editoryal kareler profil estetiğini ve marka değer algısını güçlendirir.",
        targetGoal: "Marka bilinirliği ve profil ziyareti",
        suggestedSlot: "Pazar · 20:30",
      },
    ],
  },
  {
    id: "beauty_cosmetics",
    groupId: "lifestyle",
    groupLabel: "Moda, Kozmetik, Gıda ve Yaşam Tarzı",
    label: "Kozmetik & Cilt Bakımı",
    shortDescription: "Doğal kozmetik, serum, parfüm ve kişisel bakım markaları",
    recommendedFormats: ["reels", "carousel", "post"],
    hookArchetypes: [
      "İçerik Listesi Okuma & Mit Kırma",
      "Gerçek Doku / Emilim Testi",
      "Sabah-Akşam 30 Saniyelik Rutin",
      "Cilt Tipine Göre Doğru Eşleştirme",
    ],
    visualArtDirection:
      "Banyo veya pencere önü doğal gün ışığı, cam şişe/seramik yüzeyde gerçek ürün dokusu, retuşsuz doğal cilt ve yalın kompozisyon.",
    clichesToAvoid: [
      "Pürüzsüzleştirilmiş yapay plastik cilt",
      "Su sıçratmalı klişe stok reklam kareleri",
      "Mucize vaat eden abartılı başlıklar",
    ],
    peakDays: ["Salı", "Perşembe", "Pazar"],
    peakHours: ["20:00", "21:30"],
    defaultPillars: "İçerik şeffaflığı · Gerçek rutin kullanımı · Cilt/bakım rehberleri",
    defaultTone: "Bilgili, güven veren, sade ve samimi bakım uzmanı dili",
    keywords: ["kozmetik", "cilt", "bakım", "serum", "krem", "parfüm", "güzellik", "beauty", "skincare", "makyaj"],
    starterIdeas: [
      {
        title: "İçerik etiketinde ilk 3 sırada görmen gereken gerçek bileşenler",
        format: "carousel",
        hookIdea: "Pahalı şişe değil, ilk 3 içerik sonucu belirler.",
        hookType: "Mit Kırma",
        rationale: "İçerik okuma rehberleri kozmetik dikeyinde en yüksek kaydetme alan formattır.",
        targetGoal: "Kaydetme ve güven inşası",
        suggestedSlot: "Salı · 20:00",
      },
      {
        title: "Akşam bakımında 6 ürün yerine 2 adımlık sakin rutin",
        format: "reels",
        hookIdea: "Cildini yoran şey eksik ürün değil, üst üste sürülen 6 katman.",
        hookType: "Rutin Sadeleştirme",
        rationale: "Gerçek uygulama dokusu ve kısa seslendirme 3 sn kanca tutmayı artırır.",
        targetGoal: "3 sn tutma ve keşfet erişimi",
        suggestedSlot: "Perşembe · 21:00",
      },
      {
        title: "Kuru ve karma ciltler için dokuyu saniyede anlama testi",
        format: "reels",
        hookIdea: "Elinin üstünde 5 saniyede bu formülün sana uyup uymadığını anlarsın.",
        hookType: "Doku Kanıtı",
        rationale: "Makro doku çekimleri ürün merakını doğrudan site tıklamasına çevirir.",
        targetGoal: "Ürün inceleme ve dönüşüm",
        suggestedSlot: "Pazar · 20:30",
      },
    ],
  },
  {
    id: "food_coffee",
    groupId: "lifestyle",
    groupLabel: "Moda, Kozmetik, Gıda ve Yaşam Tarzı",
    label: "Gıda, Kafe & Restoran",
    shortDescription: "Üçüncü nesil kahveciler, fırınlar, gurme ürünler ve restoranlar",
    recommendedFormats: ["reels", "post", "carousel"],
    hookArchetypes: [
      "Hazırlık Sesi & Doğal Mutfak Ritmi",
      "Malzeme Kaynağı & Kavrum Hikayesi",
      "Evde / Mekânda Küçük Püf Noktası",
      "Mevsimlik Menü İlk Tadım",
    ],
    visualArtDirection:
      "Sabah veya öğleden sonra doğal pencere ışığı, buhar/doku yakın planları, gerçek ahşap/seramik/taş masalar ve abartısız renk tonu.",
    clichesToAvoid: [
      "Aşırı doygunlaştırılmış yapay yemek renkleri",
      "Her kafenin kullandığı aynı tepeden mermer üstü latte karesi",
      "Bağıran indirim afişleri",
    ],
    peakDays: ["Çarşamba", "Cuma", "Cumartesi"],
    peakHours: ["12:30", "18:30"],
    defaultPillars: "Mutfak ve hazırlık anları · Malzeme hikayesi · Mevsimlik seçkiler",
    defaultTone: "Sıcak, iştah açıcı, zanaat odaklı ve samimi ev sahibi dili",
    keywords: ["kahve", "kafe", "restoran", "gıda", "yemek", "fırın", "pasta", "çikolata", "coffee", "food", "gurme", "mutfak"],
    starterIdeas: [
      {
        title: "Sabah 07:15 hazırlığı: ilk demlemeden tezgaha 20 saniye",
        format: "reels",
        hookIdea: "Kapıyı açmadan 45 dakika önce mutfakta sadece bu ses var.",
        hookType: "Zanaat Atmosferi",
        rationale: "Doğal hazırlık ritmi ve ses, gıda hesaplarında paylaşım oranını zirveye taşır.",
        targetGoal: "Yerel keşif ve mekân ziyareti",
        suggestedSlot: "Cumartesi · 10:30",
      },
      {
        title: "İyi çekirdeği kavrum renginden değil kokusundan anlamanın 4 yolu",
        format: "carousel",
        hookIdea: "Çoğu kişi yanlış kritere bakarak kahve seçiyor.",
        hookType: "Usta İpucu",
        rationale: "Pratik seçim rehberleri kahve/gıda tutkunları tarafından yoğun kaydedilir.",
        targetGoal: "Kaydetme ve uzmanlık otoritesi",
        suggestedSlot: "Çarşamba · 18:30",
      },
      {
        title: "Hafta sonu menüsüne giren tek mevsimlik reçete",
        format: "post",
        hookIdea: "Sadece bu ay tezgâhta olacak bir eşleşme.",
        hookType: "Mevsimsel Kıtlık",
        rationale: "Sınırlı mevsimlik ürünler hafta sonu rezervasyon ve sipariş niyetini tetikler.",
        targetGoal: "Hafta sonu trafik ve sipariş",
        suggestedSlot: "Cuma · 17:30",
      },
    ],
  },
  {
    id: "home_lifestyle",
    groupId: "lifestyle",
    groupLabel: "Moda, Kozmetik, Gıda ve Yaşam Tarzı",
    label: "Ev Dekorasyonu & Yaşam Tarzı",
    shortDescription: "Seramik, tekstil, mobilya, mum ve sakin yaşam ürünleri",
    recommendedFormats: ["carousel", "reels", "post"],
    hookArchetypes: [
      "Tek Köşeyi Dönüştüren 3 Dokunuş",
      "Malzeme ve El İşçiliği Yakın Planı",
      "Küçük Alanlarda Ferahlık Rehberi",
      "Günün Işığına Göre Mekân Ruhu",
    ],
    visualArtDirection:
      "Günün farklı saatlerindeki doğal pencere gölgeleri, dokulu keten/ahşap/seramik yüzeyler, yaşanmışlık hissi veren sakin iç mekân kompozisyonları.",
    clichesToAvoid: [
      "Katalog benzeri soğuk 3D oda renderları",
      "Aşırı kalabalık dekoratif obje yığınları",
      "Yapay HDR iç mekân parlaklığı",
    ],
    peakDays: ["Salı", "Perşembe", "Pazar"],
    peakHours: ["20:00", "21:00"],
    defaultPillars: "Mekân ilhamı · Malzeme zanaatı · Evde sakin rutinler",
    defaultTone: "Huzurlu, estetik, sade ve yaşanabilir tasarım dili",
    keywords: ["ev", "dekorasyon", "seramik", "mobilya", "mum", "yaşam", "home", "lifestyle", "tekstil", "obje"],
    starterIdeas: [
      {
        title: "Aynı odayı mobilya değiştirmeden ferahlatan 3 ışık ve doku dokunuşu",
        format: "carousel",
        hookIdea: "Bir odayı dar gösteren şey metrekare değil, yanlış yüzey kontrastıdır.",
        hookType: "Mekân İpucu",
        rationale: "Ev dekorasyonu karuselleri yüksek kaydetme ve arkadaşa gönderme üretir.",
        targetGoal: "Kaydetme ve koleksiyon keşfi",
        suggestedSlot: "Pazar · 20:00",
      },
      {
        title: "El yapımı seramiğin fırından çıkış anı ve masadaki ilk günü",
        format: "reels",
        hookIdea: "Her parçanın hafifçe farklı olmasının tek bir sebebi var.",
        hookType: "Zanaat Hikayesi",
        rationale: "Üretim sürecini göstermek el emeği ürünlerde fiyat algısını haklı çıkarır.",
        targetGoal: "Marka bağı ve ürün satışı",
        suggestedSlot: "Perşembe · 20:30",
      },
      {
        title: "Sabah ışığında dokuların uyumu: keten, meşe ve mat taş",
        format: "post",
        hookIdea: "Göze bağırmayan renkler evi uzun süre sakin tutar.",
        hookType: "Editoryal İlham",
        rationale: "Sakin editoryal kareler marka kimliğini güçlendirir.",
        targetGoal: "Profil kalitesi ve takipçi dönüşümü",
        suggestedSlot: "Salı · 20:00",
      },
    ],
  },

  // 2. Yazılım, SaaS, Fintech ve E-Ticaret
  {
    id: "saas_software",
    groupId: "tech_commerce",
    groupLabel: "Yazılım, SaaS, Fintech ve E-Ticaret",
    label: "Yazılım & SaaS",
    shortDescription: "B2B/B2C web uygulamaları, üretkenlik yazılımları ve bulut araçları",
    recommendedFormats: ["reels", "carousel", "post"],
    hookArchetypes: [
      "Eski Karmaşık Yöntem vs 10 Saniyelik Yeni Akış",
      "Kurucu Günlüğü & Ürün Kararı",
      "Haftada X Saat Kurtaran Mikro İş Akışı",
      "Kullanıcıların En Çok Sorduğu Sorun",
    ],
    visualArtDirection:
      "Gerçek masaüstü/laptop çalışma ortamında net arayüz odağı, doğal yan ışık, temiz tipografik karusel diyagramları, neon siberpunk estetiğinden tamamen uzak.",
    clichesToAvoid: [
      "Mavi-mor neon parlayan fütüristik beyin/kod görselleri",
      "Jargon dolu kurumsal yazılım metinleri",
      "Boş telefon mockup'ı üstünde okunmayan küçük ekranlar",
    ],
    peakDays: ["Salı", "Perşembe", "Pazar"],
    peakHours: ["19:30", "09:00"],
    defaultPillars: "Zaman kazandıran akışlar · Kurucu mutfağı · Gerçek kullanıcı senaryoları",
    defaultTone: "Net, zeki, reklam kokmayan kurucu ve ürün geliştirici dili",
    keywords: ["yazılım", "saas", "uygulama", "app", "software", "platform", "otomasyon", "b2b", "bulut", "teknoloji", "web"],
    starterIdeas: [
      {
        title: "Her hafta 4 saat yiyen manuel raporu tek tıkla 15 saniyeye indirmek",
        format: "reels",
        hookIdea: "Hâlâ pazartesi sabahı 3 farklı sekmeden veri kopyalıyorsan dur.",
        hookType: "Zıt Gözlem",
        rationale: "Somut zaman tasarrufu vaadi SaaS hedef kitlesinde en yüksek 3 sn tutmayı sağlar.",
        targetGoal: "Ücretsiz deneme ve profil ziyareti",
        suggestedSlot: "Salı · 19:30",
      },
      {
        title: "Büyüyen ekiplerin 5. kişiden sonra yaşadığı görünmez tıkanma",
        format: "carousel",
        hookIdea: "Sorun ekibin hızı değil, bilginin 4 farklı araçta dağılması.",
        hookType: "Problem Teşhisi",
        rationale: "Karar vericiler ekip problemlerini net özetleyen karuselleri ekibine gönderir.",
        targetGoal: "Paylaşım, kaydetme ve demo talebi",
        suggestedSlot: "Perşembe · 19:30",
      },
      {
        title: "Bu özelliği neden kullanıcılar istemeden sadeleştirdik?",
        format: "reels",
        hookIdea: "Yeni bir buton eklemek kolay; asıl zor olan gereksiz 3 adımı silmek.",
        hookType: "Kurucu Şeffaflığı",
        rationale: "Ürün felsefesini anlatan kurucu videoları organik takipçi dönüşümünü büyütür.",
        targetGoal: "Güven ve organik takipçi kazanımı",
        suggestedSlot: "Pazar · 20:00",
      },
    ],
  },
  {
    id: "fintech_finance",
    groupId: "tech_commerce",
    groupLabel: "Yazılım, SaaS, Fintech ve E-Ticaret",
    label: "Fintech & Finans",
    shortDescription: "Ödeme sistemleri, bütçe uygulamaları, yatırım ve muhasebe çözümleri",
    recommendedFormats: ["carousel", "reels", "post"],
    hookArchetypes: [
      "Görünmeyen Maliyet / Komisyon Hesabı",
      "Rakamlarla Basit Karşılaştırma",
      "Nakit Akışı & Bütçe Kontrol Listesi",
      "Finansal Kavramı 20 Saniyede Netleştirme",
    ],
    visualArtDirection:
      "Yüksek güven veren editoryal veri kartları, sakin nötr zeminler, gerçek çalışma masası detayları, abartılı altın/para görsellerinden uzak modern finans estetiği.",
    clichesToAvoid: [
      "Uçan banknotlar, altın sikke veya lüks araba klişeleri",
      "Korkutucu veya aşırı teknik banka dili",
      "Karmaşık okunmayan grafik yığınları",
    ],
    peakDays: ["Pazartesi", "Çarşamba", "Perşembe"],
    peakHours: ["08:30", "19:30"],
    defaultPillars: "Pratik finans okuryazarlığı · Şeffaf maliyet kıyasları · Ürün güvenliği",
    defaultTone: "Güvenilir, şeffaf, anlaşılır ve veriye dayalı danışman dili",
    keywords: ["fintech", "finans", "ödeme", "bütçe", "yatırım", "muhasebe", "fatura", "banka", "kripto", "pos", "vergi"],
    starterIdeas: [
      {
        title: "Ay sonunda kâr eriten ama kimsenin bakmadığı 3 küçük kesinti",
        format: "carousel",
        hookIdea: "Ciro büyürken kasanın neden aynı kaldığını 4 slaytta görelim.",
        hookType: "Rakamla Yüzleşme",
        rationale: "Somut finansal farkındalık karuselleri çok yüksek kaydetme oranı üretir.",
        targetGoal: "Kaydetme ve hesap açma ilgisi",
        suggestedSlot: "Pazartesi · 19:30",
      },
      {
        title: "Tek ekranda 30 saniyede aylık nakit akışı kontrolü",
        format: "reels",
        hookIdea: "Excel formülleriyle uğraşmadan yarınki nakit durumunu görmek mümkün.",
        hookType: "Hızlı Çözüm",
        rationale: "Hızlı ve anlaşılır uygulama akışı izlenme tamamlama oranını yükseltir.",
        targetGoal: "Uygulama indirme ve web trafiği",
        suggestedSlot: "Çarşamba · 08:30",
      },
      {
        title: "Küçük işletmeler için tahsilat gecikmesini önleyen 4 adım",
        format: "carousel",
        hookIdea: "Satış yapmak yetmez; tahsilat günü net değilse büyüme yavaşlar.",
        hookType: "Kontrol Listesi",
        rationale: "KOBİ ve freelance karar vericileri pratik kontrol listelerini saklar.",
        targetGoal: "B2B lead ve marka otoritesi",
        suggestedSlot: "Perşembe · 19:30",
      },
    ],
  },
  {
    id: "ecommerce_d2c",
    groupId: "tech_commerce",
    groupLabel: "Yazılım, SaaS, Fintech ve E-Ticaret",
    label: "E-Ticaret & D2C Marka",
    shortDescription: "Doğrudan tüketiciye satış yapan markalar ve online mağazalar",
    recommendedFormats: ["reels", "carousel", "post"],
    hookArchetypes: [
      "Kutu Açılışı & Gerçek Paketleme Özeni",
      "Müşteri Yorumundan Doğan Ürün Kanıtı",
      "Neden Bu Fiyata Değer? Şeffaf Kırılım",
      "En Çok Sorulan 3 Soruya 15 Saniyede Yanıt",
    ],
    visualArtDirection:
      "Gerçek el-ürün etkileşimi, kargo/ambalaj dokusu, ev içi doğal kullanım sahneleri ve güven veren ürün karşılaştırma düzenleri.",
    clichesToAvoid: [
      "Kırmızı yanıp sönen %50 indirim şablonları",
      "Beyaz fona kesilmiş ruhsuz pazaryeri görselleri",
      "Baskıcı 'hemen al kaçırma' reklam dili",
    ],
    peakDays: ["Salı", "Perşembe", "Pazar"],
    peakHours: ["20:00", "21:30"],
    defaultPillars: "Ürün kanıtı · Paketleme ve müşteri deneyimi · Kullanım rehberi",
    defaultTone: "Samimi, şeffaf, ürüne güvenen ve müşteri dostu marka dili",
    keywords: ["e-ticaret", "eticaret", "ecommerce", "d2c", "mağaza", "shop", "ürün", "kargo", "satış", "perakende"],
    starterIdeas: [
      {
        title: "Siparişinizin kapınıza gelmeden önceki 30 saniyelik kontrol süreci",
        format: "reels",
        hookIdea: "Kutuyu açtığınızda hissettiğiniz düzen tesadüf değil.",
        hookType: "Perde Arkası Güven",
        rationale: "Gerçek paketleme ve özen videoları online alışverişte güven bariyerini kırar.",
        targetGoal: "Sepete ekleme ve ilk sipariş",
        suggestedSlot: "Salı · 20:00",
      },
      {
        title: "Hangi model sana uygun? 4 soruda hızlı seçim rehberi",
        format: "carousel",
        hookIdea: "Kararsız kalıp sepeti terk etmeden önce şu 4 farka bak.",
        hookType: "Karar Rehberi",
        rationale: "Seçim karuselleri DM sorularını azaltır ve doğrudan ürün sayfasına taşır.",
        targetGoal: "Dönüşüm ve kaydetme",
        suggestedSlot: "Perşembe · 21:00",
      },
      {
        title: "Müşterimizin 6 ay sonra gönderdiği gerçek kullanım notu",
        format: "post",
        hookIdea: "İlk gün herkes beğenir; asıl sınav 6. ayda başlar.",
        hookType: "Uzun Vadeli Kanıt",
        rationale: "Uzun süreli kullanım kanıtı tekrarlı satın alma güvenini pekiştirir.",
        targetGoal: "Sosyal kanıt ve marka güveni",
        suggestedSlot: "Pazar · 20:30",
      },
    ],
  },
  {
    id: "ai_productivity",
    groupId: "tech_commerce",
    groupLabel: "Yazılım, SaaS, Fintech ve E-Ticaret",
    label: "Yapay Zeka & Verimlilik",
    shortDescription: "AI iş akışı araçları, yaratıcı stüdyolar ve dijital verimlilik ürünleri",
    recommendedFormats: ["reels", "carousel", "post"],
    hookArchetypes: [
      "Tek Prompt / Tek Linkle Çıktı Dönüşümü",
      "Yapay Zeka Klişesi vs İnsan Kalitesinde Sonuç",
      "Günlük İş Akışında 10 Dakika Kazandıran Kısayol",
      "Gerçek Örnek İncelemesi (Önce / Sonra)",
    ],
    visualArtDirection:
      "Aydınlık yaratıcı stüdyo tuvali, net arayüz kartları, gerçek üretici masası, klişe robot/cyborg görsellerinden arındırılmış insan merkezli teknoloji estetiği.",
    clichesToAvoid: [
      "Parlayan robot elleri veya yapay zeka beyin illüstrasyonları",
      "'Devrim yaratıyor' gibi abartılı hype cümleleri",
      "Karmaşık teknik terim yığınları",
    ],
    peakDays: ["Salı", "Çarşamba", "Pazar"],
    peakHours: ["19:30", "21:00"],
    defaultPillars: "Gerçek çıktı kanıtı · İş akışı reçeteleri · İnsan + AI kalitesi",
    defaultTone: "Pratik, yaratıcı, kanıta dayalı ve abartısız modern stüdyo dili",
    keywords: ["yapay zeka", "ai", "verimlilik", "productivity", "otomasyon", "stüdyo", "içerik", "üretkenlik"],
    starterIdeas: [
      {
        title: "Yapay zeka kokan içerikle gerçek marka sesi arasındaki 3 fark",
        format: "carousel",
        hookIdea: "İzleyici bir metnin yapay olduğunu ilk 2 saniyede neden anlıyor?",
        hookType: "Kalite Karşılaştırması",
        rationale: "Somut iyi/kötü örnek kıyası en yüksek paylaşım ve kaydetmeyi getirir.",
        targetGoal: "Kaydetme ve ürün denemesi",
        suggestedSlot: "Salı · 19:30",
      },
      {
        title: "Tek bir bağlantıyla 1 haftalık içerik planı kurmak: canlı süreç",
        format: "reels",
        hookIdea: "Boş ekrana bakarak 3 saat harcamak yerine tüm süreci 25 saniyede izle.",
        hookType: "Canlı Kanıt",
        rationale: "Gerçek iş akışı kaydı merak ve web tıklaması üretir.",
        targetGoal: "Web trafiği ve aktif kullanım",
        suggestedSlot: "Çarşamba · 20:30",
      },
      {
        title: "Ekiplerin AI araçlarında en sık yaptığı 4 bağlam hatası",
        format: "carousel",
        hookIdea: "Kötü sonucun sebebi araç değil, eksik verilen marka bağlamıdır.",
        hookType: "Uzman İçgörüsü",
        rationale: "Öğretici mikro çerçeveler takipçiyi uzman otoritesiyle bağlar.",
        targetGoal: "Takipçi kazanımı ve kaydetme",
        suggestedSlot: "Pazar · 20:00",
      },
    ],
  },

  // 3. Sağlık, Klinik, Spor ve Eğitim
  {
    id: "health_clinic",
    groupId: "health_edu",
    groupLabel: "Sağlık, Klinik, Spor ve Eğitim",
    label: "Sağlık, Klinik & Estetik",
    shortDescription: "Diş klinikleri, dermatoloji, fizyoterapi ve sağlık merkezleri",
    recommendedFormats: ["reels", "carousel", "post"],
    hookArchetypes: [
      "Hastaların En Çok Çekindiği Soruya Net Cevap",
      "Doğru Bilinen 3 Yanlış Alışkanlık",
      "Muayene / Süreç Nasıl İlerler? (Şeffaf Rehber)",
      "Uzmanından 20 Saniyelik Önleyici İpucu",
    ],
    visualArtDirection:
      "Ferah, hijyenik ama soğuk olmayan gün ışıklı klinik ortamı, sakin renkler, güven veren doktor/uzman anlatımı ve sade bilgilendirici tipografi.",
    clichesToAvoid: [
      "Korkutucu veya rahatsız edici tıbbi yakın planlar",
      "Aşırı filtreli klinik tanıtım şablonları",
      "Kesin tedavi garantisi gibi etik dışı vaatler",
    ],
    peakDays: ["Pazartesi", "Çarşamba", "Perşembe"],
    peakHours: ["19:00", "20:30"],
    defaultPillars: "Bilgilendirici uzman yanıtları · Süreç şeffaflığı · Önleyici bakım",
    defaultTone: "Sakin, etik, anlaşılır, güven ve huzur veren uzman dili",
    keywords: ["sağlık", "klinik", "diş", "doktor", "estetik", "fizyoterapi", "dermatoloji", "psikoloji", "terapi", "health", "clinic"],
    starterIdeas: [
      {
        title: "İlk randevuda neler olur? 3 adımda süreci baştan sona anlatalım",
        format: "reels",
        hookIdea: "Randevuyu erteleyenlerin %80'i aslında sadece neyle karşılaşacağını bilmiyor.",
        hookType: "Kaygı Giderici Rehber",
        rationale: "Süreç şeffaflığı sağlık dikeyinde DM ve randevu dönüşümünü en çok artıran içeriktir.",
        targetGoal: "Randevu ve DM sorusu",
        suggestedSlot: "Çarşamba · 19:30",
      },
      {
        title: "Günlük hayatta fark etmeden yapılan 4 yaygın bakım hatası",
        format: "carousel",
        hookIdea: "İyi niyetle yaptığın bu küçük alışkanlık uzun vadede ters etki verebilir.",
        hookType: "Doğru Bilinen Yanlışlar",
        rationale: "Anlaşılır önleyici rehberler yüksek kaydetme ve aile içi paylaşım alır.",
        targetGoal: "Kaydetme ve güven inşası",
        suggestedSlot: "Pazartesi · 20:00",
      },
      {
        title: "Uzmanımıza bu hafta en çok sorulan tek soru",
        format: "reels",
        hookIdea: "Bu soruyu bu hafta en az 10 danışanımız aynı cümleyle sordu.",
        hookType: "Soru-Cevap Otoritesi",
        rationale: "Gerçek hasta soruları yüksek izlenme tamamlama oranı getirir.",
        targetGoal: "Profil ziyareti ve uzmanlık algısı",
        suggestedSlot: "Perşembe · 20:30",
      },
    ],
  },
  {
    id: "fitness_wellness",
    groupId: "health_edu",
    groupLabel: "Sağlık, Klinik, Spor ve Eğitim",
    label: "Spor, Pilates & Wellness",
    shortDescription: "Pilates stüdyoları, yoga, antrenörlük ve sağlıklı hareket markaları",
    recommendedFormats: ["reels", "carousel", "post"],
    hookArchetypes: [
      "Masa Başında 2 Dakikalık Rahatlama Akışı",
      "Hareket Formunda Küçük Ama Kritik Düzeltme",
      "Başlangıç Seviyesi İçin Sürdürülebilir Rutin",
      "Nefes & Duruş Farkındalığı",
    ],
    visualArtDirection:
      "Aydınlık ahşap/gün ışıklı stüdyo, temiz hareket kadrajı, gerçek nefes ve duruş detayı, aşırı agresif karanlık spor salonu klişelerinden uzak.",
    clichesToAvoid: [
      "Gerçekçi olmayan vücut dönüşüm baskısı",
      "Karanlık neon ışıkta bağıran motivasyon videoları",
      "Hızlandırılmış takip edilemeyen egzersiz kesitleri",
    ],
    peakDays: ["Pazartesi", "Çarşamba", "Cumartesi"],
    peakHours: ["08:00", "18:30"],
    defaultPillars: "Doğru hareket formu · Günlük mikro egzersizler · Stüdyo enerjisi",
    defaultTone: "Motive edici, yargılamayan, sürdürülebilir ve enerjik eğitmen dili",
    keywords: ["spor", "pilates", "yoga", "fitness", "wellness", "egzersiz", "antrenör", "koşu", "stüdyo", "hareket"],
    starterIdeas: [
      {
        title: "Tüm gün bilgisayar başında oturanlar için 30 saniyelik sırt açma akışı",
        format: "reels",
        hookIdea: "Omuzlarını şu an aşağı bırak ve bu 3 hareketi akşam dene.",
        hookType: "Anında Uygulama",
        rationale: "Pratik kısa egzersiz Reels'leri spor dikeyinde en yüksek kaydetme oranına sahiptir.",
        targetGoal: "Kaydetme ve deneme dersi talebi",
        suggestedSlot: "Pazartesi · 18:30",
      },
      {
        title: "Haftada 2 gün düzenli hareketin 6 haftadaki gerçek etkisi",
        format: "carousel",
        hookIdea: "Her gün 2 saat spor yapmana gerek yok; süreklilik yoğunluğu yener.",
        hookType: "Sürdürülebilirlik Kancası",
        rationale: "Gerçekçi beklenti sunan içerikler yeni başlayanların üyelik kararını kolaylaştırır.",
        targetGoal: "Üyelik ve deneme dersi kaydı",
        suggestedSlot: "Çarşamba · 08:30",
      },
      {
        title: "Bu harekette belini değil merkezini çalıştıran tek açı farkı",
        format: "reels",
        hookIdea: "Aynı hareket, 2 santimlik duruş farkıyla bambaşka sonuç verir.",
        hookType: "Form Düzeltme",
        rationale: "Uzmanlık gösteren form düzeltmeleri eğitmen güvenilirliğini hızla büyütür.",
        targetGoal: "Keşfet erişimi ve takipçi kazanımı",
        suggestedSlot: "Cumartesi · 09:30",
      },
    ],
  },
  {
    id: "education_edtech",
    groupId: "health_edu",
    groupLabel: "Sağlık, Klinik, Spor ve Eğitim",
    label: "Eğitim, Kurs & EdTech",
    shortDescription: "Online akademiler, dil okulları, kariyer eğitimleri ve koçluk",
    recommendedFormats: ["carousel", "reels", "post"],
    hookArchetypes: [
      "3 Dakikada Kavram / Yöntem Özeti",
      "Öğrenmeyi Yavaşlatan Yaygın Çalışma Hatası",
      "Mezun / Öğrenci Gerçek İlerleme Hikayesi",
      "Adım Adım Yol Haritası",
    ],
    visualArtDirection:
      "Temiz editoryal not defteri/kitap/çalışma masası atmosferi, yüksek okunabilirlikli karusel diyagramları, sıcak gün ışığı.",
    clichesToAvoid: [
      "Yazı duvarına dönüşen okunaksız bilgi kartları",
      "Klişe mezuniyet kepli stok fotoğraflar",
      "Abartılı '1 haftada uzman ol' vaatleri",
    ],
    peakDays: ["Pazartesi", "Çarşamba", "Pazar"],
    peakHours: ["19:30", "21:00"],
    defaultPillars: "Mikro dersler · Öğrenme stratejileri · Gerçek öğrenci çıktıları",
    defaultTone: "Açıklayıcı, cesaretlendirici, yapılandırılmış ve modern mentor dili",
    keywords: ["eğitim", "kurs", "akademi", "dil", "edtech", "okul", "koçluk", "sınav", "kariyer", "öğrenme", "education"],
    starterIdeas: [
      {
        title: "Sıfırdan başlayanlar için 4 haftalık gerçekçi öğrenme yol haritası",
        format: "carousel",
        hookIdea: "Nereden başlayacağını bilemediğin için erteliyorsan bu 5 adımı kaydet.",
        hookType: "Yol Haritası",
        rationale: "Yapılandırılmış öğrenme haritaları eğitim hesaplarında en çok kaydedilen içeriktir.",
        targetGoal: "Kaydetme ve program başvurusu",
        suggestedSlot: "Pazar · 20:30",
      },
      {
        title: "Saatlerce video izleyip neden hâlâ pratiğe geçemiyoruz?",
        format: "reels",
        hookIdea: "Pasif izlemek öğrenme hissi verir ama beceriyi kurmaz.",
        hookType: "Öğrenme İçgörüsü",
        rationale: "Hedef kitlenin doğrudan yaşadığı tıkanmayı isimlendirmek yüksek etkileşim getirir.",
        targetGoal: "Keşfet erişimi ve yorum etkileşimi",
        suggestedSlot: "Pazartesi · 19:30",
      },
      {
        title: "Tek bir yöntemle karmaşık konuyu 15 dakikada kalıcı hale getirmek",
        format: "carousel",
        hookIdea: "Not almak değil, kendi cümlenle özetlemek hafızayı açar.",
        hookType: "Pratik Teknik",
        rationale: "Uygulanabilir teknikler arkadaşa gönderme oranını yükseltir.",
        targetGoal: "Paylaşım ve bülten/kurs kaydı",
        suggestedSlot: "Çarşamba · 20:00",
      },
    ],
  },
  {
    id: "nutrition_organic",
    groupId: "health_edu",
    groupLabel: "Sağlık, Klinik, Spor ve Eğitim",
    label: "Beslenme & Sağlıklı Yaşam",
    shortDescription: "Diyetisyenler, organik gıda markaları, takviye ve fonksiyonel beslenme",
    recommendedFormats: ["carousel", "reels", "post"],
    hookArchetypes: [
      "Etiket Okuma & İçerik Kıyaslama",
      "5 Dakikada Dengeli Öğün / Tarif",
      "Gün İçi Enerji Düşüşünün Gerçek Sebebi",
      "Sürdürülebilir Alışkanlık Değişimi",
    ],
    visualArtDirection:
      "Doğal pazar/mutfak ışığı, taze ham malzeme dokuları, keten örtü ve mat seramik kaplar, klinik soğukluktan uzak sıcak doğal tonlar.",
    clichesToAvoid: [
      "Yasakçı ve suçlayıcı diyet dili",
      "Aşırı parlak stok meyve-sebze kolajları",
      "Bilimsel temelsiz detoks vaatleri",
    ],
    peakDays: ["Pazartesi", "Perşembe", "Pazar"],
    peakHours: ["12:00", "19:30"],
    defaultPillars: "Etiket okuma · Pratik dengeli tarifler · Bilimsel beslenme notları",
    defaultTone: "Dengeli, destekleyici, bilimsel ve günlük hayata uygulanabilir dil",
    keywords: ["beslenme", "diyet", "diyetisyen", "organik", "sağlıklı", "takviye", "vitamin", "tarif", "nutrition"],
    starterIdeas: [
      {
        title: "Market rafında 'sağlıklı' görünüp aslında şeker yüklü 3 etiket detayı",
        format: "carousel",
        hookIdea: "Paketin ön yüzüne değil, arkasındaki şu 2 satıra bak.",
        hookType: "Etiket Okuma",
        rationale: "Alışverişte işe yarayan etiket rehberleri yüksek kaydetme üretir.",
        targetGoal: "Kaydetme ve takipçi artışı",
        suggestedSlot: "Pazar · 19:30",
      },
      {
        title: "Öğleden sonra 15:00 enerji düşüşünü önleyen 5 dakikalık tabak dengesi",
        format: "reels",
        hookIdea: "3. kahveye uzanmadan önce öğle tabağındaki şu eksikliğe bak.",
        hookType: "Günlük Problem",
        rationale: "Ofis çalışanlarının günlük yaşadığı soruna somut çözüm yüksek izlenme alır.",
        targetGoal: "Keşfet erişimi ve danışmanlık/ürün ilgisi",
        suggestedSlot: "Pazartesi · 12:30",
      },
      {
        title: "Haftalık hazırlıkta 30 dakikayla 4 gün rahat ettiren akıllı liste",
        format: "carousel",
        hookIdea: "Sağlıklı beslenmek irade değil, doğru hazırlık meselesidir.",
        hookType: "Haftalık Plan",
        rationale: "Hafta başı hazırlık listeleri sürekli tekrar açılıp kaydedilir.",
        targetGoal: "Kaydetme ve sadık topluluk",
        suggestedSlot: "Perşembe · 19:30",
      },
    ],
  },

  // 4. Emlak, Mimarlık, Turizm ve Yerel Hizmetler
  {
    id: "real_estate",
    groupId: "real_estate_local",
    groupLabel: "Emlak, Mimarlık, Turizm ve Yerel Hizmetler",
    label: "Emlak & Gayrimenkul",
    shortDescription: "Gayrimenkul danışmanları, konut projeleri ve ticari mülk portföyleri",
    recommendedFormats: ["reels", "carousel", "post"],
    hookArchetypes: [
      "30 Saniyede Akıcı Mekân Turu & Işık Analizi",
      "Ev Alırken / Kiralarken Gözden Kaçan 4 Detay",
      "Semt & Yaşam Alışkanlığı Perspektifi",
      "Yatırım Değeri & Metrekare Kıyaslaması",
    ],
    visualArtDirection:
      "Gerçek gün ışığında dikey mimari hatları bozmayan doğal çekimler, pencereden manzara/mahalle dokusu, sade bilgi şeritleri, aşırı geniş açı balık gözü bozulmasından uzak.",
    clichesToAvoid: [
      "Aşırı HDR parlatılmış yapay gökyüzü montajları",
      "Hızlı dönen baş döndürücü telefon turları",
      "Büyük sarı fiyat etiketleriyle kaplanmış görseller",
    ],
    peakDays: ["Çarşamba", "Cuma", "Pazar"],
    peakHours: ["19:30", "21:00"],
    defaultPillars: "Mekân ve ışık turları · Alıcı rehberleri · Semt kültürü",
    defaultTone: "Güvenilir, seçici, bölgeye hâkim ve şeffaf danışman dili",
    keywords: ["emlak", "gayrimenkul", "konut", "daire", "villa", "arsa", "real estate", "ev", "proje", "kiralık", "satılık"],
    starterIdeas: [
      {
        title: "Bir daireye girer girmez 60 saniyede bakmanız gereken 4 teknik detay",
        format: "carousel",
        hookIdea: "Mutfak dolabı değişir ama bu 4 detayı sonradan değiştiremezsiniz.",
        hookType: "Alıcı Kontrol Listesi",
        rationale: "Pratik kontrol listeleri ev arayanlar tarafından kaydedilip eş/aileyle paylaşılır.",
        targetGoal: "Kaydetme ve danışmanlık talebi",
        suggestedSlot: "Pazar · 20:00",
      },
      {
        title: "Sabah ışığını doğrudan alan bu salonun gerçek 20 saniyelik turu",
        format: "reels",
        hookIdea: "İlan fotoğraflarının gösteremediği tek şey evin saat 10:00 ışığıdır.",
        hookType: "Doğal Mekân Turu",
        rationale: "Sakin ve gerçekçi dikey turlar nitelikli alıcı DM'leri getirir.",
        targetGoal: "Portföy randevusu ve DM",
        suggestedSlot: "Cuma · 19:30",
      },
      {
        title: "Bu semtte yatırım yaparken metrekareden önce sorulacak 3 soru",
        format: "carousel",
        hookIdea: "Aynı caddede iki bina arasında neden %25 değer farkı oluşur?",
        hookType: "Bölge Analizi",
        rationale: "Yerel uzmanlık kanıtı yüksek bütçeli alıcılarda güven oluşturur.",
        targetGoal: "Yatırımcı erişimi ve uzmanlık algısı",
        suggestedSlot: "Çarşamba · 20:30",
      },
    ],
  },
  {
    id: "architecture_design",
    groupId: "real_estate_local",
    groupLabel: "Emlak, Mimarlık, Turizm ve Yerel Hizmetler",
    label: "Mimarlık & İç Tasarım",
    shortDescription: "Mimarlık ofisleri, iç mimarlar, peyzaj ve mekân tasarım stüdyoları",
    recommendedFormats: ["carousel", "reels", "post"],
    hookArchetypes: [
      "Şantiyeden Teslime Dönüşüm Hikayesi",
      "Malzeme Paleti (Moodboard) & Gerçek Uygulama",
      "Plan Çiziminden 1 Akıllı Alan Çözümü",
      "Işık, Akustik ve Oran Detayı",
    ],
    visualArtDirection:
      "Dergi kalitesinde mimari fotoğrafçılık, malzeme numunelerinin gerçek dokusu, temiz çizim/plan kesitleri ve doğal gün ışığı geçişleri.",
    clichesToAvoid: [
      "Ruhsuz aşırı parlak 3D katalog görselleri",
      "Detay anlatmadan sadece müzikle geçen hızlı slaytlar",
      "Gereksiz teknik jargon duvarları",
    ],
    peakDays: ["Salı", "Perşembe", "Pazar"],
    peakHours: ["20:00", "21:30"],
    defaultPillars: "Önce-sonra süreçleri · Malzeme seçimleri · Akıllı mekân çözümleri",
    defaultTone: "Kültürlü, yalın, detay odaklı ve ilham veren mimari stüdyo dili",
    keywords: ["mimarlık", "mimar", "iç mimar", "tasarım", "dekor", "tadilat", "architecture", "interior", "şantiye", "peyzaj"],
    starterIdeas: [
      {
        title: "Karanlık ve dar koridoru tek bir malzeme kararıyla nasıl açtık?",
        format: "carousel",
        hookIdea: "Duvar yıkmadan mekânı iki kat geniş hissettiren plan çözümü.",
        hookType: "Önce / Sonra Analizi",
        rationale: "Çözüm gerekçesini anlatan dönüşüm karuselleri proje teklifi taleplerini büyütür.",
        targetGoal: "Proje talebi ve kaydetme",
        suggestedSlot: "Perşembe · 20:30",
      },
      {
        title: "Bu evin tüm karakterini belirleyen 4 doğal malzeme numunesi",
        format: "reels",
        hookIdea: "Masa üstündeki bu 4 doku, 3 ay sonra bütün eve dönüştü.",
        hookType: "Malzeme Hikayesi",
        rationale: "Numuneden gerçeğe geçiş kurgusu yüksek izlenme tamamlama sağlar.",
        targetGoal: "Keşfet erişimi ve marka imzası",
        suggestedSlot: "Salı · 20:00",
      },
      {
        title: "Tadilata başlamadan önce bütçeyi koruyan 3 planlama kuralı",
        format: "carousel",
        hookIdea: "Tadilat bütçesini aşan şey malzeme değil, sırasız alınan kararlardır.",
        hookType: "Uzman Rehberi",
        rationale: "Potansiyel müşterilerin en büyük kaygısına yanıt verir.",
        targetGoal: "Danışmanlık ve teklif DM'i",
        suggestedSlot: "Pazar · 20:30",
      },
    ],
  },
  {
    id: "travel_hospitality",
    groupId: "real_estate_local",
    groupLabel: "Emlak, Mimarlık, Turizm ve Yerel Hizmetler",
    label: "Turizm, Otel & Deneyim",
    shortDescription: "Butik oteller, seyahat acenteleri, rota ve gastronomi deneyimleri",
    recommendedFormats: ["reels", "carousel", "post"],
    hookArchetypes: [
      "Sabah Uyanış Anı & Yerel Sesler",
      "48 Saatlik Gizli Yerel Rota",
      "Sadece Misafirlerin Bildiği Küçük Ayrıntı",
      "Sezon Dışı Sakinlik & Atmosfer",
    ],
    visualArtDirection:
      "35mm film sıcaklığında gün doğumu/batımı doğal ışık, otantik yerel dokular, kalabalıktan uzak gerçek anlar, yapay turkuaz filtrelerinden uzak.",
    clichesToAvoid: [
      "Aşırı maviye boyanmış yapay deniz/havuz filtreleri",
      "Klişe valiz/uçak kanadı stok görüntüleri",
      "Sadece oda fiyatı yazan broşür tasarımları",
    ],
    peakDays: ["Çarşamba", "Cuma", "Pazar"],
    peakHours: ["19:00", "21:00"],
    defaultPillars: "Mekân atmosferi · Yerel rota rehberleri · Misafir deneyimi",
    defaultTone: "Davetkâr, hikâyeci, duyusal ve zarif keşif dili",
    keywords: ["turizm", "otel", "butik otel", "seyahat", "tatil", "rota", "travel", "hotel", "tur", "glamping", "villa"],
    starterIdeas: [
      {
        title: "Burada sabah 07:30'da telefonuna değil, sadece bu sese uyanıyorsun",
        format: "reels",
        hookIdea: "Şehirden 2 saat uzakta zamanın yavaşladığı o ilk sabah anı.",
        hookType: "Duyusal Atmosfer",
        rationale: "Duyusal atmosfer videoları seyahat planlayanlar arasında en çok DM ile paylaşılır.",
        targetGoal: "Rezervasyon ilgisi ve kaydetme",
        suggestedSlot: "Cuma · 19:30",
      },
      {
        title: "Turistik kalabalığa girmeden bölgede 48 saatlik gerçek rota",
        format: "carousel",
        hookIdea: "Rehber kitaplarda olmayan 5 durakla hafta sonu planı.",
        hookType: "Yerel Rota Rehberi",
        rationale: "Hafta sonu rota karuselleri çok yüksek kaydetme ve geri dönüş sağlar.",
        targetGoal: "Kaydetme ve profil keşfi",
        suggestedSlot: "Çarşamba · 20:00",
      },
      {
        title: "Bahar ve sonbaharda buranın yazdan bile güzel olmasının 3 sebebi",
        format: "post",
        hookIdea: "Sakinliği sevenler için en iyi sezon aslında şimdi başlıyor.",
        hookType: "Sezon Uzatma",
        rationale: "Ara sezon doluluk oranını artırmak için doğrudan niyet oluşturur.",
        targetGoal: "Ara sezon rezervasyonu",
        suggestedSlot: "Pazar · 20:30",
      },
    ],
  },
  {
    id: "local_services",
    groupId: "real_estate_local",
    groupLabel: "Emlak, Mimarlık, Turizm ve Yerel Hizmetler",
    label: "Yerel Hizmetler & Atölye",
    shortDescription: "Kuaför, bakım atölyeleri, çiçekçi, fotoğrafçı, danışmanlık ve yerel işletmeler",
    recommendedFormats: ["reels", "carousel", "post"],
    hookArchetypes: [
      "İş Başında Ustalık & Detay Süreci",
      "Müşteri Öncesi / Sonrası Gerçek Dönüşüm",
      "Hizmet Almadan Önce Bilmen Gereken 3 Şey",
      "Atölye / Ekip Tanışma Hikayesi",
    ],
    visualArtDirection:
      "Gerçek atölye/işletme içi doğal gün ışığı, ustanın elleri ve araçları, samimi yerel atmosfer ve sade okunaklı başlıklar.",
    clichesToAvoid: [
      "Stok fotoğraflı genel hizmet ilanları",
      "Sadece telefon numarası yazan kampanya afişleri",
      "Yapay stüdyo ışıklı sahte müşteri gülüşleri",
    ],
    peakDays: ["Salı", "Perşembe", "Cumartesi"],
    peakHours: ["18:30", "20:00"],
    defaultPillars: "Ustalık süreci · Gerçek iş örnekleri · Sık sorulan sorular",
    defaultTone: "Güven veren, ulaşılabilir, işinin ehli ve samimi yerel esnaf/atölye dili",
    keywords: ["yerel", "hizmet", "atölye", "kuaför", "çiçek", "bakım", "servis", "danışmanlık", "fotoğraf", "tamir", "etkinlik"],
    starterIdeas: [
      {
        title: "Müşterinin 15 dakikalık talebini 20 saniyede nasıl teslim ettik?",
        format: "reels",
        hookIdea: "İşin en keyifli kısmı son dokunuşta ortaya çıkan fark.",
        hookType: "Süreç & Sonuç",
        rationale: "Gerçek çalışma anları yerel işletmelerde güveni ve randevu mesajlarını hızlandırır.",
        targetGoal: "Yerel keşif ve randevu/DM",
        suggestedSlot: "Perşembe · 19:00",
      },
      {
        title: "Randevu almadan önce bize en çok sorulan 4 sorunun net cevabı",
        format: "carousel",
        hookIdea: "Süre, süreç ve hazırlık hakkında merak edilen her şey tek yerde.",
        hookType: "Şeffaf SSS",
        rationale: "Süreç belirsizliğini kaldırmak yerel hizmet dönüşümünü doğrudan artırır.",
        targetGoal: "Kaydetme ve WhatsApp/DM dönüşümü",
        suggestedSlot: "Salı · 19:30",
      },
      {
        title: "Atölyede her gün elimizin altında olan 3 vazgeçilmez detay",
        format: "post",
        hookIdea: "Kaliteyi belirleyen şey büyük sözler değil, kullandığın malzemedir.",
        hookType: "Atölye Kültürü",
        rationale: "İnsan ve zanaat odaklı kareler mahalle/şehir içi marka sadakati kurar.",
        targetGoal: "Marka güveni ve yerel bilinirlik",
        suggestedSlot: "Cumartesi · 18:30",
      },
    ],
  },
];

export function isPresetSectorId(sectorId?: string): boolean {
  if (!sectorId) return false;
  return SECTOR_CATALOG.some((s) => s.id === sectorId);
}

export function getSectorById(sectorId?: string): SectorProfile | undefined {
  if (!sectorId) return undefined;
  return SECTOR_CATALOG.find((s) => s.id === sectorId);
}

function normalizeTr(text: string): string {
  return text
    .toLocaleLowerCase("tr-TR")
    .replace(/ı/g, "i")
    .replace(/ğ/g, "g")
    .replace(/ü/g, "u")
    .replace(/ş/g, "s")
    .replace(/ö/g, "o")
    .replace(/ç/g, "c")
    .trim();
}

/**
 * Matches a preset sector by ID or fuzzy category keywords; otherwise constructs
 * a tailored custom SectorProfile inheriting structural playbook rules from the closest vertical.
 */
export function resolveSectorProfile(
  sectorId?: string,
  category?: string
): SectorProfile {
  if (sectorId) {
    const exact = getSectorById(sectorId);
    if (exact) return exact;
  }

  const rawCategory = clampStr(category || "", 60);
  const norm = normalizeTr(rawCategory);

  if (norm) {
    // 1. Exact label match
    const byLabel = SECTOR_CATALOG.find((s) => normalizeTr(s.label) === norm);
    if (byLabel) return byLabel;

    // 2. Keyword scoring match
    let best: SectorProfile | null = null;
    let bestScore = 0;
    for (const sector of SECTOR_CATALOG) {
      let score = 0;
      for (const kw of sector.keywords) {
        const nkw = normalizeTr(kw);
        if (norm === nkw) score += 4;
        else if (norm.includes(nkw) || nkw.includes(norm)) score += 2;
      }
      if (score > bestScore) {
        bestScore = score;
        best = sector;
      }
    }

    // If explicitly marked custom (sectorId === "custom" or starts with "custom:") OR no keyword matched
    const explicitlyCustom = Boolean(
      sectorId && (sectorId === "custom" || sectorId.startsWith("custom:"))
    );
    if (!explicitlyCustom && best && bestScore >= 2) {
      return best;
    }

    const base = best || SECTOR_CATALOG[4]; // Fallback strategy backbone: SaaS / editorial
    const customSlug =
      norm.replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "").slice(0, 40) || "ozel";

    return {
      ...base,
      id: `custom:${customSlug}`,
      groupId: "custom",
      groupLabel: "Özel Sektör",
      label: rawCategory,
      shortDescription: `${rawCategory} dikeyine özel uyarlanmış editoryal içerik stratejisi`,
      isCustom: true,
      visualArtDirection: `${rawCategory} alanında gerçek kullanım ortamı, doğal gün ışığı, dokunsal malzemeler ve sektör klişelerinden arındırılmış özgün 35mm editoryal fotoğrafçılık.`,
      starterIdeas: [
        {
          title: `${rawCategory} alanında müşterilerin en sık sorduğu soruya 20 saniyede net yanıt`,
          format: "reels",
          hookIdea: `${rawCategory} seçerken çoğu kişi yanlış detaya bakıyor.`,
          hookType: "Sektörel İçgörü",
          rationale: "Özel sektör dikeylerinde uzmanlık gösteren kısa yanıtlar yüksek keşfet erişimi sağlar.",
          targetGoal: "Keşfet erişimi ve profil ziyareti",
          suggestedSlot: `${base.peakDays[0]} · ${base.peakHours[0]}`,
        },
        {
          title: `${rawCategory} sürecinde fark yaratan 4 gerçek kalite kriteri`,
          format: "carousel",
          hookIdea: "Dışarıdan benzer görünen iki hizmeti birbirinden ayıran 4 işaret.",
          hookType: "Karşılaştırma & Kanıt",
          rationale: "Kriter öğreten karuseller niş kitlede yüksek kaydetme ve güven üretir.",
          targetGoal: "Kaydetme ve teklif/DM talebi",
          suggestedSlot: `${base.peakDays[1] || "Perşembe"} · ${base.peakHours[0]}`,
        },
        {
          title: `Perde arkası: ${rawCategory} işimizin bir gününde görünmeyen özen`,
          format: "post",
          hookIdea: "Sonuç kadar o sonuca giden süreç de markanın imzasıdır.",
          hookType: "Perde Arkası Hikaye",
          rationale: "Gerçek çalışma anları benzer firmalardan ayrışmayı hızlandırır.",
          targetGoal: "Marka farklılaşması ve güven",
          suggestedSlot: `${base.peakDays[2] || "Pazar"} · ${base.peakHours[1] || "20:00"}`,
        },
      ],
    };
  }

  return SECTOR_CATALOG[4]; // Default: Yazılım & SaaS
}

export function buildSectorWeeklyRecommendations(
  profile: SectorProfile
): Omit<WeeklyRecommendation, "id">[] {
  return profile.starterIdeas.map((idea) => ({
    title: idea.title,
    format: idea.format,
    hookIdea: idea.hookIdea,
    hookType: idea.hookType,
    rationale: idea.rationale,
    targetGoal: idea.targetGoal,
    suggestedSlot: idea.suggestedSlot,
  }));
}

export function getSectorPromptBlock(profile: SectorProfile): string {
  return `SEÇİLİ SEKTÖR OYUN KİTABI (${profile.label} · ${profile.groupLabel}):
- Önerilen format önceliği: ${profile.recommendedFormats.join(" > ")}
- Bu sektörde yüksek performans veren kanca kalıpları: ${profile.hookArchetypes.join(" | ")}
- Sektöre uygun görsel sanat yönlendirmesi: ${profile.visualArtDirection}
- Bu sektörde kesinlikle kaçınılacak klişeler: ${profile.clichesToAvoid.join(" | ")}
- Sektör zirve paylaşım zamanları: ${profile.peakDays.join(", ")} (${profile.peakHours.join(" / ")})`;
}
