"use client";

import React, { useEffect, useState } from "react";
import Image, { type StaticImageData } from "next/image";
import { motion, AnimatePresence } from "motion/react";
import {
  ArrowRight,
  Calendar,
  Check,
  ChevronLeft,
  ChevronRight,
  Film,
  Globe,
  Layers,
  Mic,
  Pause,
  Play,
  Radar,
  SlidersHorizontal,
  TrendingUp,
  Volume2,
} from "lucide-react";

import editorialDaylightGallery from "../src/assets/images/editorial_daylight_gallery_1796740397916.jpg";
import verticalReelsAtelier from "../src/assets/images/vertical_reels_atelier_1796740400678.jpg";
import verticalReelsBotanical from "../src/assets/images/vertical_reels_botanical_1796740399922.jpg";
import reelDeskMorning from "../public/images/reel_desk_morning.jpg";
import carouselLifestyleInterior from "../public/images/carousel_lifestyle_interior.jpg";
import workflowReelsDirecting from "../public/images/workflow_reels_directing.jpg";

interface AuthGateProps {
  onGoogleSignIn: (initialUrl?: string) => Promise<void>;
  onGuestPreview: (initialUrl?: string) => Promise<void>;
  loading: boolean;
  error: string | null;
}

type PipelineStageId = "dna" | "voice" | "reels" | "calendar";
type VoiceProfileId = "Kore" | "Zephyr" | "Puck";

interface SceneBeat {
  id: string;
  timeRange: string;
  label: string;
  shotType: string;
  onScreenText: string;
  voiceoverLine: string;
}

interface SimulatorBrandPreset {
  id: string;
  tabLabel: string;
  sectorLabel: string;
  brandName: string;
  handle: string;
  domain: string;
  sampleUrl: string;
  formatLabel: string;
  ratio: "9:16" | "4:5";
  duration: string;
  swatches: string[];
  toneOfVoice: string;
  audiencePainPoint: string;
  contentPillars: string[];
  artDirection: string;
  lightingRule: string;
  metricNote: string;
  scheduledSlot: string;
  approvalScore: string;
  image: StaticImageData;
  imageAlt: string;
  scenes: SceneBeat[];
  voicePreview: Record<
    VoiceProfileId,
    { cadence: string; pitchNote: string; excerpt: string; speechText: string }
  >;
  trendSignals: {
    audioTitle: string;
    bpmNote: string;
    hashtags: string[];
    visualAngle: string;
  };
  competitorBenchmark: {
    rivalName: string;
    studioPostsPerWeek: string;
    rivalPostsPerWeek: string;
    studioReelsShare: string;
    rivalReelsShare: string;
    studioRetention: string;
    rivalRetention: string;
    gapOpportunity: string;
  };
}

