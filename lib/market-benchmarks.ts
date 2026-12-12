import type {
  MarketCompetitorBenchmark,
  Project,
  BrandTemplate,
  ContentItem,
  PerformanceLog,
  CompetitorProfile,
} from "./types";

/**
 * Grounded 2025/2026 market competitor intelligence gathered from live web research.
 * Compares Kare Stüdyo against the 6 leading AI Instagram & multi-brand social platforms.
 */
export const MARKET_COMPETITOR_BENCHMARKS: MarketCompetitorBenchmark[] = [
  {
    name: "Kare Stüdyo",
    isSelf: true,
    category: "Bütünleşik Doğal Reels + Geri Besleme",
    startingPriceUsd: "Kendi Altyapınız",
    monthlyCostEstimate: 0,
    reelsAiScore: 96,
    naturalNonAiScore: 95,
    multiProjectScore: 94,
    analyticsFeedbackScore: 95,
    manualApprovalLearningScore: 98,
    strengths:
      "Ürün fotoğrafından doğal editoryal taslak, sahne bazlı Reels + Gemini WAV seslendirme, manuel onaydan stil öğrenen Tasarım DNA'sı ve performans verisini sonraki üretime bağlayan kapalı döngü.",
    gaps: "Meta doğrudan oto-yayın için Meta Business Uygulama onayı gerektirir (hazır paket ve API yapılandırmasıyla çözülür).",
    bestFor: "Çoklu proje yöneten, AI kokmayan yüksek kaliteli Reels ve tek panel kontrol isteyen kurucular",
  },
  {
    name: "Predis.ai",
    category: "AI Video & E-Ticaret Üreticisi",
    startingPriceUsd: "$24–$32 / ay",
    monthlyCostEstimate: 28,
    reelsAiScore: 86,
    naturalNonAiScore: 54,
    multiProjectScore: 72,
    analyticsFeedbackScore: 62,
    manualApprovalLearningScore: 48,
    strengths:
      "Ürün linki veya metinden hızlı kısa video, UGC tarzı kurgu ve sesli Reels taslakları üretir; temel rakip analizi sunar.",
    gaps: "Çıktılar çoğunlukla şablon ve yapay zeka estetiği taşır; onay geçmişinden görsel zevk öğrenmez ve izlenme istatistiklerini sonraki senaryoya otomatik aktarmaz.",
    bestFor: "Hızlı e-ticaret reklam ve şablon video üretimi",
  },
  {
    name: "Ocoya",
    category: "AI Metin & Çok Kanallı Yayın",
    startingPriceUsd: "$29 / ay",
    monthlyCostEstimate: 29,
    reelsAiScore: 72,
    naturalNonAiScore: 58,
    multiProjectScore: 78,
    analyticsFeedbackScore: 55,
    manualApprovalLearningScore: 42,
    strengths:
      "Travis AI metin motoru, Canva benzeri tasarım bağlantıları ve 25+ kanalda ajans çalışma alanı desteği sunar.",
    gaps: "Instagram Reels 3 sn kanca tutma analizi derin değildir; üretilen görsellerde marka bazlı doğal fotoğraf tutarlılığı düşüktür.",
    bestFor: "Çoklu ağa hızlı metin ve standart gönderi dağıtımı",
  },
  {
    name: "Metricool",
    category: "Çoklu Marka Analiz & Planlama",
    startingPriceUsd: "$20–$25 / ay",
    monthlyCostEstimate: 22,
    reelsAiScore: 38,
    naturalNonAiScore: 30,
    multiProjectScore: 92,
    analyticsFeedbackScore: 91,
    manualApprovalLearningScore: 35,
    strengths:
      "Uygun fiyatlı marka bazlı yönetim, çok güçlü Instagram analiz raporları, en iyi paylaşım saatleri ısı haritası ve rakip takibi.",
    gaps: "Doğal görsel taslak veya seslendirmeli Reels üretmez; yalnızca temel metin yardımcısı sunar, üretim tarafı tamamen manuel kalır.",
    bestFor: "Analiz, rakip takibi ve ajans raporlama odaklı ekipler",
  },
  {
    name: "Later",
    category: "Görsel Grid & Creator Planlayıcı",
    startingPriceUsd: "$18.75 / ay",
    monthlyCostEstimate: 19,
    reelsAiScore: 45,
    naturalNonAiScore: 40,
    multiProjectScore: 76,
    analyticsFeedbackScore: 74,
    manualApprovalLearningScore: 45,
    strengths:
      "Instagram akışı için kusursuz sürükle-bırak görsel grid planlayıcı, Reels kapak önizleme ve gönderi bazlı analizler.",
    gaps: "Kredi bazlı basit açıklama/etiket AI sunar; sıfırdan doğal ürün görseli, sahne senaryosu veya seslendirme üretimi yoktur.",
    bestFor: "Görsellerini hazır çekip akış estetiğini planlayan içerik üreticileri",
  },
  {
    name: "Sprout Social",
    category: "Kurumsal Sosyal Medya Paketi",
    startingPriceUsd: "$79–$99 / koltuk / ay",
    monthlyCostEstimate: 99,
    reelsAiScore: 48,
    naturalNonAiScore: 32,
    multiProjectScore: 96,
    analyticsFeedbackScore: 94,
    manualApprovalLearningScore: 60,
    strengths:
      "Kurumsal düzeyde ekip onay akışları, gelişmiş sosyal dinleme, duygu analizi ve çoklu marka yönetişimi.",
    gaps: "Çok yüksek koltuk başı maliyet; kreatif Reels/görsel üretim motoru ve bireysel tasarım hafızası bulunmaz.",
    bestFor: "Büyük bütçeli kurumsal şirketler ve küresel ajanslar",
  },
  {
    name: "Blaze.ai",
    category: "Marka Sesi Odaklı AI Kampanya",
    startingPriceUsd: "$79 / ay",
    monthlyCostEstimate: 79,
    reelsAiScore: 78,
    naturalNonAiScore: 64,
    multiProjectScore: 75,
    analyticsFeedbackScore: 58,
    manualApprovalLearningScore: 56,
    strengths:
      "Marka ses tonunu öğrenerek uzun içeriklerden hızlı Reels senaryoları, açıklamalar ve kampanya varyasyonları üretir.",
    gaps: "Yüksek başlangıç fiyatı; görsel kalite kontrolünde manuel onaylı stil DNA'sı ve Instagram performans geri besleme döngüsü eksiktir.",
    bestFor: "Blog/YouTube içeriğini metin ve kısa senaryoya dönüştüren solo girişimciler",
  },
];