const SIMULATOR_PRESETS: SimulatorBrandPreset[] = [
  {
    id: "atelier-kora",
    tabLabel: "Atelier Kora",
    sectorLabel: "Moda & Tekstil",
    brandName: "Atelier Kora",
    handle: "@atelierkora",
    domain: "atelierkora.com",
    sampleUrl: "https://atelierkora.com",
    formatLabel: "Dikey Reels Kancası",
    ratio: "9:16",
    duration: "14 sn · 3 Sahne",
    swatches: ["#111318", "#D7CFC2", "#8C735B", "#F3F1EC"],
    toneOfVoice: "Sakin, kurucu anlatımlı, abartısız editoryal dil",
    audiencePainPoint: "Yapay stüdyo fotoğrafları nedeniyle kumaş dokusunu hissedememe",
    contentPillars: [
      "Kumaş dokusu yakın plan",
      "Atölye gün ışığı süreci",
      "Kapsül gardırop oranları",
    ],
    artDirection:
      "35mm ikindi pencere gölgeleri, kireçtaşı kaide ve ham keten dokusuyla yapay parlama olmadan dergi karesi.",
    lightingRule: "Kuzey pencere yan ışığı · Doğal gölge geçişi · Yapay neon yasak",
    metricNote: "%76 ilk 3 sn tutma · 4,8x kaydetme oranı",
    scheduledSlot: "Perşembe · 19:30",
    approvalScore: "94/100 Yayına Hazır",
    image: verticalReelsAtelier,
    imageAlt:
      "Gün ışığında kireçtaşı kaide üzerinde ham keten kumaş ve el yapımı seramik obje ile 9:16 moda Reels karesi",
    scenes: [
      {
        id: "ak-1",
        timeRange: "0–3 sn",
        label: "Açılış Kancası",
        shotType: "35mm Sabit Pencere Gölgesi",
        onScreenText: "Tek bir pencere ışığı ürün algısını nasıl değiştirir?",
        voiceoverLine:
          "Stüdyo spotları yerine yalnızca ikindi pencere ışığında ham ketenin gerçek dokusuna bakın.",
      },
      {
        id: "ak-2",
        timeRange: "3–9 sn",
        label: "Doku & Kanıt",
        shotType: "Makro El Hareketi · Yavaş Geçiş",
        onScreenText: "Filtresiz dikiş detayı ve doğal düşüş",
        voiceoverLine:
          "Her dikiş hattı ve doğal kırışıklık, alıcıya ekran arkasından bile güven verir.",
      },
      {
        id: "ak-3",
        timeRange: "9–14 sn",
        label: "Kaydetme Çağrısı",
        shotType: "Geniş Galeri Kadrajı",
        onScreenText: "Kapsül koleksiyon notlarını kaydet",
        voiceoverLine:
          "Yeni sezon keten oranlarını denemek için bu kareyi kaydedip profildeki rehbere göz atın.",
      },
    ],
    voicePreview: {
      Kore: {
        cadence: "112 kelime/dk · 14 sn senkron",
        pitchNote: "Sakin ve net kurucu anlatımı",
        excerpt:
          "“Stüdyo spotları yerine yalnızca ikindi pencere ışığında ham ketenin gerçek dokusuna bakın. Filtre yok, yalnızca malzemenin kendi sesi var.”",
        speechText:
          "Stüdyo spotları yerine yalnızca ikindi pencere ışığında ham ketenin gerçek dokusuna bakın. Filtre yok, yalnızca malzemenin kendi sesi var.",
      },
      Zephyr: {
        cadence: "104 kelime/dk · 15 sn senkron",
        pitchNote: "Yumuşak editoryal dergi dış sesi",
        excerpt:
          "“Gün ışığı kireçtaşı yüzeyde yumuşarken, zamansız bir parçanın ağırlığı ilk üç saniyede hissedilir.”",
        speechText:
          "Gün ışığı kireçtaşı yüzeyde yumuşarken, zamansız bir parçanın ağırlığı ilk üç saniyede hissedilir.",
      },
      Puck: {
        cadence: "128 kelime/dk · 12 sn senkron",
        pitchNote: "Akıcı keşfet ve kanca temposu",
        excerpt:
          "“Neden bazı moda hesapları anında güven verir? Sırrı pahalı efektlerde değil, doğal pencere gölgesinde.”",
        speechText:
          "Neden bazı moda hesapları anında güven verir? Sırrı pahalı efektlerde değil, doğal pencere gölgesinde.",
      },
    },
    trendSignals: {
      audioTitle: "Minimalist Akustik Piyano & Kumaş Fısıltısı",
      bpmNote: "88–96 BPM · Keskin kesmesiz akış",
      hashtags: [
        "#kapsülgardırop",
        "#doğalketen",
        "#türkmodatasarım",
        "#editoryalstil",
      ],
      visualAngle: "9:16 sabit kamera + doğal ışık hareketiyle 2,2 sn sahne geçişi",
    },
    competitorBenchmark: {
      rivalName: "Benzer Butik Moda Ortalaması",
      studioPostsPerWeek: "4,5 / hf",
      rivalPostsPerWeek: "2,8 / hf",
      studioReelsShare: "%72",
      rivalReelsShare: "%44",
      studioRetention: "%76",
      rivalRetention: "%51",
      gapOpportunity:
        "Rakipler katalog fotoğrafı paylaşırken ilk 3 sn kumaş kanıtı gösteren dikey Reels boşluğu yüksek.",
    },
  },
  {
    id: "nora-botanik",
    tabLabel: "Nora Botanik",
    sectorLabel: "Doğal Bakım & Kozmetik",
    brandName: "Nora Botanik",
    handle: "@norabotanik",
    domain: "norabotanik.com",
    sampleUrl: "https://norabotanik.com",
    formatLabel: "Doğal Ürün Vitrini",
    ratio: "9:16",
    duration: "11 sn · 3 Sahne",
    swatches: ["#18181B", "#9A5B25", "#D6CFC4", "#F7F5F0"],
    toneOfVoice: "Şeffaf içerik odaklı, sade ve bilimsel dinginlik",
    audiencePainPoint: "Aşırı filtreli kozmetik reklamlarına karşı güven kaybı",
    contentPillars: [
      "İçerik şeffaflığı",
      "Sabah rutini 15 sn",
      "Amber cam koruma hikayesi",
    ],
    artDirection:
      "Açık traverten blok üzerinde buzlu amber cam kırılımı ve sabah ışığı yansımasıyla temiz bakım anlatımı.",
    lightingRule:
      "Sabah doğrudan cam kırılımı · Temiz traverten yüzey · Aşırı doygunluk yok",
    metricNote: "%68 takipçi dışı keşfet · 2,9x profil ziyareti",
    scheduledSlot: "Salı · 12:30",
    approvalScore: "92/100 Yayına Hazır",
    image: verticalReelsBotanical,
    imageAlt:
      "Sabah güneşinde traverten taş üzerinde cam kırılım gölgeli amber botanik serum şişesi 9:16 Reels karesi",
    scenes: [
      {
        id: "nb-1",
        timeRange: "0–3 sn",
        label: "Açılış Kancası",
        shotType: "Amber Cam Işık Kırılımı",
        onScreenText: "Üç kat filtre değil, yalnızca 5 temiz içerik.",
        voiceoverLine:
          "Cilt bakımında karmaşık vaatler yerine şişenin içindeki beş saf bileşene yakından bakalım.",
      },
      {
        id: "nb-2",
        timeRange: "3–8 sn",
        label: "Formül Kanıtı",
        shotType: "Damlalık Yakın Plan · Gün Işığı",
        onScreenText: "Soğuk sıkım botanik yağ + amber cam koruma",
        voiceoverLine:
          "Amber cam formülü güneş ışığından korur, sabah rutininiz 20 saniyede tamamlanır.",
      },
      {
        id: "nb-3",
        timeRange: "8–11 sn",
        label: "Rutin Önerisi",
        shotType: "Minimalist Masaüstü Kapanış",
        onScreenText: "Sabah bakım sırasını kaydet",
        voiceoverLine:
          "Hangi serumun hangi sırayla uygulanacağını unutmamak için gönderiyi kaydedin.",
      },
    ],
    voicePreview: {
      Kore: {
        cadence: "108 kelime/dk · 11 sn senkron",
        pitchNote: "Güven veren uzman anlatımı",
        excerpt:
          "“Cilt bakımında karmaşık vaatler yerine şişenin içindeki beş saf bileşene sabah ışığında yakından bakalım.”",
        speechText:
          "Cilt bakımında karmaşık vaatler yerine şişenin içindeki beş saf bileşene sabah ışığında yakından bakalım.",
      },
      Zephyr: {
        cadence: "100 kelime/dk · 12 sn senkron",
        pitchNote: "Dingin sabah rutini ritmi",
        excerpt:
          "“İki damla soğuk sıkım botanik serum, gün boyu nefes alan sade bir sabah rutini.”",
        speechText:
          "İki damla soğuk sıkım botanik serum, gün boyu nefes alan sade bir sabah rutini.",
      },
      Puck: {
        cadence: "124 kelime/dk · 10 sn senkron",
        pitchNote: "Hızlı bilgi ve merak kancası",
        excerpt:
          "“Serum şişelerinin neden koyu amber cam olduğunu biliyor musun? Işık kırılımı etken maddeyi korur.”",
        speechText:
          "Serum şişelerinin neden koyu amber cam olduğunu biliyor musun? Işık kırılımı etken maddeyi korur.",
      },
    },
    trendSignals: {
      audioTitle: "Temiz Ortam Sesi (Cam Damlalık + Yumuşak Ambient)",
      bpmNote: "Doğal ASMR doku + 100 BPM alt ritim",
      hashtags: [
        "#temizkozmetik",
        "#ciltbakımrutini",
        "#botanikserum",
        "#doğaliçerik",
      ],
      visualAngle: "9:16 gün ışığı gölge kırılımı + sade alt yazı satırı",
    },
    competitorBenchmark: {
      rivalName: "Doğal Kozmetik Rakip Ortalaması",
      studioPostsPerWeek: "5,0 / hf",
      rivalPostsPerWeek: "3,2 / hf",
      studioReelsShare: "%68",
      rivalReelsShare: "%49",
      studioRetention: "%71",
      rivalRetention: "%47",
      gapOpportunity:
        "Rakipler uzun ürün açıklaması yazarken 11 saniyelik görsel kanıtlı içerik şeffaflığı Reels'leri öne çıkıyor.",
    },
  },
  {
    id: "vakit-app",
    tabLabel: "Vakit App",
    sectorLabel: "Üretkenlik & SaaS",
    brandName: "Vakit App",
    handle: "@vakit.app",
    domain: "vakit.app",
    sampleUrl: "https://vakit.app",
    formatLabel: "Problem–Çözüm Reels",
    ratio: "9:16",
    duration: "16 sn · 3 Sahne",
    swatches: ["#0F1115", "#1D4ED8", "#64748B", "#F8FAFC"],
    toneOfVoice: "Doğrudan, gerçek çalışma hayatından, abartısız netlik",
    audiencePainPoint: "Takvim doluluğuna rağmen gün sonunda odaklanamama",
    contentPillars: [
      "Gerçek masaüstü iş akışı",
      "Odak bloğu kurulumu",
      "Haftalık zaman analizi",
    ],
    artDirection:
      "Gerçek sabah çalışma masası ortamı, sade ekran vurgusu ve doğal Türkçe seslendirme senkronu.",
    lightingRule: "Doğal masaüstü sabah ışığı · Ekran parlamasız net kadraj",
    metricNote: "%72 tamamlanma · Doğrudan demo trafiği",
    scheduledSlot: "Pazar · 20:30",
    approvalScore: "91/100 Yayına Hazır",
    image: reelDeskMorning,
    imageAlt:
      "Sabah ışığında minimalist çalışma masası ve üretkenlik uygulaması 9:16 Reels sahnesi",
    scenes: [
      {
        id: "va-1",
        timeRange: "0–3 sn",
        label: "Problem Kancası",
        shotType: "Üst Açı Masaüstü · Sabah Işığı",
        onScreenText: "Takvimim doluydu ama akşam tek iş bitmiyordu.",
        voiceoverLine:
          "Gün boyu toplantıdan toplantıya koşup akşam hiçbir kritik işin bitmediğini fark ettiniz mi?",
      },
      {
        id: "va-2",
        timeRange: "3–11 sn",
        label: "Çözüm Akışı",
        shotType: "Doğal Ekran Odak Geçişi",
        onScreenText: "Günde yalnızca 2 adet 90 dakikalık blok",
        voiceoverLine:
          "Vakit, dağınık görevleri sabah enerjinize göre iki net odak bloğuna otomatik yerleştirir.",
      },
      {
        id: "va-3",
        timeRange: "11–16 sn",
        label: "Sonuç & Çağrı",
        shotType: "Temiz Kapanış Kadrajı",
        onScreenText: "Haftalık odak şablonunu dene",
        voiceoverLine:
          "Kendi haftalık odak planınızı iki dakikada görmek için bağlantıyı kaydedin.",
      },
    ],
    voicePreview: {
      Kore: {
        cadence: "118 kelime/dk · 16 sn senkron",
        pitchNote: "Net kurucu deneyimi",
        excerpt:
          "“Gün boyu takvim doluyken akşam hiçbir kritik işin bitmediğini fark ettiğimizde 90 dakikalık blok kuralına geçtik.”",
        speechText:
          "Gün boyu takvim doluyken akşam hiçbir kritik işin bitmediğini fark ettiğimizde 90 dakikalık blok kuralına geçtik.",
      },
      Zephyr: {
        cadence: "106 kelime/dk · 16 sn senkron",
        pitchNote: "Sakin odak anlatımı",
        excerpt:
          "“Daha çok görev eklemek değil, yalnızca doğru iki saati korumak haftanızı değiştirir.”",
        speechText:
          "Daha çok görev eklemek değil, yalnızca doğru iki saati korumak haftanızı değiştirir.",
      },
      Puck: {
        cadence: "132 kelime/dk · 14 sn senkron",
        pitchNote: "Dinamik SaaS kanca temposu",
        excerpt:
          "“Takviminde boş yer yok ama işler bitmiyor mu? İşte 16 saniyede kurulan 2 bloklu çözüm.”",
        speechText:
          "Takviminde boş yer yok ama işler bitmiyor mu? İşte 16 saniyede kurulan 2 bloklu çözüm.",
      },
    },
    trendSignals: {
      audioTitle: "Sade Lo-Fi Ritim + Klavye & Kahve Atmosferi",
      bpmNote: "96–104 BPM · Anlatımı bastırmayan alt katman",
      hashtags: [
        "#odaklanma",
        "#zamanplanlama",
        "#dijitalürün",
        "#çalışmarutini",
      ],
      visualAngle: "9:16 gerçek çalışma masası + 4 kelimelik temiz üst başlık",
    },
    competitorBenchmark: {
      rivalName: "SaaS & Uygulama Rakip Ortalaması",
      studioPostsPerWeek: "4,0 / hf",
      rivalPostsPerWeek: "2,1 / hf",
      studioReelsShare: "%75",
      rivalReelsShare: "%38",
      studioRetention: "%72",
      rivalRetention: "%44",
      gapOpportunity:
        "Rakipler soğuk ekran kaydı yayınlarken gerçek kurucu masası ve problem kancalı Türkçe seslendirme 2x yüksek tutma alıyor.",
    },
  },
];

const PIPELINE_STAGES: Array<{ id: PipelineStageId; index: string; label: string }> = [
  { id: "dna", index: "01", label: "Marka DNA" },
  { id: "voice", index: "02", label: "AI Seslendirme" },
  { id: "reels", index: "03", label: "9:16 Senaryo" },
  { id: "calendar", index: "04", label: "Takvim" },
];

const VOICE_OPTIONS: Array<{
  id: VoiceProfileId;
  label: string;
  role: string;
  rate: number;
  pitch: number;
}> = [
  { id: "Kore", label: "Kore", role: "Kurucu Anlatımı · Dengeli", rate: 0.98, pitch: 1.0 },
  { id: "Zephyr", label: "Zephyr", role: "Editoryal Dergi · Yumuşak", rate: 0.92, pitch: 1.04 },
  { id: "Puck", label: "Puck", role: "Keşfet Kancası · Dinamik", rate: 1.06, pitch: 1.02 },
];

const SHOWCASE_CAROUSEL_EXTRA = {
  brandName: "Sade Mekan",
  handle: "@sademekan",
  formatLabel: "4:5 Editoryal Karusel",
  image: carouselLifestyleInterior,
  imageAlt:
    "Sabah güneşinde minimalist seramik espresso fincanı ve dergi düzeninde çalışma masası karusel fotoğrafı",
};

const AUTO_SCENE_MS = 4800;