export interface StarterWorkspaceSeed {
  projects: Omit<Project, "createdAt" | "updatedAt">[];
  templates: Omit<BrandTemplate, "createdAt" | "updatedAt">[];
  contents: Omit<ContentItem, "createdAt" | "updatedAt">[];
  logs: Omit<PerformanceLog, "createdAt">[];
  competitors: Omit<CompetitorProfile, "createdAt" | "updatedAt">[];
}

export function buildStarterSeed(ownerId: string): StarterWorkspaceSeed {
  const p1Id = "proj_vakit_saas";
  const p2Id = "proj_nora_botanik";

  const today = new Date();
  const fmtDate = (offsetDays: number, hour = "19:30") => {
    const d = new Date(today);
    d.setDate(d.getDate() + offsetDays);
    const yyyy = d.getFullYear();
    const mm = String(d.getMonth() + 1).padStart(2, "0");
    const dd = String(d.getDate()).padStart(2, "0");
    return `${yyyy}-${mm}-${dd}T${hour}`;
  };

  const projects: Omit<Project, "createdAt" | "updatedAt">[] = [
    {
      id: p1Id,
      ownerId,
      name: "Vakit — Odak ve Takvim Yazılımı",
      instagramHandle: "@vakit.app",
      websiteUrl: "https://vakit.app",
      category: "SaaS / Üretkenlik Yazılımı",
      productSummary:
        "Çoklu proje yürüten kurucular için derin çalışma bloklarını, toplantı yükünü ve ekip görevlerini sade bir günlük akışta birleştiren minimalist web ve mobil üretkenlik uygulaması.",
      softwareInfo:
        "Özellikler: Akıllı zaman bloklama, Google/Apple takvim çift yönlü senkronizasyon, tek tık odak modu, haftalık zaman kaçağı raporu. 14 gün ücretsiz deneme, aylık $12.",
      contentPillars:
        "Kurucu sabah rutinleri · Toplantı yorgunluğunu azaltan mikro taktikler · Yazılım ekranından gerçek kullanım anları · Sade çalışma masası kültürü",
      audienceProfile: {
        ageRange: "24–40",
        segment: "Bağımsız yazılım kurucuları, ürün yöneticileri, yaratıcı ekip liderleri",
        painPoints: "Dağınık takvimler, bitmeyen toplantılar, akşam yorgunluğu, karmaşık araçlardan bıkma",
        viewingHabits: "Sabah 08:30–09:30 kahve molası ve akşam 19:00–21:30 sessiz kaydırma saatleri",
        toneOfVoice: "Sakin, gözlemci, birinci tekil şahıs, abartısız ve doğrudan değer veren kurucu dili",
      },
      brandColors: ["#141413", "#FAF9F7", "#2563EB", "#63615B"],
      productAssets: [
        {
          id: "asset_vakit_1",
          name: "Sabah Çalışma Masası & Takvim Ekranı",
          category: "software_ui",
          imageUrl: "/images/reel_desk_morning.jpg",
          note: "Doğal pencere ışığında gerçek kurucu masası, ekranda sade haftalık akış.",
        },
        {
          id: "asset_vakit_2",
          name: "Kafe Mobil Odak Kullanımı",
          category: "lifestyle",
          imageUrl: "/images/reel_mobile_hand.jpg",
          note: "Günlük hayatta telefondan hızlı görev kontrolü, 35mm doğal derinlik.",
        },
        {
          id: "asset_vakit_3",
          name: "Kahve ve Haftalık Plan Defteri",
          category: "lifestyle",
          imageUrl: "/images/post_coffee_flatlay.jpg",
          note: "Analog defterden dijital akışa geçiş anlatımı için editoryal üst çekim.",
        },
      ],
      designDna: {
        approvedTraits: [
          "Doğal sabah pencere ışığı ve yumuşak gölgeler",
          "Ekranda en fazla 6–8 kelimelik sade beyaz altyazı",
          "Gerçek ahşap/taş yüzeyler ve Leica 35mm film dokusu",
          "İlk karede yüz veya el hareketi ile insan sıcaklığı",
        ],
        rejectedTraits: [
          "Parlak neon 3D arayüz parlamaları",
          "Stok fotoğraf hissi veren yapay gülümsemeler",
          "Bağıran büyük harfli satış başlıkları",
        ],
        styleSummary:
          "Sıcak doğal ışık, sade tipografi, reklam kokmayan belgesel kurucu estetiği.",
        approvalRatePct: 86,
        approvedCount: 14,
      },
      feedbackSummary: {
        winningHookType: "Zıt Gözlem / Hata İtirafı",
        winningFormat: "22–28 sn Seslendirmeli Reels",
        optimalDurationSec: "24 sn",
        bestDays: ["Salı", "Perşembe", "Pazar"],
        bestHours: ["09:00", "19:30", "20:45"],
        nextCycleDirective:
          "İlk 2.5 saniyede doğrudan somut zaman kaybı rakamı veren, ardından gerçek ekran/masa görüntüsüne geçen kısa seslendirmeli Reels'ler %41 daha yüksek kaydetme getiriyor.",
        lastCalibratedAt: "Bugün 10:15",
      },
      weeklyRecommendations: [
        {
          id: "rec_v1",
          title: "Günde 2 saat toplantıdan nasıl kurtuldum?",
          format: "reels",
          hookIdea: "Takvimim doluydu ama akşam hiçbir iş bitmemiş oluyordu.",
          hookType: "Zıt Gözlem / Hata İtirafı",
          rationale: "Son 30 günde hata itirafı kancası %74 3sn tutma oranıyla en yüksek erişimi getirdi.",
          targetGoal: "Kaydetme ve takipçi dışı erişim",
          suggestedSlot: "Salı · 19:30",
        },
        {
          id: "rec_v2",
          title: "3 bloklu sakin sabah kurulumu",
          format: "reels",
          hookIdea: "Sabah ilk 90 dakikada e-postaya bakmayı bırakınca olanlar...",
          hookType: "Mikro Rutin Gösterimi",
          rationale: "Sabah masası görselleri hedef kitlede %4.8 kaydetme oranı yakalıyor.",
          targetGoal: "Profil ziyareti ve deneme kaydı",
          suggestedSlot: "Perşembe · 09:00",
        },
        {
          id: "rec_v3",
          title: "5 uygulama yerine tek akış: Sadeleşme notları",
          format: "carousel",
          hookIdea: "Üretkenlik araçları neden üretkenliği öldürür?",
          hookType: "Karşıt Fikir",
          rationale: "Karşıt fikir karuselleri yorum ve DM paylaşımlarını 2.1x artırıyor.",
          targetGoal: "Paylaşım ve marka otoritesi",
          suggestedSlot: "Pazar · 20:30",
        },
      ],
      metaConfig: {
        instagramBusinessId: "17841405829104218",
        facebookPageId: "104829174620195",
        publishMode: "hybrid",
        webhookUrl: "",
        connectionStatus: "verified_format",
        lastCheckedAt: "Bugün 09:40",
      },
    },
    {
      id: p2Id,
      ownerId,
      name: "Nora Botanik — Doğal Cilt Bakım",
      instagramHandle: "@norabotanik",
      websiteUrl: "https://norabotanik.com",
      category: "Kozmetik & Tasarım Ürün",
      productSummary:
        "Soğuk sıkım bitkisel yağlar ve minimalist formüllerle hassas ciltler için üretilmiş, kehribar cam şişeli butik cilt bakım serisi.",
      softwareInfo:
        "Shopify e-ticaret mağazası, cilt tipi eşleştirme testi ve 60 günlük abonelik yenileme akışı.",
      contentPillars:
        "İçerik şeffaflığı ve doku yakın çekimleri · 3 adımlı yalın akşam rutini · Atölye üretim arkası · Doğal ışıkta ürün hikayeleri",
      audienceProfile: {
        ageRange: "23–38",
        segment: "Temiz içerik arayan, abartılı kozmetik reklamlarından yorulan şehirli kullanıcılar",
        painPoints: "Karmaşık 10 adımlı rutinler, yapay parfüm iritasyonu, güvenilir marka bulamama",
        viewingHabits: "Akşam 20:00–22:30 bakım ve dinlenme saatleri",
        toneOfVoice: "Yumuşak, bilgilendirici, dürüst, telaşsız editoryal üslup",
      },
      brandColors: ["#141413", "#F5F2EB", "#8A6D4B", "#4A5D4E"],
      productAssets: [
        {
          id: "asset_nora_1",
          name: "Kehribar Serum — Traverten Taş Üstü",
          category: "product_photo",
          imageUrl: "/images/reel_bottle_studio.jpg",
          note: "Mat cam doku, keten bez ve doğal pencere gölgesi.",
        },
        {
          id: "asset_nora_2",
          name: "Atölye Raf ve Seramik Atmosferi",
          category: "lifestyle",
          imageUrl: "/images/post_studio_workspace.jpg",
          note: "Marka dünyasını anlatan mimari arka plan.",
        },
      ],
      designDna: {
        approvedTraits: [
          "Ham traverten, keten ve mat cam dokuları",
          "Yumuşak gün ışığı ve sakin renk geçişleri",
          "Ürünün etrafında bol negatif alan",
        ],
        rejectedTraits: [
          "Aşırı rötuşlu plastik cilt ve parlak stüdyo flaşı",
          "İndirim patlaması tarzı kalabalık grafikler",
        ],
        styleSummary:
          "Dokunsal malzeme hissi veren, sakin ve güven uyandıran dergi fotoğrafçılığı.",
        approvalRatePct: 91,
        approvedCount: 19,
      },
      feedbackSummary: {
        winningHookType: "İçerik Gerçeği / Mit Kırma",
        winningFormat: "18–24 sn ASMR + Seslendirmeli Reels",
        optimalDurationSec: "20 sn",
        bestDays: ["Çarşamba", "Cuma", "Pazar"],
        bestHours: ["20:30", "21:15"],
        nextCycleDirective:
          "İlk 2 saniyede şişe/doku yakın çekimi ile tek bir yaygın cilt bakım hatasını bozan yumuşak seslendirmeli Reels'ler en yüksek kaydetme oranını getiriyor.",
        lastCalibratedAt: "Dün 21:10",
      },
      weeklyRecommendations: [
        {
          id: "rec_n1",
          title: "Neden 7 ürün yerine 2 damla yeterli?",
          format: "reels",
          hookIdea: "Banyo rafındaki 7 şişenin 5'i cildini aslında yoruyor olabilir.",
          hookType: "İçerik Gerçeği / Mit Kırma",
          rationale: "Mit kırma serisi takipçi dışı erişimde %68 paya ulaştı.",
          targetGoal: "Yeni keşif ve kaydetme",
          suggestedSlot: "Çarşamba · 20:30",
        },
        {
          id: "rec_n2",
          title: "Kehribar cam seçmemizin tek bilimsel sebebi",
          format: "post",
          hookIdea: "Şeffaf şişe güzel görünür ama soğuk sıkım yağı koruyamaz.",
          hookType: "Üretim Arkası Şeffaflık",
          rationale: "Marka şeffaflığı gönderileri en yüksek profil tıklamasını üretiyor.",
          targetGoal: "Güven ve ürün sayfası trafiği",
          suggestedSlot: "Cuma · 21:00",
        },
      ],
      metaConfig: {
        instagramBusinessId: "",
        facebookPageId: "",
        publishMode: "ready_package",
        webhookUrl: "",
        connectionStatus: "not_configured",
        lastCheckedAt: "Henüz doğrulanmadı",
      },
    },
  ];

  const templates: Omit<BrandTemplate, "createdAt" | "updatedAt">[] = [
    {
      id: "tpl_vakit_reels_editorial",
      ownerId,
      projectId: p1Id,
      name: "Kurucu Günlüğü — 9:16 Reels Kapağı",
      format: "reels_cover",
      primaryColor: "#141413",
      surfaceColor: "#FAF9F7",
      textColor: "#FFFFFF",
      typographyStyle: "Bricolage Grotesque · Orta Ağırlık",
      logoPosition: "top-left",
      layoutStyle: "Alt-orta sade altyazı bandı, %70 saf fotoğraf alanı",
      naturalnessRules:
        "35mm doğal pencere ışığı, sıfır neon, sıfır 3D ikon, metin tek satır veya dengeli 2 satır.",
      approvalCount: 11,
    },
    {
      id: "tpl_vakit_carousel_notes",
      ownerId,
      projectId: p1Id,
      name: "Sade Not Kartı — Editoryal Karusel",
      format: "carousel_frame",
      primaryColor: "#2563EB",
      surfaceColor: "#FAF9F7",
      textColor: "#141413",
      typographyStyle: "Plus Jakarta Sans · İnce Ayırıcı Çizgili",
      logoPosition: "bottom-right",
      layoutStyle: "Geniş beyaz kenar boşluğu, tek odak görsel + 2 satır gözlem",
      naturalnessRules:
        "Kağıt defter hissi, sessiz tipografi, satış çağrısı yerine düşündürücü soru.",
      approvalCount: 8,
    },
    {
      id: "tpl_nora_tactile",
      ownerId,
      projectId: p2Id,
      name: "Traverten & Işık — Doğal Ürün Karesi",
      format: "editorial_post",
      primaryColor: "#8A6D4B",
      surfaceColor: "#F5F2EB",
      textColor: "#141413",
      typographyStyle: "Bricolage Grotesque · Zarif Geniş Aralık",
      logoPosition: "bottom-left",
      layoutStyle: "Üstte temiz fotoğraf, altta ince çizgili içerik notu",
      naturalnessRules:
        "Doğal güneş gölgesi, ham taş ve keten doku, yapay parlama kesinlikle yok.",
      approvalCount: 15,
    },
  ];

  const contents: Omit<ContentItem, "createdAt" | "updatedAt">[] = [
    {
      id: "cnt_vakit_reel_1",
      ownerId,
      projectId: p1Id,
      templateId: "tpl_vakit_reels_editorial",
      type: "reels",
      status: "pending_approval",
      title: "Toplantı Yorgunluğunu Bitiren 90 Dakika Kuralı",
      hook: "Takvimim her gün doluydu ama akşam tek bir kritik iş bile bitmiyordu.",
      hookType: "Zıt Gözlem / Hata İtirafı",
      caption:
        "Çok fazla proje yürütürken en büyük tuzak, her boşluğa küçük bir görev veya kısa bir toplantı sıkıştırmak.\n\nGeçen ay sabah 09:00–10:30 arasını Vakit'te tamamen kilitledim. İlk hafta tuhaf geldi ama ikinci haftadan itibaren en ağır ürün kararları öğleden önce bitti.\n\nSenin gün içinde en kolay bölünen saatin hangisi?",
      hashtags: [
        "#üretkenlik",
        "#girişimcilik",
        "#zamanplanlama",
        "#yazılımgirişimi",
        "#odaklanma",
        "#kurucurutini",
        "#sadeçalışma",
      ],
      scenes: [
        {
          id: "sc_1",
          sceneNumber: 1,
          durationSec: 4,
          shotType: "Yakın Plan · Doğal Pencere Işığı",
          visualDirection:
            "Sabah ışığı düşen ahşap masada laptop ekranında yoğun blokların tek tek temizlenmesi, kahve buharı.",
          onScreenText: "Takvimim doluydu, işim bitmiyordu.",
          voiceoverLine:
            "Takvimim her gün doluydu ama akşam masadan kalktığımda en önemli iş hala duruyordu.",
          pacingNote: "0–3 sn hızlı kesme, doğal nefes ritmi",
          imageUrl: "/images/reel_desk_morning.jpg",
        },
        {
          id: "sc_2",
          sceneNumber: 2,
          durationSec: 8,
          shotType: "Omuz Üstü · Gerçek Ekran Akışı",
          visualDirection:
            "Telefondan tek dokunuşla sabah 09:00–10:30 odak bloğu açılıyor, bildirimler sessize alınıyor.",
          onScreenText: "Çözüm: İlk 90 dakikayı kilitle.",
          voiceoverLine:
            "Sorun çalışma saatim değil, günün bölünmesiydi. İlk 90 dakikayı tek bir projeye kilitleyince her şey değişti.",
          pacingNote: "2.5 sn sabit kadraj, net okunabilirlik",
          imageUrl: "/images/reel_mobile_hand.jpg",
        },
        {
          id: "sc_3",
          sceneNumber: 3,
          durationSec: 7,
          shotType: "Üst Çekim · Sakin Kapanış",
          visualDirection:
            "Açık keten defter, kahve ve sakin bir masa görüntüsü; sade kapanış metni.",
          onScreenText: "Daha az araç. Daha net bir gün.",
          voiceoverLine:
            "Daha fazla liste yapmak yerine daha net bir sabah bloğu kurmayı dene. Bu gönderiyi yarın sabah için kaydet.",
          pacingNote: "Yumuşak kapanış ve kaydetme çağrısı",
          imageUrl: "/images/post_coffee_flatlay.jpg",
        },
      ],
      voiceName: "Kore",
      voiceStyle: "Sakin, samimi ve doğal konuşan kurucu sesi",
      voiceScript:
        "Takvimim her gün doluydu ama akşam masadan kalktığımda en önemli iş hala duruyordu. Sorun çalışma saatim değil, günün bölünmesiydi. İlk 90 dakikayı tek bir projeye kilitleyince her şey değişti. Daha fazla liste yapmak yerine daha net bir sabah bloğu kurmayı dene. Bu gönderiyi yarın sabah için kaydet.",
      coverImageUrl: "/images/reel_desk_morning.jpg",
      bestTimeSlot: "Salı · 19:30",
      scheduledAt: "",
      algorithmRationale:
        "Projenin en yüksek 3 sn tutma oranına (%74) sahip 'Hata İtirafı' kancası + 19 sn kısa süre + yüksek kaydetme tetikleyici kapanış seçildi.",
      feedbackNote: "",
    },
    {
      id: "cnt_vakit_post_2",
      ownerId,
      projectId: p1Id,
      templateId: "tpl_vakit_carousel_notes",
      type: "post",
      status: "approved",
      title: "Analog Defterden Dijital Akışa Sade Geçiş",
      hook: "Her şeyi tek uygulamaya sığdırmaya çalışırken neden tıkanıyoruz?",
      hookType: "Karşıt Fikir",
      caption:
        "Sabah 3 dakikalık kağıt notu zihni boşaltır; dijital takvim ise o notu günün gerçek saatlerine yerleştirir.\n\nVakit'i tasarlarken kağıdın o sakin hissini ekrana taşımaya çalıştık. Gösterişli paneller yok, sadece bugün bitmesi gereken 3 net blok.",
      hashtags: [
        "#minimalistçalışma",
        "#üründizaynı",
        "#haftalıkplan",
        "#saas",
        "#odak",
      ],
      scenes: [
        {
          id: "sc_p1",
          sceneNumber: 1,
          durationSec: 5,
          shotType: "Üst Çekim · Editoryal Masa",
          visualDirection:
            "Doğal sabah ışığında seramik kahve sürahisi ve açık keten defter.",
          onScreenText: "3 dakikalık sabah sadeleşmesi",
          voiceoverLine: "",
          pacingNote: "Tek kare editoryal gönderi",
          imageUrl: "/images/post_coffee_flatlay.jpg",
        },
      ],
      coverImageUrl: "/images/post_coffee_flatlay.jpg",
      bestTimeSlot: "Perşembe · 09:00",
      scheduledAt: "",
      algorithmRationale:
        "Sabah 09:00 kahve molasında kurucu kitlenin kaydetme oranı %4.6 üzerine çıkıyor.",
      feedbackNote: "Doğal ışık ve sade metin tam istediğim gibi.",
    },
    {
      id: "cnt_vakit_sched_3",
      ownerId,
      projectId: p1Id,
      templateId: "tpl_vakit_reels_editorial",
      type: "reels",
      status: "scheduled",
      title: "Telefondan 15 Saniyede Günlük Öncelik Sıralama",
      hook: "Güne 14 maddelik yapılacaklar listesiyle başlıyorsan en başta kaybediyorsun.",
      hookType: "Zıt Gözlem / Hata İtirafı",
      caption:
        "Uzun listeler ilerleme hissi verir ama odak bırakmaz. Güne sadece 3 ana blokla başlamak haftalık teslim hızını fark edilir biçimde artırıyor.",
      hashtags: ["#günlükplan", "#odakmodu", "#vakitapp", "#kurucu"],
      scenes: [
        {
          id: "sc_s1",
          sceneNumber: 1,
          durationSec: 5,
          shotType: "El Hizası · Kafe Gün Işığı",
          visualDirection: "Güneşli ahşap masada elde telefon, sade 3 görev bloğu.",
          onScreenText: "14 madde değil, 3 net blok.",
          voiceoverLine: "Güne on dört maddelik listeyle başlıyorsan, gün daha başlamadan yoruluyorsun.",
          pacingNote: "Hızlı açılış",
          imageUrl: "/images/reel_mobile_hand.jpg",
        },
      ],
      voiceName: "Kore",
      voiceStyle: "Samimi kurucu anlatımı",
      voiceScript:
        "Güne on dört maddelik listeyle başlıyorsan, gün daha başlamadan yoruluyorsun. Sadece üç net blok seç ve gerisini yarına bırak.",
      coverImageUrl: "/images/reel_mobile_hand.jpg",
      bestTimeSlot: "Perşembe · 19:30",
      scheduledAt: fmtDate(2, "19:30"),
      algorithmRationale: "Önceki kazanan formatla eşleşen kısa dikey kullanım demosu.",
      feedbackNote: "Onaylandı — mobil el kadrajı çok doğal.",
    },
    {
      id: "cnt_nora_reel_1",
      ownerId,
      projectId: p2Id,
      templateId: "tpl_nora_tactile",
      type: "reels",
      status: "pending_approval",
      title: "2 Damla Kuralı: Hassas Ciltlerde Az Çoktur",
      hook: "Cildin kızarıyorsa yeni bir ürün değil, daha az ürün gerekiyor olabilir.",
      hookType: "İçerik Gerçeği / Mit Kırma",
      caption:
        "Üst üste sürülen 6 aktif içerik cilt bariyerini sessizce yorar. Soğuk sıkım tek bir bitkisel serumu nemli cilde iki damla uygulamak akşam rutinini hem sadeleştirir hem dengeler.",
      hashtags: [
        "#doğalciltbakımı",
        "#minimalistbakım",
        "#temiziçerik",
        "#norabotanik",
        "#ciltbariyeri",
      ],
      scenes: [
        {
          id: "sc_n1",
          sceneNumber: 1,
          durationSec: 5,
          shotType: "Makro · Traverten Üstü Gün Işığı",
          visualDirection:
            "Kehribar cam damlalıklı şişe üzerinde sabah ışığı ve keten dokusu.",
          onScreenText: "Yeni bir ürün değil, daha az ürün.",
          voiceoverLine:
            "Cildin hassaslaşıyorsa sorun eksik ürün değil, üst üste binen fazla formül olabilir.",
          pacingNote: "Yumuşak ritim, ASMR hissi",
          imageUrl: "/images/reel_bottle_studio.jpg",
        },
        {
          id: "sc_n2",
          sceneNumber: 2,
          durationSec: 8,
          shotType: "Atölye Detay · Doğal Gölge",
          visualDirection:
            "Sakin atölye rafı, sade seramikler ve temiz içerik listesi vurgusu.",
          onScreenText: "Akşam rutini: Temizle · 2 damla · Dinlen",
          voiceoverLine:
            "Sadece iki damla soğuk sıkım botanik yağ, nemli ciltte bariyeri yormadan destekler.",
          pacingNote: "Sakin kapanış",
          imageUrl: "/images/post_studio_workspace.jpg",
        },
      ],
      voiceName: "Zephyr",
      voiceStyle: "Sakin, yumuşak ve güven veren editoryal ton",
      voiceScript:
        "Cildin hassaslaşıyorsa sorun eksik ürün değil, üst üste binen fazla formül olabilir. Sadece iki damla soğuk sıkım botanik yağ, nemli ciltte bariyeri yormadan destekler.",
      coverImageUrl: "/images/reel_bottle_studio.jpg",
      bestTimeSlot: "Çarşamba · 20:30",
      scheduledAt: "",
      algorithmRationale:
        "Mit kırma açılışı Nora Botanik hedef kitlesinde %68 takipçi dışı erişim getiriyor.",
      feedbackNote: "",
    },
  ];

  const logs: Omit<PerformanceLog, "createdAt">[] = [
    {
      id: "log_v1",
      ownerId,
      projectId: p1Id,
      contentTitle: "Toplantısız Çarşamba Deneyi (Reels)",
      format: "reels",
      hookType: "Zıt Gözlem / Hata İtirafı",
      publishedDate: "2026-11-04",
      publishedHour: "19:30",
      views: 42800,
      reach: 36400,
      nonFollowerReachPct: 72,
      hookRetention3sPct: 76,
      avgWatchSec: 19.4,
      likes: 2340,
      saves: 1480,
      shares: 610,
      comments: 94,
    },
    {
      id: "log_v2",
      ownerId,
      projectId: p1Id,
      contentTitle: "Sabah 09:00 Masa Kurulumu (Reels)",
      format: "reels",
      hookType: "Mikro Rutin Gösterimi",
      publishedDate: "2026-11-10",
      publishedHour: "09:00",
      views: 31200,
      reach: 26900,
      nonFollowerReachPct: 64,
      hookRetention3sPct: 69,
      avgWatchSec: 16.8,
      likes: 1820,
      saves: 1120,
      shares: 390,
      comments: 62,
    },
    {
      id: "log_v3",
      ownerId,
      projectId: p1Id,
      contentTitle: "5 Uygulama Yerine Tek Akış (Karusel)",
      format: "carousel",
      hookType: "Karşıt Fikir",
      publishedDate: "2026-11-16",
      publishedHour: "20:45",
      views: 18400,
      reach: 15900,
      nonFollowerReachPct: 51,
      hookRetention3sPct: 62,
      avgWatchSec: 14.2,
      likes: 1290,
      saves: 940,
      shares: 430,
      comments: 81,
    },
    {
      id: "log_v4",
      ownerId,
      projectId: p1Id,
      contentTitle: "Yeni Özellik Duyurusu (Standart Gönderi)",
      format: "post",
      hookType: "Ürün Tanıtımı",
      publishedDate: "2026-11-21",
      publishedHour: "14:00",
      views: 7600,
      reach: 6800,
      nonFollowerReachPct: 24,
      hookRetention3sPct: 44,
      avgWatchSec: 7.5,
      likes: 410,
      saves: 140,
      shares: 52,
      comments: 19,
    },
    {
      id: "log_v5",
      ownerId,
      projectId: p1Id,
      contentTitle: "Haftalık Zaman Kaçağı Hesabı (Reels)",
      format: "reels",
      hookType: "Zıt Gözlem / Hata İtirafı",
      publishedDate: "2026-11-26",
      publishedHour: "19:30",
      views: 54600,
      reach: 47200,
      nonFollowerReachPct: 78,
      hookRetention3sPct: 79,
      avgWatchSec: 21.6,
      likes: 3180,
      saves: 2150,
      shares: 880,
      comments: 126,
    },
    {
      id: "log_n1",
      ownerId,
      projectId: p2Id,
      contentTitle: "Bariyer Yoran 3 Alışkanlık (Reels)",
      format: "reels",
      hookType: "İçerik Gerçeği / Mit Kırma",
      publishedDate: "2026-11-12",
      publishedHour: "20:30",
      views: 38900,
      reach: 33100,
      nonFollowerReachPct: 69,
      hookRetention3sPct: 74,
      avgWatchSec: 17.9,
      likes: 2610,
      saves: 1790,
      shares: 540,
      comments: 112,
    },
    {
      id: "log_n2",
      ownerId,
      projectId: p2Id,
      contentTitle: "Atölyeden Şişeleme Günü (Reels)",
      format: "reels",
      hookType: "Üretim Arkası Şeffaflık",
      publishedDate: "2026-11-23",
      publishedHour: "21:15",
      views: 29400,
      reach: 24800,
      nonFollowerReachPct: 61,
      hookRetention3sPct: 70,
      avgWatchSec: 16.1,
      likes: 2140,
      saves: 980,
      shares: 320,
      comments: 78,
    },
  ];

  const competitors: Omit<CompetitorProfile, "createdAt" | "updatedAt">[] = [
    {
      id: "cmp_v1",
      ownerId,
      projectId: p1Id,
      handle: "@sunsama.hq",
      brandName: "Sunsama",
      positioning: "Sakin günlük planlama ve iş-yaşam dengesi odaklı üretkenlik yazılımı",
      postingFrequency: "Haftada 4 Reels · 2 Karusel",
      avgEngagementPct: 4.1,
      topHookPattern: "Kurucu bakış açısından samimi günlük çalışma ritüelleri",
      aiGapSummary:
        "Türkçe kurucu ekosistemine özgü çoklu proje dağınıklığı ve kısa seslendirmeli ekran demosu tarafında belirgin içerik boşluğu var.",
    },
    {
      id: "cmp_v2",
      ownerId,
      projectId: p1Id,
      handle: "@notionhq",
      brandName: "Notion",
      positioning: "Geniş şablon ekosistemi ve topluluk hikayeleri",
      postingFrequency: "Haftada 6 paylaşım",
      avgEngagementPct: 3.4,
      topHookPattern: "Hızlı şablon dönüşüm ekran kayıtları",
      aiGapSummary:
        "Karmaşık kurulumlardan yorulan kullanıcılar için 'sıfır kurulum, hemen odak' ekseninde zıt konumlanma yüksek etkileşim yaratabilir.",
    },
    {
      id: "cmp_n1",
      ownerId,
      projectId: p2Id,
      handle: "@aesopskincare",
      brandName: "Aesop",
      positioning: "Mimari mekan ve editoryal doku odaklı sakin kozmetik dili",
      postingFrequency: "Haftada 3 editoryal gönderi",
      avgEngagementPct: 3.8,
      topHookPattern: "Doku, mekan ve sessiz görsel hikaye anlatımı",
      aiGapSummary:
        "Doğrudan içerik şeffaflığı ve 20 sn eğitici Türkçe seslendirmeli Reels formatında çok daha yüksek organik keşif potansiyeli bulunuyor.",
    },
  ];

  return { projects, templates, contents, logs, competitors };
}