export default function AuthGate({
  onGoogleSignIn,
  onGuestPreview,
  loading,
  error,
}: AuthGateProps) {
  const [brandIndex, setBrandIndex] = useState<number>(0);
  const [activeStage, setActiveStage] = useState<PipelineStageId>("dna");
  const [sceneIndex, setSceneIndex] = useState<number>(0);
  const [simPaused, setSimPaused] = useState<boolean>(false);
  const [selectedVoice, setSelectedVoice] = useState<VoiceProfileId>("Kore");
  const [voicePlaying, setVoicePlaying] = useState<boolean>(false);
  const [previewUrl, setPreviewUrl] = useState<string>("");

  const activeBrand = SIMULATOR_PRESETS[brandIndex] || SIMULATOR_PRESETS[0];
  const activeScene =
    activeBrand.scenes[sceneIndex % activeBrand.scenes.length] ||
    activeBrand.scenes[0];
  const activeVoiceInfo = activeBrand.voicePreview[selectedVoice];

  useEffect(() => {
    if (simPaused) return;
    const timer = window.setInterval(() => {
      setSceneIndex((prev) => (prev + 1) % 3);
    }, AUTO_SCENE_MS);
    return () => window.clearInterval(timer);
  }, [simPaused, brandIndex]);

  useEffect(() => {
    return () => {
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  const stopVoiceSample = () => {
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    setVoicePlaying(false);
  };

  const playVoiceSample = (
    voiceId: VoiceProfileId,
    brand: SimulatorBrandPreset
  ) => {
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
      try {
        const meta = VOICE_OPTIONS.find((v) => v.id === voiceId) || VOICE_OPTIONS[0];
        const utter = new SpeechSynthesisUtterance(
          brand.voicePreview[voiceId].speechText
        );
        utter.lang = "tr-TR";
        utter.rate = meta.rate;
        utter.pitch = meta.pitch;
        utter.onend = () => setVoicePlaying(false);
        utter.onerror = () => setVoicePlaying(false);
        window.speechSynthesis.speak(utter);
      } catch {
        // Visual waveform preview remains active if speechSynthesis is restricted
      }
    }
    setVoicePlaying(true);
  };

  const handleToggleVoicePreview = () => {
    if (voicePlaying) {
      stopVoiceSample();
    } else {
      playVoiceSample(selectedVoice, activeBrand);
    }
  };

  const handleSelectBrand = (idx: number) => {
    stopVoiceSample();
    setBrandIndex(idx);
    setSceneIndex(0);
  };

  const handleHeroSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void onGoogleSignIn(previewUrl.trim() || undefined);
  };

  return (
    <div className="min-h-screen studio-canvas text-[#0F1115] flex flex-col">
      {/* Strict 3-Zone Editorial Top Bar: Single Wordmark — 4 Single-Line Links — 1 Primary Action */}
      <header className="w-full border-b border-slate-900/[0.08] bg-[#F6F7FA]/82 backdrop-blur-xl sticky top-0 z-30">
        <div className="max-w-[1380px] mx-auto px-5 sm:px-8 lg:px-12 h-[64px] lg:h-[72px] flex items-center justify-between gap-8">
          <a
            href="#top"
            className="font-display text-[22px] font-medium tracking-[-0.025em] text-[#0F1115] whitespace-nowrap shrink-0"
          >
            Kare Stüdyo
          </a>

          <nav
            aria-label="Ana gezinme"
            className="hidden md:flex items-center gap-8 text-[13px] font-medium text-[#525B6B]"
          >
            <a
              href="#marka-dna"
              className="hover:text-[#0F1115] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Linkten Marka DNA
            </a>
            <a
              href="#ai-seslendirme"
              className="hover:text-[#0F1115] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              AI Seslendirme
            </a>
            <a
              href="#vitrin"
              className="hover:text-[#0F1115] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Reels Vitrini
            </a>
            <a
              href="#akis"
              className="hover:text-[#0F1115] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Stüdyo Akışı
            </a>
          </nav>

          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={() => void onGoogleSignIn(previewUrl.trim() || undefined)}
              disabled={loading}
              className="px-4 sm:px-5 py-2.5 text-xs sm:text-[13px] font-medium bg-[#0F1115] text-white rounded-xl hover:bg-[#1D4ED8] disabled:opacity-60 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D4ED8]"
            >
              {loading ? "Bağlanıyor..." : "Google ile Başla"}
            </button>
          </div>
        </div>
      </header>

      <main id="top" className="flex-1">
        {/* SECTION 1: Editorial Magazine Cover Hero + Studio-Glass Live Simulator */}
        <section className="relative">
          <div className="max-w-[1380px] mx-auto px-5 sm:px-8 lg:px-12 pt-10 pb-14 lg:pt-14 lg:pb-20 space-y-12">
            {/* Editorial Magazine Folio Strip */}
            <div className="pb-4 border-b border-slate-900/[0.08] flex flex-wrap items-center justify-between gap-3 text-xs font-mono text-[#525B6B]">
              <span>Kare Stüdyo · Çok Projeli Instagram Reels &amp; Görsel Reklam Dergisi</span>
              <span className="tabular-nums">
                Linkten Marka DNA · Türkçe AI Seslendirme · 9:16 Gün Işığı 35mm
              </span>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
              {/* Left 6 Cols: Editorial Lead Headline + URL Launcher */}
              <motion.div
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
                className="lg:col-span-6 flex flex-col justify-center space-y-7"
              >
                <div className="space-y-5">
                  <h1 className="font-display text-[clamp(2.45rem,4.3vw,4.15rem)] font-normal tracking-[-0.032em] leading-[1.04] text-[#0F1115] max-w-xl">
                    Tek web linkinden{" "}
                    <span className="italic font-normal text-[#1D4ED8]">
                      Marka DNA&apos;sı
                    </span>{" "}
                    ve Türkçe sesli 9:16 Reels.
                  </h1>

                  <p className="text-[15px] sm:text-base text-[#525B6B] leading-[1.72] max-w-[540px]">
                    Projenizin web adresini bırakın; Kare Stüdyo renk kartelanızı, dil tonunuzu
                    ve hedef kitle içgörünüzü okuyup gün ışığı estetiğinde 9:16 Reels sahneleri
                    ile doğal Türkçe AI seslendirmeler üretsin.
                  </p>
                </div>

                {/* Studio-Glass URL-to-Brand DNA Command Bar */}
                <div className="max-w-[560px] space-y-3.5">
                  <form
                    onSubmit={handleHeroSubmit}
                    className="studio-glass-strong rounded-2xl p-2 flex flex-col sm:flex-row sm:items-center gap-2 focus-within:border-[#1D4ED8] transition-colors"
                  >
                    <div className="flex items-center gap-2.5 flex-1 px-3 py-2.5 min-w-0">
                      <Globe className="w-4 h-4 text-[#64748B] shrink-0" />
                      <input
                        type="text"
                        value={previewUrl}
                        onChange={(e) => setPreviewUrl(e.target.value)}
                        placeholder="https://markaniz.com — Marka DNA ve ses akışını başlatın"
                        aria-label="Proje web sitesi bağlantısı"
                        className="w-full bg-transparent text-xs sm:text-[13px] font-mono text-[#0F1115] placeholder:text-[#64748B] focus:outline-none truncate"
                      />
                    </div>
                    <button
                      type="submit"
                      disabled={loading}
                      className="inline-flex items-center justify-center gap-2 px-5 py-3 text-[13px] font-medium bg-[#0F1115] text-white rounded-xl hover:bg-[#1D4ED8] disabled:opacity-60 transition-colors whitespace-nowrap shrink-0"
                    >
                      <span>
                        {loading
                          ? "Bağlanıyor..."
                          : previewUrl.trim()
                            ? "DNA & Reels Başlat"
                            : "Stüdyoyu Aç"}
                      </span>
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  </form>

                  {error && (
                    <p
                      role="alert"
                      className="text-xs text-[#B91C1C] bg-[#FEF2F2] border border-[#FECACA] rounded-xl px-4 py-3"
                    >
                      {error}
                    </p>
                  )}

                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs text-[#525B6B]">
                    <span>Google bulut kaydı ile proje bazlı izole hafıza</span>
                    <span aria-hidden="true" className="text-slate-300">·</span>
                    <button
                      type="button"
                      disabled={loading}
                      onClick={() => void onGuestPreview(previewUrl.trim() || undefined)}
                      className="font-medium text-[#0F1115] underline underline-offset-4 decoration-slate-900/25 hover:decoration-[#1D4ED8] hover:text-[#1D4ED8] transition-colors whitespace-nowrap"
                    >
                      Hesap açmadan misafir önizleme ile dene
                    </button>
                  </div>
                </div>

                {/* Quick Example Domain Triggers */}
                <div className="pt-3 border-t border-slate-900/[0.08] max-w-[560px] flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-[#64748B]">
                  <span className="font-mono text-[11px]">Örnek akışı incele:</span>
                  {SIMULATOR_PRESETS.map((preset, idx) => (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => {
                        handleSelectBrand(idx);
                        setPreviewUrl(preset.sampleUrl);
                      }}
                      className={`font-mono text-[11px] transition-colors whitespace-nowrap ${
                        idx === brandIndex
                          ? "text-[#1D4ED8] font-medium underline underline-offset-4"
                          : "text-[#525B6B] hover:text-[#0F1115]"
                      }`}
                    >
                      {preset.domain}
                    </button>
                  ))}
                </div>
              </motion.div>

              {/* Right 6 Cols: Studio-Glass Interactive Live 9:16 Reels, DNA & Voiceover Card */}
              <motion.div
                initial={{ opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.36, delay: 0.05, ease: [0.16, 1, 0.3, 1] }}
                onMouseEnter={() => setSimPaused(true)}
                onMouseLeave={() => setSimPaused(false)}
                className="lg:col-span-6 studio-glass-strong rounded-[26px] p-5 sm:p-6 flex flex-col justify-between gap-5"
              >
                {/* Simulator Header: Brand Segmented Selector + Pause Control */}
                <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-900/[0.08]">
                  <div
                    role="tablist"
                    aria-label="Simülatör örnek markaları"
                    className="flex items-center gap-1 p-1 bg-slate-900/[0.04] rounded-xl overflow-x-auto max-w-full"
                  >
                    {SIMULATOR_PRESETS.map((preset, idx) => {
                      const active = idx === brandIndex;
                      return (
                        <button
                          key={preset.id}
                          type="button"
                          role="tab"
                          aria-selected={active}
                          onClick={() => handleSelectBrand(idx)}
                          className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                            active
                              ? "bg-white text-[#0F1115] shadow-[0_1px_3px_rgba(15,23,42,0.08)]"
                              : "text-[#525B6B] hover:text-[#0F1115]"
                          }`}
                        >
                          {preset.tabLabel}
                        </button>
                      );
                    })}
                  </div>

                  <div className="flex items-center gap-2 text-[11px] font-mono text-[#64748B] shrink-0">
                    <span className="tabular-nums">
                      {activeBrand.ratio} · {activeBrand.duration}
                    </span>
                    <button
                      type="button"
                      onClick={() => setSimPaused((p) => !p)}
                      aria-label={
                        simPaused ? "Sahne akışını devam ettir" : "Sahne akışını duraklat"
                      }
                      className="w-7 h-7 rounded-lg border border-slate-900/[0.09] bg-white/80 text-[#0F1115] hover:bg-white inline-flex items-center justify-center transition-colors"
                    >
                      {simPaused ? (
                        <Play className="w-3.5 h-3.5" />
                      ) : (
                        <Pause className="w-3.5 h-3.5" />
                      )}
                    </button>
                  </div>
                </div>

                {/* Simulator Body: Vertical 9:16 Viewport + 4-Stage DNA/Voice Inspector */}
                <div className="grid grid-cols-1 sm:grid-cols-12 gap-5 items-stretch flex-1">
                  {/* Vertical 9:16 Daylight Reels Viewport */}
                  <div className="sm:col-span-5 flex flex-col">
                    <div className="relative aspect-[9/16] w-full max-w-[260px] mx-auto sm:max-w-none rounded-2xl overflow-hidden bg-[#ECEEF2] flex-1">
                      <AnimatePresence mode="wait">
                        <motion.div
                          key={activeBrand.id}
                          initial={{ opacity: 0, scale: 1.02 }}
                          animate={{ opacity: 1, scale: 1 }}
                          exit={{ opacity: 0 }}
                          transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
                          className="absolute inset-0"
                        >
                          <Image
                            src={activeBrand.image}
                            alt={activeBrand.imageAlt}
                            fill
                            priority
                            sizes="(max-width: 640px) 260px, 240px"
                            referrerPolicy="no-referrer"
                            className="object-cover"
                          />
                        </motion.div>
                      </AnimatePresence>

                      {/* Top Scrim: Scene Progress Bars + Handle */}
                      <div className="absolute inset-x-0 top-0 p-3.5 bg-gradient-to-b from-black/55 to-transparent space-y-2.5 z-10">
                        <div className="grid grid-cols-3 gap-1.5">
                          {activeBrand.scenes.map((sc, idx) => {
                            const isCurrent = idx === sceneIndex;
                            return (
                              <button
                                key={sc.id}
                                type="button"
                                aria-label={`${sc.label} sahnesini göster`}
                                onClick={() => setSceneIndex(idx)}
                                className="h-1 rounded-full bg-white/30 overflow-hidden text-left"
                              >
                                <span
                                  className={`block h-full rounded-full transition-all duration-300 ${
                                    isCurrent
                                      ? "w-full bg-white"
                                      : idx < sceneIndex
                                        ? "w-full bg-white/75"
                                        : "w-0 bg-white"
                                  }`}
                                />
                              </button>
                            );
                          })}
                        </div>
                        <div className="flex items-center justify-between text-[10px] font-mono text-white/95">
                          <span className="truncate">{activeBrand.handle}</span>
                          <span className="tabular-nums">{activeScene.timeRange}</span>
                        </div>
                      </div>

                      {/* Measured Bottom Scrim: Live On-Screen Reels Hook */}
                      <div className="absolute inset-x-0 bottom-0 p-4 pt-12 bg-gradient-to-t from-black/85 via-black/45 to-transparent text-white z-10">
                        <AnimatePresence mode="wait">
                          <motion.div
                            key={`${activeBrand.id}-${activeScene.id}`}
                            initial={{ opacity: 0, y: 6 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={{ opacity: 0, y: -4 }}
                            transition={{ duration: 0.2 }}
                            className="space-y-1"
                          >
                            <p className="text-[10px] font-mono text-white/75">
                              Sahne 0{sceneIndex + 1} · {activeScene.label}
                            </p>
                            <p className="font-display text-[17px] leading-snug text-white">
                              “{activeScene.onScreenText}”
                            </p>
                          </motion.div>
                        </AnimatePresence>
                      </div>
                    </div>
                  </div>

                  {/* Interactive 4-Step Pipeline Inspector */}
                  <div className="sm:col-span-7 flex flex-col justify-between gap-4">
                    <div className="space-y-4">
                      <div
                        role="tablist"
                        aria-label="Stüdyo üretim akışı aşamaları"
                        className="grid grid-cols-2 gap-1.5"
                      >
                        {PIPELINE_STAGES.map((stage) => {
                          const selected = activeStage === stage.id;
                          return (
                            <button
                              key={stage.id}
                              type="button"
                              role="tab"
                              aria-selected={selected}
                              onClick={() => setActiveStage(stage.id)}
                              className={`px-3 py-2 text-left text-xs font-medium rounded-xl border transition-colors whitespace-nowrap truncate ${
                                selected
                                  ? "border-[#1D4ED8] bg-[#EFF6FF]/90 text-[#1D4ED8]"
                                  : "border-slate-900/[0.08] bg-white/60 text-[#525B6B] hover:text-[#0F1115] hover:bg-white"
                              }`}
                            >
                              <span className="font-mono text-[10px] mr-1.5 opacity-75 tabular-nums">
                                {stage.index}
                              </span>
                              {stage.label}
                            </button>
                          );
                        })}
                      </div>

                      <div className="pt-2 border-t border-slate-900/[0.08] min-h-[214px]">
                        <AnimatePresence mode="wait">
                          {activeStage === "dna" && (
                            <motion.div
                              key={`stage-dna-${activeBrand.id}`}
                              initial={{ opacity: 0, y: 4 }}
                              animate={{ opacity: 1, y: 0 }}
                              exit={{ opacity: 0 }}
                              transition={{ duration: 0.16 }}
                              className="space-y-3.5"
                            >
                              <div className="flex items-center justify-between text-[11px] font-mono text-[#64748B]">
                                <span>{activeBrand.domain}</span>
                                <span>{activeBrand.sectorLabel}</span>
                              </div>
                              <div className="space-y-1.5">
                                <p className="text-xs font-medium text-[#0F1115]">
                                  URL&apos;den Çıkarılan Renk Kartelası
                                </p>
                                <div className="grid grid-cols-4 gap-2 pt-0.5">
                                  {activeBrand.swatches.map((hex) => (
                                    <div key={hex} className="space-y-1">
                                      <div
                                        className="h-7 rounded-lg border border-black/10"
                                        style={{ backgroundColor: hex }}
                                      />
                                      <p className="text-[10px] font-mono text-[#64748B] tabular-nums">
                                        {hex}
                                      </p>
                                    </div>
                                  ))}
                                </div>
                              </div>
                              <div className="space-y-1">
                                <p className="text-xs font-medium text-[#0F1115]">
                                  Marka Dili &amp; Işık Kuralı
                                </p>
                                <p className="text-xs text-[#525B6B] leading-relaxed">
                                  {activeBrand.toneOfVoice} · {activeBrand.lightingRule}
                                </p>
                              </div>
                            </motion.div>
                          )}

                          {activeStage === "voice" && (
                            <motion.div
                              key={`stage-voice-${activeBrand.id}`}
                              initial={{ opacity: 0, y: 4 }}
                              animate={{ opacity: 1, y: 0 }}
                              exit={{ opacity: 0 }}
                              transition={{ duration: 0.16 }}
                              className="space-y-3.5"
                            >
                              <div className="flex items-center justify-between text-[11px] font-mono text-[#64748B]">
                                <span>Türkçe AI Seslendirme</span>
                                <span>{selectedVoice} Profili</span>
                              </div>
                              <div className="flex items-center justify-between gap-2">
                                <div className="flex items-center gap-1.5">
                                  {VOICE_OPTIONS.map((v) => (
                                    <button
                                      key={v.id}
                                      type="button"
                                      onClick={() => {
                                        setSelectedVoice(v.id);
                                        playVoiceSample(v.id, activeBrand);
                                      }}
                                      className={`px-2.5 py-1 text-xs rounded-lg border transition-colors whitespace-nowrap ${
                                        selectedVoice === v.id
                                          ? "border-[#0F1115] bg-[#0F1115] text-white"
                                          : "border-slate-900/[0.08] bg-white/70 text-[#525B6B] hover:text-[#0F1115]"
                                      }`}
                                    >
                                      {v.label}
                                    </button>
                                  ))}
                                </div>
                                <button
                                  type="button"
                                  onClick={handleToggleVoicePreview}
                                  className="inline-flex items-center gap-1.5 text-xs font-medium text-[#1D4ED8] hover:underline whitespace-nowrap"
                                >
                                  {voicePlaying ? (
                                    <Pause className="w-3.5 h-3.5" />
                                  ) : (
                                    <Volume2 className="w-3.5 h-3.5" />
                                  )}
                                  <span>{voicePlaying ? "Durdur" : "Dinle"}</span>
                                </button>
                              </div>
                              <p className="font-display text-[15px] text-[#0F1115] leading-relaxed italic">
                                {activeVoiceInfo.excerpt}
                              </p>
                              <p className="text-[11px] font-mono text-[#64748B] tabular-nums">
                                {activeVoiceInfo.cadence} · {activeVoiceInfo.pitchNote}
                              </p>
                            </motion.div>
                          )}

                          {activeStage === "reels" && (
                            <motion.div
                              key={`stage-reels-${activeBrand.id}`}
                              initial={{ opacity: 0, y: 4 }}
                              animate={{ opacity: 1, y: 0 }}
                              exit={{ opacity: 0 }}
                              transition={{ duration: 0.16 }}
                              className="space-y-2.5"
                            >
                              <div className="flex items-center justify-between text-[11px] font-mono text-[#64748B]">
                                <span>Sahne Akışı (Tıklayıp Önizleyin)</span>
                                <span className="tabular-nums">
                                  {activeBrand.scenes.length} sahne
                                </span>
                              </div>
                              <div className="divide-y divide-slate-900/[0.06]">
                                {activeBrand.scenes.map((sc, idx) => {
                                  const active = idx === sceneIndex;
                                  return (
                                    <button
                                      key={sc.id}
                                      type="button"
                                      onClick={() => setSceneIndex(idx)}
                                      className={`w-full text-left py-2.5 px-2.5 rounded-lg transition-colors ${
                                        active ? "bg-[#EFF6FF]/90" : "hover:bg-slate-900/[0.03]"
                                      }`}
                                    >
                                      <div className="flex items-center justify-between text-[11px] font-mono tabular-nums">
                                        <span
                                          className={
                                            active
                                              ? "text-[#1D4ED8] font-medium"
                                              : "text-[#0F1115]"
                                          }
                                        >
                                          {sc.timeRange} · {sc.label}
                                        </span>
                                        <span className="text-[#64748B] truncate max-w-[125px]">
                                          {sc.shotType}
                                        </span>
                                      </div>
                                      <p className="text-xs text-[#525B6B] line-clamp-1 mt-0.5">
                                        {sc.onScreenText}
                                      </p>
                                    </button>
                                  );
                                })}
                              </div>
                            </motion.div>
                          )}

                          {activeStage === "calendar" && (
                            <motion.div
                              key={`stage-calendar-${activeBrand.id}`}
                              initial={{ opacity: 0, y: 4 }}
                              animate={{ opacity: 1, y: 0 }}
                              exit={{ opacity: 0 }}
                              transition={{ duration: 0.16 }}
                              className="space-y-3.5"
                            >
                              <div className="flex items-center justify-between text-[11px] font-mono text-[#64748B]">
                                <span>Akıllı Takvim &amp; Webhook</span>
                                <span className="text-[#15803D] font-medium">Senkronize</span>
                              </div>
                              <div className="grid grid-cols-2 gap-3 text-xs">
                                <div>
                                  <p className="text-[#64748B]">En Verimli Saat</p>
                                  <p className="font-mono font-medium text-[#0F1115] mt-0.5 tabular-nums">
                                    {activeBrand.scheduledSlot}
                                  </p>
                                </div>
                                <div>
                                  <p className="text-[#64748B]">AI Kalite Denetimi</p>
                                  <p className="font-mono font-medium text-[#15803D] mt-0.5 tabular-nums">
                                    {activeBrand.approvalScore}
                                  </p>
                                </div>
                              </div>
                              <p className="text-xs text-[#525B6B] leading-relaxed">
                                Onaylanan taslak çakışmasız en verimli saate otomatik yerleşir;
                                yayın zamanı geldiğinde Zapier/Make Webhook bağlantısı tetiklenir.
                              </p>
                            </motion.div>
                          )}
                        </AnimatePresence>
                      </div>
                    </div>

                    <div className="pt-3.5 border-t border-slate-900/[0.08] flex items-center justify-between gap-3">
                      <span className="text-[11px] font-mono text-[#525B6B] tabular-nums truncate">
                        {activeBrand.metricNote}
                      </span>
                      <button
                        type="button"
                        disabled={loading}
                        onClick={() => void onGuestPreview(activeBrand.sampleUrl)}
                        className="inline-flex items-center gap-1.5 text-xs font-medium text-[#1D4ED8] hover:underline whitespace-nowrap shrink-0"
                      >
                        <span>Stüdyoda dene</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              </motion.div>
            </div>

            {/* Full-Width Editorial Issue Index Strip Below the Hero */}
            <div className="pt-8 border-t border-slate-900/[0.08] grid grid-cols-1 sm:grid-cols-3 gap-6 sm:gap-10">
              <div className="space-y-1">
                <p className="font-display text-2xl sm:text-[26px] font-normal tracking-[-0.02em] text-[#0F1115]">
                  01. Linkten Marka DNA
                </p>
                <p className="text-xs sm:text-[13px] text-[#525B6B] leading-relaxed">
                  Tek web adresinden renk kartelası, ses tonu, hedef kitle ağrı noktası ve ışık kuralları
                </p>
              </div>
              <div className="space-y-1">
                <p className="font-display text-2xl sm:text-[26px] font-normal tracking-[-0.02em] text-[#0F1115]">
                  02. Türkçe AI Seslendirme
                </p>
                <p className="text-xs sm:text-[13px] text-[#525B6B] leading-relaxed">
                  Kore, Zephyr ve Puck ses profilleriyle sahne süresine kilitli, indirilebilir WAV sesler
                </p>
              </div>
              <div className="space-y-1">
                <p className="font-display text-2xl sm:text-[26px] font-normal tracking-[-0.02em] text-[#0F1115]">
                  03. 9:16 Reels &amp; Otomasyon
                </p>
                <p className="text-xs sm:text-[13px] text-[#525B6B] leading-relaxed">
                  Haftalık Trend ve Rakip IG radarı, manuel onay hafızası ve Webhook takvim akışı
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* SECTION 2: SIGNATURE EDITORIAL STUDIO-GLASS SHOWCASE — LINKTEN MARKA DNA & AI SESLENDİRME */}
        <section id="marka-dna" className="relative py-16 lg:py-24 border-t border-slate-900/[0.07]">
          <div className="max-w-[1380px] mx-auto px-5 sm:px-8 lg:px-12 space-y-12">
            {/* Editorial Spread Title + Shared Brand Switcher */}
            <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
              <div className="space-y-2.5 max-w-2xl">
                <p className="text-xs font-mono text-[#64748B]">
                  Bölüm 01 · Kare Stüdyo&apos;nun İki Çekirdek Yeteneği
                </p>
                <h2 className="font-display text-3xl sm:text-[44px] font-normal tracking-[-0.028em] leading-[1.06] text-[#0F1115]">
                  Önce <span className="italic text-[#1D4ED8]">Marka DNA&apos;nızı</span> çıkarır,
                  sonra doğal Türkçe sesle anlatır.
                </h2>
              </div>

              <div
                role="tablist"
                aria-label="Editoryal örnek marka seçimi"
                className="flex items-center gap-1 p-1 studio-glass rounded-xl self-start lg:self-auto"
              >
                {SIMULATOR_PRESETS.map((preset, idx) => (
                  <button
                    key={preset.id}
                    type="button"
                    role="tab"
                    aria-selected={idx === brandIndex}
                    onClick={() => handleSelectBrand(idx)}
                    className={`px-3.5 py-2 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                      idx === brandIndex
                        ? "bg-[#0F1115] text-white"
                        : "text-[#525B6B] hover:text-[#0F1115]"
                    }`}
                  >
                    {preset.domain}
                  </button>
                ))}
              </div>
            </div>

            {/* MARQUEE STUDIO-GLASS CARD 01: LINKTEN MARKA DNA (12-Col Asymmetric Magazine Spread) */}
            <article className="studio-glass-strong studio-glass-hover rounded-[28px] overflow-hidden grid grid-cols-1 lg:grid-cols-12 items-stretch">
              {/* Left 5 Cols: Archival Daylight Photography Plate */}
              <div className="lg:col-span-5 relative min-h-[320px] lg:min-h-[450px] bg-[#ECEEF2]">
                <Image
                  src={editorialDaylightGallery}
                  alt="Gün ışığında kreatif direktör masasında renk kartelaları, 9:16 storyboard baskıları ve 35mm Leica kamera"
                  fill
                  sizes="(max-width: 1024px) 100vw, 42vw"
                  referrerPolicy="no-referrer"
                  className="object-cover"
                />
                <div className="absolute inset-x-0 top-0 p-5 bg-gradient-to-b from-black/50 to-transparent flex items-center justify-between text-[11px] font-mono text-white/95">
                  <span>Fig. 01 · Linkten Marka DNA</span>
                  <span>{activeBrand.domain}</span>
                </div>
                <div className="absolute inset-x-0 bottom-0 p-6 pt-16 bg-gradient-to-t from-black/82 via-black/35 to-transparent text-white space-y-1.5">
                  <p className="text-[11px] font-mono text-white/80">
                    Canlı URL İnceleme · Görsel &amp; Metin Hafızası
                  </p>
                  <p className="font-display text-2xl font-normal leading-snug">
                    Renk, ses tonu, hedef kitle ve gün ışığı kuralları tek taramada çıkarılır.
                  </p>
                </div>
              </div>

              {/* Right 7 Cols: Editorial Specimen Sheet (Zero Nested Boxes — Pure Hairline Dividers) */}
              <div className="lg:col-span-7 p-7 sm:p-10 lg:p-11 flex flex-col justify-between gap-7">
                <div className="space-y-6">
                  <div className="flex flex-wrap items-baseline justify-between gap-3 pb-4 border-b border-slate-900/[0.08]">
                    <div>
                      <p className="text-xs font-mono text-[#1D4ED8] font-medium">
                        01. Linkten Marka DNA Kartı
                      </p>
                      <h3 className="font-display text-2xl sm:text-[30px] font-normal tracking-[-0.02em] text-[#0F1115] mt-1">
                        {activeBrand.brandName} · {activeBrand.sectorLabel}
                      </h3>
                    </div>
                    <span className="text-xs font-mono text-[#64748B]">
                      {activeBrand.handle}
                    </span>
                  </div>

                  {/* Color Palette Specimen */}
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-mono text-[11px] text-[#64748B]">
                        Çıkarılan Marka Renk Kartelası
                      </span>
                      <span className="font-mono text-[11px] text-[#64748B] tabular-nums">
                        4 birincil ton
                      </span>
                    </div>
                    <div className="grid grid-cols-4 gap-3">
                      {activeBrand.swatches.map((hex) => (
                        <div key={hex} className="space-y-1.5">
                          <div
                            className="h-11 rounded-xl border border-black/10"
                            style={{ backgroundColor: hex }}
                          />
                          <p className="text-[11px] font-mono text-[#525B6B] tabular-nums">
                            {hex}
                          </p>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Accession Definition Grid */}
                  <dl className="grid grid-cols-1 sm:grid-cols-2 gap-6 pt-5 border-t border-slate-900/[0.08] text-sm">
                    <div className="space-y-1.5">
                      <dt className="text-[11px] font-mono text-[#64748B]">
                        Hedef Kitle Ağrı Noktası
                      </dt>
                      <dd className="text-[#0F1115] leading-relaxed">
                        {activeBrand.audiencePainPoint}
                      </dd>
                    </div>
                    <div className="space-y-1.5">
                      <dt className="text-[11px] font-mono text-[#64748B]">
                        Marka Anlatım Tonu
                      </dt>
                      <dd className="text-[#0F1115] leading-relaxed">
                        {activeBrand.toneOfVoice}
                      </dd>
                    </div>
                  </dl>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 pt-5 border-t border-slate-900/[0.08] text-xs">
                    <div className="space-y-2">
                      <p className="font-mono text-[11px] text-[#64748B]">
                        Otomatik İçerik Sütunları
                      </p>
                      <ul className="space-y-1.5 text-[#0F1115] text-[13px]">
                        {activeBrand.contentPillars.map((pillar) => (
                          <li key={pillar} className="flex items-center gap-2">
                            <Check className="w-3.5 h-3.5 text-[#1D4ED8] shrink-0" />
                            <span>{pillar}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                    <div className="space-y-2">
                      <p className="font-mono text-[11px] text-[#64748B]">
                        35mm Doğal Işık &amp; Kadraj Kuralı
                      </p>
                      <p className="text-[13px] text-[#525B6B] leading-relaxed">
                        {activeBrand.lightingRule}
                      </p>
                    </div>
                  </div>
                </div>

                <div className="pt-5 border-t border-slate-900/[0.08] flex flex-wrap items-center justify-between gap-4">
                  <p className="text-xs text-[#525B6B]">
                    Her onayladığınız kare bu Marka DNA hafızasını otomatik güçlendirir.
                  </p>
                  <button
                    type="button"
                    disabled={loading}
                    onClick={() =>
                      void onGuestPreview(previewUrl.trim() || activeBrand.sampleUrl)
                    }
                    className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-medium bg-[#0F1115] text-white rounded-xl hover:bg-[#1D4ED8] transition-colors whitespace-nowrap shrink-0"
                  >
                    <Globe className="w-3.5 h-3.5" />
                    <span>URL ile Marka DNA Çıkar</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </article>

            {/* MARQUEE STUDIO-GLASS CARD 02: AI SESLENDİRME MASASI (Editorial Pull-Quote + Acoustic Deck) */}
            <article
              id="ai-seslendirme"
              className="studio-glass-strong studio-glass-hover rounded-[28px] overflow-hidden grid grid-cols-1 lg:grid-cols-12 items-stretch"
            >
              {/* Left 5 Cols: Turkish Voice Persona Index & Acoustic Selection */}
              <div className="lg:col-span-5 p-7 sm:p-10 lg:p-11 border-b lg:border-b-0 lg:border-r border-slate-900/[0.08] flex flex-col justify-between gap-7">
                <div className="space-y-6">
                  <div className="space-y-2">
                    <p className="text-xs font-mono text-[#1D4ED8] font-medium">
                      02. Doğal Türkçe AI Seslendirme
                    </p>
                    <h3 className="font-display text-2xl sm:text-[32px] font-normal tracking-[-0.022em] leading-[1.1] text-[#0F1115]">
                      Robotik okuma değil,{" "}
                      <span className="italic text-[#525B6B]">sahne ritmine</span> kilitli
                      Türkçe dış ses.
                    </h3>
                    <p className="text-sm text-[#525B6B] leading-relaxed pt-1">
                      Reels senaryonuzun her saniyesine uyum sağlayan vurgu, nefes ve kelime
                      temposuyla stüdyo kalitesinde WAV ses çıktısı alın.
                    </p>
                  </div>

                  {/* Clickable Voice Persona Rows (Hairline Editorial Index) */}
                  <div className="divide-y divide-slate-900/[0.08] border-y border-slate-900/[0.08]">
                    {VOICE_OPTIONS.map((v, idx) => {
                      const isSelected = selectedVoice === v.id;
                      const info = activeBrand.voicePreview[v.id];
                      return (
                        <button
                          key={v.id}
                          type="button"
                          onClick={() => {
                            setSelectedVoice(v.id);
                            playVoiceSample(v.id, activeBrand);
                          }}
                          className={`w-full py-4 px-3 text-left transition-colors flex items-center justify-between gap-3 ${
                            isSelected
                              ? "bg-[#EFF6FF]/70"
                              : "hover:bg-slate-900/[0.025]"
                          }`}
                        >
                          <div className="space-y-0.5 min-w-0">
                            <div className="flex items-center gap-2">
                              <span className="font-mono text-[11px] text-[#64748B] tabular-nums">
                                0{idx + 1}
                              </span>
                              <span
                                className={`text-sm font-medium ${
                                  isSelected ? "text-[#1D4ED8]" : "text-[#0F1115]"
                                }`}
                              >
                                {v.label}
                              </span>
                              <span className="text-xs text-[#64748B] truncate">
                                · {v.role}
                              </span>
                            </div>
                            <p className="text-[11px] font-mono text-[#64748B] pl-6 tabular-nums">
                              {info.cadence}
                            </p>
                          </div>
                          <span
                            className={`text-xs font-mono shrink-0 ${
                              isSelected ? "text-[#1D4ED8] font-medium" : "text-[#94A3B8]"
                            }`}
                          >
                            {isSelected && voicePlaying ? "Çalıyor" : "Seç"}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="flex items-center justify-between gap-3 text-xs text-[#64748B] font-mono tabular-nums">
                  <span>24-bit WAV · Doğrudan İndirme</span>
                  <span>TR-TR Doğal Vurgu</span>
                </div>
              </div>

              {/* Right 7 Cols: Magazine Editorial Pull-Quote Voice Desk */}
              <div className="lg:col-span-7 p-7 sm:p-10 lg:p-11 flex flex-col justify-between gap-8">
                <div className="space-y-6">
                  {/* Top Control Ribbon */}
                  <div className="flex flex-wrap items-center justify-between gap-4 pb-5 border-b border-slate-900/[0.08]">
                    <div className="flex items-center gap-3">
                      <button
                        type="button"
                        onClick={handleToggleVoicePreview}
                        className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-medium bg-[#0F1115] text-white rounded-xl hover:bg-[#1D4ED8] transition-colors whitespace-nowrap shrink-0"
                      >
                        {voicePlaying ? (
                          <Pause className="w-3.5 h-3.5" />
                        ) : (
                          <Volume2 className="w-3.5 h-3.5" />
                        )}
                        <span>
                          {voicePlaying
                            ? "Ses Önizlemeyi Durdur"
                            : `${selectedVoice} Sesini Dinle`}
                        </span>
                      </button>

                      <div className="text-xs">
                        <p className="font-medium text-[#0F1115]">
                          {activeBrand.brandName} · {selectedVoice}
                        </p>
                        <p className="text-[11px] font-mono text-[#64748B] tabular-nums">
                          {activeVoiceInfo.cadence}
                        </p>
                      </div>
                    </div>

                    {/* Compositor-Only Acoustic Rhythm Bars */}
                    <div
                      aria-hidden="true"
                      className="flex items-center gap-1 h-7"
                    >
                      {[
                        0.35, 0.8, 0.55, 1, 0.45, 0.9, 0.65, 0.85, 0.4, 0.78, 0.52,
                        0.95, 0.6, 0.82, 0.48, 0.7,
                      ].map((barH, idx) => (
                        <motion.span
                          key={idx}
                          animate={
                            voicePlaying
                              ? { scaleY: [barH * 0.35, barH, barH * 0.45] }
                              : { scaleY: barH * 0.42 }
                          }
                          transition={
                            voicePlaying
                              ? {
                                  duration: 0.68 + (idx % 4) * 0.12,
                                  repeat: Infinity,
                                  ease: "easeInOut",
                                }
                              : { duration: 0.2 }
                          }
                          className={`w-1 h-7 rounded-full origin-center ${
                            voicePlaying ? "bg-[#1D4ED8]" : "bg-slate-900/20"
                          }`}
                        />
                      ))}
                    </div>
                  </div>

                  {/* Magazine Italic Pull-Quote Script */}
                  <div className="py-2 space-y-4">
                    <p className="text-[11px] font-mono text-[#64748B]">
                      Canlı Seslendirme Metni · {activeVoiceInfo.pitchNote}
                    </p>
                    <AnimatePresence mode="wait">
                      <motion.blockquote
                        key={`quote-${activeBrand.id}-${selectedVoice}`}
                        initial={{ opacity: 0, y: 6 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -4 }}
                        transition={{ duration: 0.22 }}
                        className="font-display italic text-2xl sm:text-[30px] leading-[1.35] text-[#0F1115] tracking-[-0.015em]"
                      >
                        {activeVoiceInfo.excerpt}
                      </motion.blockquote>
                    </AnimatePresence>
                  </div>

                  {/* Scene Sync Breakdown */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-5 pt-5 border-t border-slate-900/[0.08] text-xs">
                    {activeBrand.scenes.map((sc, idx) => (
                      <div key={sc.id} className="space-y-1">
                        <p className="font-mono text-[11px] text-[#1D4ED8] tabular-nums">
                          0{idx + 1} · {sc.timeRange}
                        </p>
                        <p className="font-medium text-[#0F1115]">{sc.label}</p>
                        <p className="text-[#525B6B] leading-relaxed line-clamp-2">
                          {sc.voiceoverLine}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="pt-5 border-t border-slate-900/[0.08] flex flex-wrap items-center justify-between gap-4">
                  <div className="text-xs text-[#525B6B] max-w-md">
                    <span className="font-medium text-[#0F1115]">Sanat Yönetimi Senkronu:</span>{" "}
                    {activeBrand.artDirection}
                  </div>
                  <button
                    type="button"
                    disabled={loading}
                    onClick={() =>
                      void onGuestPreview(previewUrl.trim() || activeBrand.sampleUrl)
                    }
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-[#1D4ED8] hover:underline whitespace-nowrap shrink-0"
                  >
                    <Mic className="w-3.5 h-3.5" />
                    <span>Seslendirme Stüdyosunu Aç</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </article>
          </div>
        </section>

        {/* SECTION 3: 9:16 REELS STORYBOARD GALLERY & TREND / COMPETITOR RADAR (STUDIO-GLASS CARDS) */}
        <section id="vitrin" className="py-16 lg:py-24 border-t border-slate-900/[0.07]">
          <div className="max-w-[1380px] mx-auto px-5 sm:px-8 lg:px-12 space-y-10">
            <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
              <div className="space-y-2.5 max-w-2xl">
                <p className="text-xs font-mono text-[#64748B]">
                  Bölüm 02 · 9:16 Reels Senaryo Vitrini, Trend ve Rakip IG Radarı
                </p>
                <h2 className="font-display text-3xl sm:text-[42px] font-normal tracking-[-0.025em] leading-[1.08] text-[#0F1115]">
                  Sektör sinyalleriyle desteklenen{" "}
                  <span className="italic text-[#525B6B]">gün ışığı 9:16</span> sahne akışı.
                </h2>
              </div>

              <div className="flex items-center gap-2 self-start lg:self-auto">
                <span className="text-xs font-mono text-[#64748B] mr-1">
                  {activeBrand.brandName} · {activeBrand.sectorLabel}
                </span>
                <button
                  type="button"
                  aria-label="Önceki marka örneği"
                  onClick={() =>
                    handleSelectBrand(
                      (brandIndex - 1 + SIMULATOR_PRESETS.length) %
                        SIMULATOR_PRESETS.length
                    )
                  }
                  className="w-9 h-9 rounded-xl studio-glass text-[#0F1115] hover:bg-white inline-flex items-center justify-center transition-colors"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  aria-label="Sonraki marka örneği"
                  onClick={() =>
                    handleSelectBrand((brandIndex + 1) % SIMULATOR_PRESETS.length)
                  }
                  className="w-9 h-9 rounded-xl studio-glass text-[#0F1115] hover:bg-white inline-flex items-center justify-center transition-colors"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* 12-Col Editorial Reels + Storyboard Spread */}
            <div className="studio-glass rounded-[28px] overflow-hidden grid grid-cols-1 lg:grid-cols-12 items-stretch">
              <div className="lg:col-span-5 relative min-h-[420px] bg-[#ECEEF2]">
                <AnimatePresence mode="wait">
                  <motion.div
                    key={`gallery-${activeBrand.id}`}
                    initial={{ opacity: 0, scale: 1.015 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.3 }}
                    className="absolute inset-0"
                  >
                    <Image
                      src={activeBrand.image}
                      alt={activeBrand.imageAlt}
                      fill
                      sizes="(max-width: 1024px) 100vw, 42vw"
                      referrerPolicy="no-referrer"
                      className="object-cover"
                    />
                  </motion.div>
                </AnimatePresence>

                <div className="absolute inset-x-0 top-0 p-5 bg-gradient-to-b from-black/50 to-transparent flex items-center justify-between text-xs font-mono text-white/95">
                  <span>
                    {activeBrand.handle} · {activeBrand.formatLabel}
                  </span>
                  <span className="tabular-nums">
                    {activeBrand.ratio} · {activeBrand.duration}
                  </span>
                </div>

                <div className="absolute inset-x-0 bottom-0 p-6 pt-16 bg-gradient-to-t from-black/84 via-black/40 to-transparent text-white space-y-2">
                  <p className="text-[11px] font-mono text-white/75">
                    Fig. 02 · {activeScene.timeRange} · {activeScene.shotType}
                  </p>
                  <p className="font-display text-2xl font-normal leading-snug">
                    “{activeScene.onScreenText}”
                  </p>
                </div>
              </div>

              <div className="lg:col-span-7 p-7 sm:p-10 flex flex-col justify-between gap-7">
                <div className="space-y-4">
                  <div className="flex items-center justify-between border-b border-slate-900/[0.08] pb-3.5">
                    <h3 className="font-display text-2xl font-normal text-[#0F1115]">
                      Sahne Sahne 9:16 Reels Yönetimi
                    </h3>
                    <span className="text-xs font-mono text-[#64748B] tabular-nums">
                      {activeBrand.metricNote}
                    </span>
                  </div>

                  <div className="divide-y divide-slate-900/[0.08]">
                    {activeBrand.scenes.map((scene, idx) => {
                      const selected = idx === sceneIndex;
                      return (
                        <button
                          key={scene.id}
                          type="button"
                          onClick={() => setSceneIndex(idx)}
                          className={`w-full text-left py-4 px-4 rounded-xl transition-colors ${
                            selected ? "bg-[#EFF6FF]/75" : "hover:bg-slate-900/[0.025]"
                          }`}
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono tabular-nums">
                            <span
                              className={
                                selected
                                  ? "text-[#1D4ED8] font-medium"
                                  : "text-[#0F1115] font-medium"
                              }
                            >
                              0{idx + 1}. {scene.label} · {scene.timeRange}
                            </span>
                            <span className="text-[#64748B]">{scene.shotType}</span>
                          </div>
                          <p className="text-sm font-medium text-[#0F1115] mt-1.5">
                            Ekran Metni: “{scene.onScreenText}”
                          </p>
                          <p className="text-xs text-[#525B6B] leading-relaxed mt-1">
                            Seslendirme: {scene.voiceoverLine}
                          </p>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Secondary Editorial Frame Pair */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-4 border-t border-slate-900/[0.08]">
                  <div className="relative aspect-[16/9] rounded-xl overflow-hidden bg-[#ECEEF2]">
                    <Image
                      src={SHOWCASE_CAROUSEL_EXTRA.image}
                      alt={SHOWCASE_CAROUSEL_EXTRA.imageAlt}
                      fill
                      sizes="(max-width: 768px) 100vw, 25vw"
                      referrerPolicy="no-referrer"
                      className="object-cover"
                    />
                    <div className="absolute inset-x-0 bottom-0 p-3 bg-gradient-to-t from-black/75 to-transparent text-white text-[11px] font-mono">
                      {SHOWCASE_CAROUSEL_EXTRA.formatLabel} · {SHOWCASE_CAROUSEL_EXTRA.handle}
                    </div>
                  </div>
                  <div className="relative aspect-[16/9] rounded-xl overflow-hidden bg-[#ECEEF2]">
                    <Image
                      src={workflowReelsDirecting}
                      alt="Doğal pencere ışığında dikey çekim yapan sinema kamerası ve minimalist seramik sahne düzeni"
                      fill
                      sizes="(max-width: 768px) 100vw, 25vw"
                      referrerPolicy="no-referrer"
                      className="object-cover"
                    />
                    <div className="absolute inset-x-0 bottom-0 p-3 bg-gradient-to-t from-black/75 to-transparent text-white text-[11px] font-mono">
                      9:16 Sahne Yönetimi · Doğal Pencere Işığı
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Asymmetric 7 + 5 Studio-Glass Radar Cards */}
            <div id="radar" className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
              <div className="lg:col-span-7 studio-glass studio-glass-hover rounded-[24px] p-6 sm:p-8 flex flex-col justify-between gap-6">
                <div className="space-y-5">
                  <div className="flex items-start justify-between gap-4 pb-4 border-b border-slate-900/[0.08]">
                    <div className="space-y-1">
                      <p className="text-xs font-mono text-[#64748B]">
                        Haftalık Trend Radar · {activeBrand.sectorLabel}
                      </p>
                      <h3 className="font-display text-2xl font-normal text-[#0F1115]">
                        Yükselen Ses, 4 Katmanlı Etiket ve 9:16 Kadraj Sinyalleri
                      </h3>
                    </div>
                    <TrendingUp className="w-5 h-5 text-[#1D4ED8] shrink-0 mt-1" />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                    <div className="space-y-1.5">
                      <p className="text-[11px] font-mono text-[#64748B]">
                        Önerilen Ses Atmosferi
                      </p>
                      <p className="text-sm font-medium text-[#0F1115]">
                        {activeBrand.trendSignals.audioTitle}
                      </p>
                      <p className="text-xs font-mono text-[#525B6B] tabular-nums">
                        {activeBrand.trendSignals.bpmNote}
                      </p>
                    </div>

                    <div className="space-y-1.5">
                      <p className="text-[11px] font-mono text-[#64748B]">
                        Görsel Kadraj Yönü
                      </p>
                      <p className="text-sm text-[#0F1115] leading-relaxed">
                        {activeBrand.trendSignals.visualAngle}
                      </p>
                    </div>
                  </div>
                </div>

                <div className="pt-4 border-t border-slate-900/[0.08] space-y-1.5">
                  <p className="text-[11px] font-mono text-[#64748B]">
                    Sektöre Özel Keşfet Etiket Seti (Tek Tıkla Stüdyoya Aktarılır)
                  </p>
                  <p className="text-sm font-mono text-[#1D4ED8] leading-relaxed">
                    {activeBrand.trendSignals.hashtags.join("  ·  ")}
                  </p>
                </div>
              </div>

              <div className="lg:col-span-5 studio-glass studio-glass-hover rounded-[24px] p-6 sm:p-8 flex flex-col justify-between gap-6">
                <div className="space-y-5">
                  <div className="flex items-start justify-between gap-4 pb-4 border-b border-slate-900/[0.08]">
                    <div className="space-y-1">
                      <p className="text-xs font-mono text-[#64748B]">
                        Rakip IG Radar · Canlı Kıyaslama
                      </p>
                      <h3 className="font-display text-2xl font-normal text-[#0F1115]">
                        {activeBrand.brandName} vs. Sektör Rakipleri
                      </h3>
                    </div>
                    <Radar className="w-5 h-5 text-[#0F1115] shrink-0 mt-1" />
                  </div>

                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-slate-900/[0.08] text-[#64748B]">
                        <th className="py-2.5 font-medium">Ölçüt</th>
                        <th className="py-2.5 font-medium text-right">Kare Stüdyo</th>
                        <th className="py-2.5 font-medium text-right">Rakip Ort.</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-900/[0.06] font-mono tabular-nums">
                      <tr>
                        <td className="py-3 font-sans text-[#525B6B]">Haftalık Paylaşım</td>
                        <td className="py-3 text-right font-medium text-[#0F1115]">
                          {activeBrand.competitorBenchmark.studioPostsPerWeek}
                        </td>
                        <td className="py-3 text-right text-[#64748B]">
                          {activeBrand.competitorBenchmark.rivalPostsPerWeek}
                        </td>
                      </tr>
                      <tr>
                        <td className="py-3 font-sans text-[#525B6B]">9:16 Reels Payı</td>
                        <td className="py-3 text-right font-medium text-[#1D4ED8]">
                          {activeBrand.competitorBenchmark.studioReelsShare}
                        </td>
                        <td className="py-3 text-right text-[#64748B]">
                          {activeBrand.competitorBenchmark.rivalReelsShare}
                        </td>
                      </tr>
                      <tr>
                        <td className="py-3 font-sans text-[#525B6B]">İlk 3 sn Tutma</td>
                        <td className="py-3 text-right font-medium text-[#15803D]">
                          {activeBrand.competitorBenchmark.studioRetention}
                        </td>
                        <td className="py-3 text-right text-[#64748B]">
                          {activeBrand.competitorBenchmark.rivalRetention}
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>

                <div className="pt-4 border-t border-slate-900/[0.08] space-y-2">
                  <p className="text-xs text-[#525B6B] leading-relaxed">
                    {activeBrand.competitorBenchmark.gapOpportunity}
                  </p>
                  <button
                    type="button"
                    disabled={loading}
                    onClick={() => void onGuestPreview(activeBrand.sampleUrl)}
                    className="inline-flex items-center gap-1 text-xs font-medium text-[#0F1115] hover:text-[#1D4ED8] transition-colors whitespace-nowrap"
                  >
                    <span>Rakip Radarını Aç</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* SECTION 4: 4-Step Editorial Studio Workflow + Studio-Glass Closing Conversion Plate */}
        <section id="akis" className="py-16 lg:py-24 border-t border-slate-900/[0.07]">
          <div className="max-w-[1380px] mx-auto px-5 sm:px-8 lg:px-12 space-y-14">
            <div className="studio-glass rounded-[28px] p-7 sm:p-10 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 divide-y md:divide-y-0 md:divide-x divide-slate-900/[0.08]">
              <div className="py-6 md:py-0 md:pr-8 space-y-3">
                <div className="flex items-center justify-between text-[#64748B]">
                  <span className="font-mono text-xs tabular-nums">01.</span>
                  <Globe className="w-4 h-4 text-[#1D4ED8]" />
                </div>
                <h3 className="font-display text-xl font-medium text-[#0F1115]">
                  Linkten Marka DNA
                </h3>
                <p className="text-[13px] text-[#525B6B] leading-relaxed">
                  Web adresinizi tarar; renk kartelası, görsel dil, hedef kitle ağrı noktası ve
                  içerik sütunlarını proje hafızasına işler.
                </p>
              </div>

              <div className="py-6 md:py-0 md:px-8 space-y-3">
                <div className="flex items-center justify-between text-[#64748B]">
                  <span className="font-mono text-xs tabular-nums">02.</span>
                  <Mic className="w-4 h-4 text-[#1D4ED8]" />
                </div>
                <h3 className="font-display text-xl font-medium text-[#0F1115]">
                  AI Seslendirme &amp; Reels
                </h3>
                <p className="text-[13px] text-[#525B6B] leading-relaxed">
                  9:16 sahne akışına uyumlu doğal Türkçe WAV seslendirmeler ve gün ışığı 35mm
                  kapak tasarımları üretir.
                </p>
              </div>

              <div className="py-6 md:py-0 md:px-8 space-y-3">
                <div className="flex items-center justify-between text-[#64748B]">
                  <span className="font-mono text-xs tabular-nums">03.</span>
                  <SlidersHorizontal className="w-4 h-4 text-[#0F1115]" />
                </div>
                <h3 className="font-display text-xl font-medium text-[#0F1115]">
                  Kalite Skoru &amp; Onay
                </h3>
                <p className="text-[13px] text-[#525B6B] leading-relaxed">
                  Her taslak görsel ve metin denetiminden geçer; onaylanan işler tasarım hafızasını
                  eğitir ve takvime otomatik yerleşir.
                </p>
              </div>

              <div className="py-6 md:py-0 md:pl-8 space-y-3">
                <div className="flex items-center justify-between text-[#64748B]">
                  <span className="font-mono text-xs tabular-nums">04.</span>
                  <Calendar className="w-4 h-4 text-[#0F1115]" />
                </div>
                <h3 className="font-display text-xl font-medium text-[#0F1115]">
                  Akıllı Takvim &amp; Webhook
                </h3>
                <p className="text-[13px] text-[#525B6B] leading-relaxed">
                  Planlanan içerikler zamanı geldiğinde Zapier, Make veya n8n üzerinden otomatik
                  tetiklenir ve Analiz paneline işlenir.
                </p>
              </div>
            </div>

            {/* Studio-Glass Closing Conversion Plate */}
            <div className="studio-glass-strong rounded-[28px] p-8 sm:p-12 lg:p-14 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
              <div className="lg:col-span-7 space-y-3.5">
                <p className="text-xs font-mono text-[#64748B]">
                  Çoklu Proje · Google Bulut Kaydı &amp; Misafir Önizleme
                </p>
                <h2 className="font-display text-3xl sm:text-[40px] font-normal tracking-[-0.025em] leading-[1.08] text-[#0F1115]">
                  İlk markanızın DNA kartını ve sesli Reels serisini iki dakikada kurun.
                </h2>
                <p className="text-sm sm:text-[15px] text-[#525B6B] leading-relaxed max-w-xl">
                  Misafir modunda ürettiğiniz tüm projeler, Marka DNA kayıtları ve sesli taslaklar
                  Google hesabınızla buluta geçtiğiniz anda otomatik aktarılır.
                </p>
              </div>

              <div className="lg:col-span-5 flex flex-col sm:items-end justify-center gap-3.5">
                <div className="flex flex-wrap items-center sm:justify-end gap-2.5">
                  <button
                    type="button"
                    onClick={() => void onGoogleSignIn(previewUrl.trim() || undefined)}
                    disabled={loading}
                    className="inline-flex items-center justify-center gap-2 px-6 py-3.5 text-sm font-medium bg-[#0F1115] text-white rounded-xl hover:bg-[#1D4ED8] disabled:opacity-60 transition-colors whitespace-nowrap shrink-0"
                  >
                    <Film className="w-4 h-4" />
                    <span>{loading ? "Bağlanıyor..." : "Google ile Buluta Geç"}</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => void onGuestPreview(previewUrl.trim() || undefined)}
                    disabled={loading}
                    className="inline-flex items-center justify-center gap-2 px-5 py-3.5 text-sm font-medium bg-white/90 text-[#0F1115] border border-slate-900/[0.12] rounded-xl hover:bg-white disabled:opacity-60 transition-colors whitespace-nowrap shrink-0"
                  >
                    <Layers className="w-4 h-4" />
                    <span>Misafir Önizleme</span>
                  </button>
                </div>
                <p className="text-xs text-[#64748B]">
                  Proje bazlı izole bulut çalışma alanı · Ekip onay bağlantısı paylaşımı
                </p>
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-slate-900/[0.08] bg-[#F6F7FA]/80 py-6">
        <div className="max-w-[1380px] mx-auto px-5 sm:px-8 lg:px-12 flex flex-wrap items-center justify-between gap-4 text-xs text-[#64748B]">
          <span className="font-display text-sm text-[#0F1115]">
            Kare Stüdyo{" "}
            <span className="font-sans text-xs text-[#64748B]">
              · Çok Projeli Instagram Reels ve Görsel Reklam Stüdyosu
            </span>
          </span>
          <div className="flex flex-wrap items-center gap-6">
            <a href="#marka-dna" className="hover:text-[#0F1115] transition-colors">
              Linkten Marka DNA
            </a>
            <a href="#ai-seslendirme" className="hover:text-[#0F1115] transition-colors">
              AI Seslendirme
            </a>
            <a href="#vitrin" className="hover:text-[#0F1115] transition-colors">
              Reels Vitrini
            </a>
            <a href="#akis" className="hover:text-[#0F1115] transition-colors">
              Stüdyo Akışı
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}
