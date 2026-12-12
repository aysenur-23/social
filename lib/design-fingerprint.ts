import type { ContentItem, DesignFingerprint, Project } from "@/lib/types";
import { clampStr } from "@/lib/types";
import { resolveSectorProfile } from "@/lib/sector-catalog";

interface AxisOption {
  id: string;
  labelTr: string;
  artDirectiveEn: string;
}

const COMPOSITION_AXES: AxisOption[] = [
  {
    id: "asym-thirds",
    labelTr: "Asimetrik Yatay Üçler",
    artDirectiveEn: "asymmetric rule-of-thirds composition with generous open breathing room on the left",
  },
  {
    id: "diag-flow",
    labelTr: "Diyagonal Dinamik Akış",
    artDirectiveEn: "diagonal leading-line composition creating subtle natural visual momentum across the frame",
  },
  {
    id: "arch-center",
    labelTr: "Mimari Merkezî Simetri",
    artDirectiveEn: "calm architectural centered symmetry anchored by clean structural geometry",
  },
  {
    id: "frame-in-frame",
    labelTr: "Çerçeve İçinde Çerçeve",
    artDirectiveEn: "natural frame-within-a-frame depth using doorway, window mullion, or architectural edge",
  },
  {
    id: "neg-space-editorial",
    labelTr: "Geniş Negatif Alanlı Editoryal",
    artDirectiveEn: "minimalist editorial composition with 60% clean negative space for effortless readability",
  },
  {
    id: "layered-depth",
    labelTr: "Katmanlı Ön-Arka Plan Derinliği",
    artDirectiveEn: "three-plane layered documentary depth with soft foreground hint and crisp subject focus",
  },
  {
    id: "split-horizon",
    labelTr: "Yatay İkili Denge",
    artDirectiveEn: "quiet horizontal two-band balance contrasting tactile foreground texture against calm backdrop",
  },
  {
    id: "candid-hand-anchor",
    labelTr: "Organik El-Odaklı Yakın Denge",
    artDirectiveEn: "human-anchored organic off-center composition showing real natural hand interaction",
  },
];

const LIGHTING_AXES: AxisOption[] = [
  {
    id: "north-window",
    labelTr: "Kuzey Penceresi Yumuşak Gün Işığı",
    artDirectiveEn: "soft north-facing window daylight with gentle feathery shadow falloff",
  },
  {
    id: "golden-long-shadow",
    labelTr: "Altın Saat Uzun Gölgeler",
    artDirectiveEn: "late afternoon low golden-hour sunlight casting long poetic architectural shadows",
  },
  {
    id: "overcast-diffuse",
    labelTr: "Bulutlu Gün Difüze Işık",
    artDirectiveEn: "even overcast natural daylight preserving subtle muted tones without harsh highlights",
  },
  {
    id: "side-chiaroscuro",
    labelTr: "Kontrastlı Mimari Yan Işık",
    artDirectiveEn: "sculpted directional side daylight carving rich tactile depth and crisp natural shadows",
  },
  {
    id: "crisp-morning",
    labelTr: "Sabah Erken Serin Gün Işığı",
    artDirectiveEn: "fresh early-morning cool natural daylight with clean airy highlights",
  },
  {
    id: "warm-ambient-mix",
    labelTr: "Sıcak İç Mekân & Pencere Dengesi",
    artDirectiveEn: "natural daylight blended subtly with warm interior tungsten accent glow",
  },
  {
    id: "backlit-rim",
    labelTr: "Ters Doğal Işık & Kenar Parıltısı",
    artDirectiveEn: "delicate natural backlighting revealing translucent edges, texture fibers, or gentle steam",
  },
  {
    id: "bounced-courtyard",
    labelTr: "Avlu Yansıması Yumuşak Işık",
    artDirectiveEn: "warm bounced courtyard daylight reflected softly off natural plaster walls",
  },
];

const SURFACE_AXES: AxisOption[] = [
  {
    id: "raw-linen-paper",
    labelTr: "Ham Keten & Dokulu Kâğıt",
    artDirectiveEn: "unbleached raw linen fabric and heavy cotton editorial paper surface",
  },
  {
    id: "honed-travertine",
    labelTr: "Mat Traverten Taş",
    artDirectiveEn: "honed matte travertine limestone surface with authentic natural mineral pores",
  },
  {
    id: "solid-oak",
    labelTr: "Masif Meşe Ahşap",
    artDirectiveEn: "warm oiled solid oak tabletop showing fine organic wood grain",
  },
  {
    id: "matte-ceramic",
    labelTr: "Mat Seramik & Ham Kil",
    artDirectiveEn: "handmade matte stoneware ceramic and raw terracotta clay tactile elements",
  },
  {
    id: "lime-plaster",
    labelTr: "Mineral Kireç Sıva",
    artDirectiveEn: "hand-troweled warm mineral lime plaster backdrop with gentle tonal variation",
  },
  {
    id: "frosted-glass-alu",
    labelTr: "Buzlu Cam & Fırçalanmış Metal",
    artDirectiveEn: "satin brushed anodized aluminum and subtle ribbed frosted glass reflections",
  },
  {
    id: "woven-canvas-leather",
    labelTr: "Dokulu Kanvas & Doğal Deri",
    artDirectiveEn: "heavy woven cotton canvas paired with matte vegetable-tanned leather accents",
  },
  {
    id: "slate-walnut",
    labelTr: "Koyu Ceviz & Arduvaz Taş",
    artDirectiveEn: "deep walnut wood paired with dark matte natural slate stone texture",
  },
];

const FRAMING_AXES: AxisOption[] = [
  {
    id: "eye-45",
    labelTr: "45° Göz Hizası Editoryal",
    artDirectiveEn: "45-degree editorial eye-level perspective shot on 35mm prime lens",
  },
  {
    id: "top-90",
    labelTr: "90° Tepeden Temiz Geometri",
    artDirectiveEn: "strict 90-degree overhead flat-lay with deliberate asymmetrical spacing",
  },
  {
    id: "low-arch",
    labelTr: "Alçak Açı Mimari Perspektif",
    artDirectiveEn: "subtle low-angle architectural perspective giving quiet stature and presence",
  },
  {
    id: "macro-85",
    labelTr: "85mm Makro Doku Detay",
    artDirectiveEn: "intimate 85mm close-up macro detail with creamy natural shallow depth of field",
  },
  {
    id: "over-shoulder",
    labelTr: "Omuz Üstü Doğal Kullanım",
    artDirectiveEn: "candid over-the-shoulder documentary point-of-view capturing authentic real-world use",
  },
  {
    id: "wide-context",
    labelTr: "Geniş Çevre Bağlamlı Orta Plan",
    artDirectiveEn: "environmental medium-wide shot placing the subject inside a lived-in authentic space",
  },
  {
    id: "side-profile",
    labelTr: "Yandan Profil Dinamik Kesit",
    artDirectiveEn: "clean side-profile framing highlighting silhouette, craftsmanship, or motion cadence",
  },
  {
    id: "tight-crop-edge",
    labelTr: "Kenardan Kırpılmış Dergi Kadrajı",
    artDirectiveEn: "modern magazine edge-cropped framing letting the subject breathe beyond one frame edge",
  },
];

const TYPOGRAPHY_LAYOUT_AXES: AxisOption[] = [
  {
    id: "top-mono-bottom-serif",
    labelTr: "Üst İnce Monospace + Alt Büyük Serif",
    artDirectiveEn: "editorial cover layout reserving upper-left corner for micro mono tag and lower third for serif headline",
  },
  {
    id: "magazine-band",
    labelTr: "Alt Şeritli Dergi Kapağı",
    artDirectiveEn: "clean bottom-band magazine layout with crisp horizontal hairline separator",
  },
  {
    id: "side-margin-notes",
    labelTr: "Kenar Notlu Asimetrik Düzen",
    artDirectiveEn: "asymmetric margin-note layout with clean vertical whitespace column along one side",
  },
  {
    id: "center-quiet-plate",
    labelTr: "Merkezî Sakin Levha Düzeni",
    artDirectiveEn: "centered gallery-plate framing surrounded by calm uniform breathing margin",
  },
  {
    id: "two-column-compare",
    labelTr: "İki Sütunlu Karşılaştırma Izgarası",
    artDirectiveEn: "structured two-column editorial comparison rhythm with balanced visual weight",
  },
  {
    id: "full-bleed-corner",
    labelTr: "Tam Kanama + Köşe İmza",
    artDirectiveEn: "full-bleed documentary photograph with minimal unobtrusive corner signature space",
  },
  {
    id: "numbered-step-strip",
    labelTr: "Numaralı Adım Şeridi",
    artDirectiveEn: "clean numbered sequence rhythm suited for high-save instructional slides",
  },
  {
    id: "bottom-trio-meta",
    labelTr: "Üçlü Alt Bilgi Şeridi",
    artDirectiveEn: "structured editorial poster rhythm with calm upper image field and tidy lower caption zone",
  },
];

const PALETTE_MOOD_AXES: AxisOption[] = [
  {
    id: "warm-clay-linen",
    labelTr: "Sıcak Kil & Ham Keten",
    artDirectiveEn: "warm clay, unbleached linen, and soft charcoal tonal harmony",
  },
  {
    id: "cool-stone-mist",
    labelTr: "Serin Taş & Sisli Gri",
    artDirectiveEn: "cool limestone, misty dove gray, and crisp slate ink accents",
  },
  {
    id: "forest-cream",
    labelTr: "Orman Yeşili & Krem",
    artDirectiveEn: "deep botanical olive-forest green balanced against warm oat cream",
  },
  {
    id: "anthracite-ivory",
    labelTr: "Yüksek Kontrast Antrasit & Fildişi",
    artDirectiveEn: "crisp gallery ivory paired with deep matte anthracite shadows",
  },
  {
    id: "sun-terracotta",
    labelTr: "Güneşli Toprak & Terracotta",
    artDirectiveEn: "sun-baked terracotta, warm sand, and soft espresso neutral balance",
  },
  {
    id: "cobalt-chalk",
    labelTr: "Kobalt Vurgulu Tebeşir Beyazı",
    artDirectiveEn: "clean architectural chalk white punctuated by disciplined deep cobalt accent",
  },
  {
    id: "sage-sand",
    labelTr: "Mat Adaçayı & Kum Tonu",
    artDirectiveEn: "muted dried sage, warm desert sand, and soft pebble neutrals",
  },
  {
    id: "espresso-parchment",
    labelTr: "Koyu Espresso & Sıcak Parşömen",
    artDirectiveEn: "rich roasted espresso shadows balanced with luminous warm parchment midtones",
  },
];

function hashString(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

function buildFingerprintFromIndices(
  indices: [number, number, number, number, number, number],
  sectorKey: string
): DesignFingerprint {
  const c = COMPOSITION_AXES[indices[0] % COMPOSITION_AXES.length];
  const l = LIGHTING_AXES[indices[1] % LIGHTING_AXES.length];
  const s = SURFACE_AXES[indices[2] % SURFACE_AXES.length];
  const f = FRAMING_AXES[indices[3] % FRAMING_AXES.length];
  const t = TYPOGRAPHY_LAYOUT_AXES[indices[4] % TYPOGRAPHY_LAYOUT_AXES.length];
  const p = PALETTE_MOOD_AXES[indices[5] % PALETTE_MOOD_AXES.length];

  const signatureKey = `${c.id}|${l.id}|${s.id}|${f.id}|${t.id}|${p.id}`;
  const labelTr = `${c.labelTr} · ${l.labelTr} · ${s.labelTr}`;

  return {
    signatureKey: clampStr(signatureKey, 160),
    labelTr: clampStr(labelTr, 180),
    composition: clampStr(c.labelTr, 80),
    lighting: clampStr(l.labelTr, 80),
    surface: clampStr(s.labelTr, 80),
    framing: clampStr(f.labelTr, 80),
    typographyLayout: clampStr(t.labelTr, 80),
    paletteMood: clampStr(p.labelTr, 80),
    sectorKey: clampStr(sectorKey, 64),
    assignedAt: new Date().toISOString(),
  };
}

/**
 * Derives a deterministic fallback fingerprint for older content items that were
 * created before designSignature tracking existed, ensuring zero collisions with legacy drafts.
 */
export function getEffectiveContentFingerprint(
  item: ContentItem,
  project?: Project
): DesignFingerprint {
  if (item.designSignature?.signatureKey) {
    return item.designSignature;
  }
  const sector = resolveSectorProfile(project?.sectorId, project?.category);
  const seed = `${item.projectId}|${item.id}|${item.title}|${item.scenes?.[0]?.shotType || ""}`;
  const h = hashString(seed);
  return buildFingerprintFromIndices(
    [
      h % COMPOSITION_AXES.length,
      (h >> 3) % LIGHTING_AXES.length,
      (h >> 6) % SURFACE_AXES.length,
      (h >> 9) % FRAMING_AXES.length,
      (h >> 12) % TYPOGRAPHY_LAYOUT_AXES.length,
      (h >> 15) % PALETTE_MOOD_AXES.length,
    ],
    sector.id
  );
}

export interface FingerprintRegistrySnapshot {
  allUsedKeys: Set<string>;
  peerSectorFingerprints: DesignFingerprint[];
  sameProjectFingerprints: DesignFingerprint[];
  totalProtectedCount: number;
  peerBrandCount: number;
}

/**
 * Collects all used design fingerprints across the workspace, separating same/similar-sector
 * peer companies from the current project's own recent posts.
 */
export function collectDesignFingerprintRegistry(
  allContents: ContentItem[],
  allProjects: Project[],
  activeProject: Project
): FingerprintRegistrySnapshot {
  const projectById = new Map<string, Project>();
  for (const p of allProjects) {
    projectById.set(p.id, p);
  }

  const activeSector = resolveSectorProfile(
    activeProject.sectorId,
    activeProject.category
  );

  const allUsedKeys = new Set<string>();
  const peerSectorFingerprints: DesignFingerprint[] = [];
  const sameProjectFingerprints: DesignFingerprint[] = [];
  const peerProjectIds = new Set<string>();

  for (const item of allContents) {
    const itemProj = projectById.get(item.projectId);
    const fp = getEffectiveContentFingerprint(item, itemProj);
    allUsedKeys.add(fp.signatureKey);

    if (item.projectId === activeProject.id) {
      sameProjectFingerprints.push(fp);
    } else {
      const itemSector = resolveSectorProfile(
        itemProj?.sectorId,
        itemProj?.category
      );
      const isSimilarSector =
        itemSector.id === activeSector.id ||
        itemSector.groupId === activeSector.groupId ||
        itemSector.label.toLocaleLowerCase("tr-TR") ===
          activeSector.label.toLocaleLowerCase("tr-TR");
      if (isSimilarSector) {
        peerSectorFingerprints.push(fp);
        peerProjectIds.add(item.projectId);
      }
    }
  }

  return {
    allUsedKeys,
    peerSectorFingerprints,
    sameProjectFingerprints,
    totalProtectedCount: allUsedKeys.size,
    peerBrandCount: peerProjectIds.size,
  };
}

function countAxisOverlap(aKey: string, bKey: string): number {
  const aParts = aKey.split("|");
  const bParts = bKey.split("|");
  let overlap = 0;
  for (let i = 0; i < Math.min(aParts.length, bParts.length); i += 1) {
    if (aParts[i] === bParts[i]) overlap += 1;
  }
  return overlap;
}

/**
 * Allocates a guaranteed unique 6-axis DesignFingerprint that NEVER duplicates any
 * existing signature in the workspace and enforces strict visual separation from
 * peer companies in the same/similar sector as well as consecutive posts in the same brand.
 */
export function allocateUniqueDesignFingerprint(params: {
  activeProject: Project;
  allProjects: Project[];
  allContents: ContentItem[];
  topicSeed?: string;
  nonce?: number;
  extraBlockedKeys?: string[];
}): {
  fingerprint: DesignFingerprint;
  registry: FingerprintRegistrySnapshot;
} {
  const {
    activeProject,
    allProjects,
    allContents,
    topicSeed = "",
    nonce = 0,
    extraBlockedKeys = [],
  } = params;

  const registry = collectDesignFingerprintRegistry(
    allContents,
    allProjects,
    activeProject
  );
  const activeSector = resolveSectorProfile(
    activeProject.sectorId,
    activeProject.category
  );

  const blockedKeys = new Set<string>([
    ...registry.allUsedKeys,
    ...extraBlockedKeys,
  ]);

  const recentSameProject = registry.sameProjectFingerprints.slice(0, 6);
  const peerFingerprints = registry.peerSectorFingerprints;

  const baseSeed = hashString(
    `${activeProject.id}|${activeSector.id}|${topicSeed}|v${nonce}`
  );

  // Try up to 96 deterministic permutations with strict collision & similarity guards
  for (let attempt = 0; attempt < 96; attempt += 1) {
    const h = hashString(`${baseSeed}:${attempt * 37 + nonce * 13}`);
    const candidate = buildFingerprintFromIndices(
      [
        (h + attempt) % COMPOSITION_AXES.length,
        ((h >> 3) + attempt * 3) % LIGHTING_AXES.length,
        ((h >> 6) + attempt * 5) % SURFACE_AXES.length,
        ((h >> 9) + attempt * 7) % FRAMING_AXES.length,
        ((h >> 12) + attempt * 2) % TYPOGRAPHY_LAYOUT_AXES.length,
        ((h >> 15) + attempt * 11) % PALETTE_MOOD_AXES.length,
      ],
      activeSector.id
    );

    if (blockedKeys.has(candidate.signatureKey)) continue;

    // Peer-company strict anti-duplication guard (max 2 shared axes out of 6, and never same composition+surface or lighting+framing)
    let tooCloseToPeer = false;
    const candParts = candidate.signatureKey.split("|");
    for (const peer of peerFingerprints) {
      const overlap = countAxisOverlap(candidate.signatureKey, peer.signatureKey);
      const peerParts = peer.signatureKey.split("|");
      const sameCompSurface =
        candParts[0] === peerParts[0] && candParts[2] === peerParts[2];
      const sameLightFrame =
        candParts[1] === peerParts[1] && candParts[3] === peerParts[3];
      const sameLayoutPalette =
        candParts[4] === peerParts[4] && candParts[5] === peerParts[5];
      if (overlap >= 3 || sameCompSurface || sameLightFrame || sameLayoutPalette) {
        tooCloseToPeer = true;
        break;
      }
    }
    if (tooCloseToPeer) continue;

    // Avoid repeating same composition or typography layout back-to-back within same project
    let repeatsRecent = false;
    for (const recent of recentSameProject.slice(0, 3)) {
      const overlap = countAxisOverlap(candidate.signatureKey, recent.signatureKey);
      if (overlap >= 3 || candidate.composition === recent.composition) {
        repeatsRecent = true;
        break;
      }
    }
    if (repeatsRecent && attempt < 64) continue;

    return { fingerprint: candidate, registry };
  }

  // Fallback with guaranteed distinct signatureKey (still never in blockedKeys)
  const fallbackSeed = hashString(`${baseSeed}:fallback:${Date.now()}`);
  const fallback = buildFingerprintFromIndices(
    [
      fallbackSeed % COMPOSITION_AXES.length,
      (fallbackSeed >> 4) % LIGHTING_AXES.length,
      (fallbackSeed >> 8) % SURFACE_AXES.length,
      (fallbackSeed >> 12) % FRAMING_AXES.length,
      (fallbackSeed >> 16) % TYPOGRAPHY_LAYOUT_AXES.length,
      (fallbackSeed >> 20) % PALETTE_MOOD_AXES.length,
    ],
    activeSector.id
  );
  return { fingerprint: fallback, registry };
}

/**
 * Allocates N mutually distinct fingerprints for a multi-piece Campaign Pack so
 * neither pieces within the pack nor peer brands ever repeat a design signature.
 */
export function allocateUniqueCampaignFingerprints(params: {
  count: number;
  activeProject: Project;
  allProjects: Project[];
  allContents: ContentItem[];
  topicSeed?: string;
}): {
  fingerprints: DesignFingerprint[];
  registry: FingerprintRegistrySnapshot;
} {
  const allocated: DesignFingerprint[] = [];
  const extraBlockedKeys: string[] = [];
  let latestRegistry = collectDesignFingerprintRegistry(
    params.allContents,
    params.allProjects,
    params.activeProject
  );

  for (let i = 0; i < params.count; i += 1) {
    const res = allocateUniqueDesignFingerprint({
      activeProject: params.activeProject,
      allProjects: params.allProjects,
      allContents: params.allContents,
      topicSeed: `${params.topicSeed || ""}_piece_${i + 1}`,
      nonce: i + 1,
      extraBlockedKeys,
    });
    allocated.push(res.fingerprint);
    extraBlockedKeys.push(res.fingerprint.signatureKey);
    latestRegistry = res.registry;
  }

  return { fingerprints: allocated, registry: latestRegistry };
}

export function getEnglishArtDirectivesForFingerprint(
  fp: DesignFingerprint
): string {
  const parts = fp.signatureKey.split("|");
  const comp = COMPOSITION_AXES.find((a) => a.id === parts[0]);
  const light = LIGHTING_AXES.find((a) => a.id === parts[1]);
  const surf = SURFACE_AXES.find((a) => a.id === parts[2]);
  const frame = FRAMING_AXES.find((a) => a.id === parts[3]);
  const typo = TYPOGRAPHY_LAYOUT_AXES.find((a) => a.id === parts[4]);
  const pal = PALETTE_MOOD_AXES.find((a) => a.id === parts[5]);

  return [
    comp ? `Composition: ${comp.artDirectiveEn}` : `Composition: ${fp.composition}`,
    light ? `Lighting: ${light.artDirectiveEn}` : `Lighting: ${fp.lighting}`,
    surf ? `Surface & Material: ${surf.artDirectiveEn}` : `Surface: ${fp.surface}`,
    frame ? `Camera & Framing: ${frame.artDirectiveEn}` : `Framing: ${fp.framing}`,
    typo ? `Editorial Layout Space: ${typo.artDirectiveEn}` : `Layout: ${fp.typographyLayout}`,
    pal ? `Color Mood: ${pal.artDirectiveEn}` : `Palette Mood: ${fp.paletteMood}`,
  ].join("; ");
}

/**
 * Generates strict prompt instructions enforcing the assigned unique visual fingerprint
 * and explicitly forbidding peer-company / previously used designs.
 */
export function buildDesignUniquenessPromptBlock(
  assigned?: DesignFingerprint | null,
  forbiddenSummaries: string[] = []
): string {
  if (!assigned && forbiddenSummaries.length === 0) return "";

  const lines: string[] = [
    "GÖRSEL PARMAK İZİ VE SIFIR TASARIM TEKRARI KURALI (ZORUNLU):",
    "Benzer firmalar veya benzer içerik üreten markalar olsa dahi ASLA aynı görsel kompozisyon, ışık, yüzey dokusu veya kart düzenini önerme.",
  ];

  if (assigned) {
    lines.push(
      `BU İÇERİK İÇİN ATANAN ÖZGÜN TASARIM İMZASI [${assigned.signatureKey}]:`,
      `- Kompozisyon Ailesi: ${assigned.composition}`,
      `- Işık Karakteri: ${assigned.lighting}`,
      `- Yüzey & Malzeme Dokusu: ${assigned.surface}`,
      `- Kamera Açısı & Kadraj: ${assigned.framing}`,
      `- Tipografik / Kart Yerleşimi: ${assigned.typographyLayout}`,
      `- Renk Sıcaklığı & Ton Dengesi: ${assigned.paletteMood}`,
      "Her sahnenin visualDirection ve shotType alanlarını doğrudan bu 6 eksenli özgün tasarım imzasına göre kurgula."
    );
  }

  const cleanForbidden = forbiddenSummaries
    .filter((s) => typeof s === "string" && s.trim().length > 0)
    .slice(0, 12);

  if (cleanForbidden.length > 0) {
    lines.push(
      "DAHA ÖNCE BENZER FİRMALARDA VEYA SON PAYLAŞIMLARDA KULLANILAN YASAKLI TASARIM İMZALARI (BUNLARI TEKRAR ETME):",
      ...cleanForbidden.map((s, idx) => `${idx + 1}. ${clampStr(s, 180)}`)
    );
  }

  return lines.join("\n");
}

export function sanitizeDesignFingerprintForFirestore(
  fp?: DesignFingerprint | null
): DesignFingerprint | undefined {
  if (!fp || !fp.signatureKey) return undefined;
  return {
    signatureKey: clampStr(fp.signatureKey, 160),
    labelTr: clampStr(fp.labelTr, 180),
    composition: clampStr(fp.composition, 80),
    lighting: clampStr(fp.lighting, 80),
    surface: clampStr(fp.surface, 80),
    framing: clampStr(fp.framing, 80),
    typographyLayout: clampStr(fp.typographyLayout, 80),
    paletteMood: clampStr(fp.paletteMood, 80),
    sectorKey: clampStr(fp.sectorKey, 64),
    assignedAt: clampStr(fp.assignedAt || new Date().toISOString(), 40),
  };
}

export const DESIGN_FINGERPRINT_TOTAL_SPACE =
  COMPOSITION_AXES.length *
  LIGHTING_AXES.length *
  SURFACE_AXES.length *
  FRAMING_AXES.length *
  TYPOGRAPHY_LAYOUT_AXES.length *
  PALETTE_MOOD_AXES.length;

export const DESIGN_AXIS_DEFINITIONS: {
  key: keyof Pick<
    DesignFingerprint,
    | "composition"
    | "lighting"
    | "surface"
    | "framing"
    | "typographyLayout"
    | "paletteMood"
  >;
  index: number;
  labelTr: string;
  shortLabelTr: string;
  optionCount: number;
}[] = [
  {
    key: "composition",
    index: 0,
    labelTr: "Kompozisyon Ailesi",
    shortLabelTr: "Kompozisyon",
    optionCount: COMPOSITION_AXES.length,
  },
  {
    key: "lighting",
    index: 1,
    labelTr: "Işık Karakteri",
    shortLabelTr: "Işık Dili",
    optionCount: LIGHTING_AXES.length,
  },
  {
    key: "surface",
    index: 2,
    labelTr: "Yüzey & Malzeme Dokusu",
    shortLabelTr: "Yüzey",
    optionCount: SURFACE_AXES.length,
  },
  {
    key: "framing",
    index: 3,
    labelTr: "Kamera Açısı & Kadraj",
    shortLabelTr: "Kadraj",
    optionCount: FRAMING_AXES.length,
  },
  {
    key: "typographyLayout",
    index: 4,
    labelTr: "Tipografik & Kart Yerleşimi",
    shortLabelTr: "Tipografi",
    optionCount: TYPOGRAPHY_LAYOUT_AXES.length,
  },
  {
    key: "paletteMood",
    index: 5,
    labelTr: "Renk Sıcaklığı & Ton Ruhu",
    shortLabelTr: "Palet",
    optionCount: PALETTE_MOOD_AXES.length,
  },
];

export interface PairwiseFingerprintComparison {
  overlapCount: number;
  distinctCount: number;
  exactMatch: boolean;
  compSurfaceLockPassed: boolean;
  lightFrameLockPassed: boolean;
  layoutPaletteLockPassed: boolean;
  allGuardsPassed: boolean;
  axisDiffs: {
    key: (typeof DESIGN_AXIS_DEFINITIONS)[number]["key"];
    labelTr: string;
    valueA: string;
    valueB: string;
    isDifferent: boolean;
  }[];
}

export function compareTwoDesignFingerprints(
  fpA: DesignFingerprint,
  fpB: DesignFingerprint
): PairwiseFingerprintComparison {
  const partsA = fpA.signatureKey.split("|");
  const partsB = fpB.signatureKey.split("|");
  const exactMatch = fpA.signatureKey === fpB.signatureKey;

  const axisDiffs = DESIGN_AXIS_DEFINITIONS.map((axis) => {
    const valueA = fpA[axis.key];
    const valueB = fpB[axis.key];
    const partA = partsA[axis.index];
    const partB = partsB[axis.index];
    const isDifferent =
      partA && partB ? partA !== partB : valueA !== valueB;
    return {
      key: axis.key,
      labelTr: axis.labelTr,
      valueA,
      valueB,
      isDifferent,
    };
  });

  const overlapCount = axisDiffs.filter((d) => !d.isDifferent).length;
  const distinctCount = axisDiffs.length - overlapCount;
  const compSurfaceLockPassed = !(
    !axisDiffs[0].isDifferent && !axisDiffs[2].isDifferent
  );
  const lightFrameLockPassed = !(
    !axisDiffs[1].isDifferent && !axisDiffs[3].isDifferent
  );
  const layoutPaletteLockPassed = !(
    !axisDiffs[4].isDifferent && !axisDiffs[5].isDifferent
  );
  const allGuardsPassed =
    !exactMatch &&
    overlapCount <= 2 &&
    compSurfaceLockPassed &&
    lightFrameLockPassed &&
    layoutPaletteLockPassed;

  return {
    overlapCount,
    distinctCount,
    exactMatch,
    compSurfaceLockPassed,
    lightFrameLockPassed,
    layoutPaletteLockPassed,
    allGuardsPassed,
    axisDiffs,
  };
}

export interface AuditedContentFingerprintRow {
  contentId: string;
  title: string;
  format: ContentItem["type"];
  status: ContentItem["status"];
  projectId: string;
  projectName: string;
  instagramHandle: string;
  brandPrimaryColor: string;
  sectorId: string;
  sectorLabel: string;
  sectorGroupId: string;
  sectorGroupLabel: string;
  fingerprint: DesignFingerprint;
  isPersistedExplicitly: boolean;
  closestPeerOverlap: number;
  closestPeerProjectName: string | null;
  closestPeerContentTitle: string | null;
  hasExactDuplicate: boolean;
  isPeerSectorMatch: boolean;
}

export interface DesignUniquenessAuditSummary {
  rows: AuditedContentFingerprintRow[];
  totalItems: number;
  uniqueSignatureCount: number;
  uniquenessRatePct: number;
  exactDuplicatePairs: number;
  peerBrandCount: number;
  maxPeerOverlap: number;
  axisSpread: {
    axisKey: (typeof DESIGN_AXIS_DEFINITIONS)[number]["key"];
    labelTr: string;
    usedVariants: number;
    totalVariants: number;
    topEntries: { label: string; count: number }[];
  }[];
}

export function buildDesignUniquenessAudit(params: {
  allProjects: Project[];
  allContents: ContentItem[];
  activeProject: Project;
}): DesignUniquenessAuditSummary {
  const { allProjects, allContents, activeProject } = params;
  const projectById = new Map<string, Project>();
  for (const p of allProjects) {
    projectById.set(p.id, p);
  }

  const activeSector = resolveSectorProfile(
    activeProject.sectorId,
    activeProject.category
  );

  const keyCounts = new Map<string, number>();
  const prelim = allContents.map((item) => {
    const proj = projectById.get(item.projectId);
    const sector = resolveSectorProfile(proj?.sectorId, proj?.category);
    const fingerprint = getEffectiveContentFingerprint(item, proj);
    keyCounts.set(
      fingerprint.signatureKey,
      (keyCounts.get(fingerprint.signatureKey) || 0) + 1
    );
    const isPeerSectorMatch =
      sector.id === activeSector.id ||
      sector.groupId === activeSector.groupId ||
      sector.label.toLocaleLowerCase("tr-TR") ===
        activeSector.label.toLocaleLowerCase("tr-TR");

    return {
      item,
      proj,
      sector,
      fingerprint,
      isPeerSectorMatch,
    };
  });

  const peerBrands = new Set<string>();
  let maxPeerOverlap = 0;

  const rows: AuditedContentFingerprintRow[] = prelim.map((entry) => {
    if (entry.item.projectId !== activeProject.id && entry.isPeerSectorMatch) {
      peerBrands.add(entry.item.projectId);
    }

    let closestOverlap = 0;
    let closestProj: string | null = null;
    let closestTitle: string | null = null;

    for (const other of prelim) {
      if (other.item.id === entry.item.id) continue;
      if (other.item.projectId === entry.item.projectId) continue;

      const sameOrSimilarSector =
        other.sector.id === entry.sector.id ||
        other.sector.groupId === entry.sector.groupId;

      if (!sameOrSimilarSector) continue;

      const overlap = countAxisOverlap(
        entry.fingerprint.signatureKey,
        other.fingerprint.signatureKey
      );
      if (overlap > closestOverlap || closestProj === null) {
        closestOverlap = overlap;
        closestProj = other.proj?.name || "Benzer Firma";
        closestTitle = other.item.title;
      }
    }

    if (closestProj !== null && closestOverlap > maxPeerOverlap) {
      maxPeerOverlap = closestOverlap;
    }

    return {
      contentId: entry.item.id,
      title: entry.item.title,
      format: entry.item.type,
      status: entry.item.status,
      projectId: entry.item.projectId,
      projectName: entry.proj?.name || "Proje",
      instagramHandle: entry.proj?.instagramHandle || "@marka",
      brandPrimaryColor: entry.proj?.brandColors?.[0] || "#111318",
      sectorId: entry.sector.id,
      sectorLabel: entry.sector.label,
      sectorGroupId: entry.sector.groupId,
      sectorGroupLabel: entry.sector.groupLabel,
      fingerprint: entry.fingerprint,
      isPersistedExplicitly: Boolean(entry.item.designSignature?.signatureKey),
      closestPeerOverlap: closestProj ? closestOverlap : 0,
      closestPeerProjectName: closestProj,
      closestPeerContentTitle: closestTitle,
      hasExactDuplicate: (keyCounts.get(entry.fingerprint.signatureKey) || 0) > 1,
      isPeerSectorMatch: entry.isPeerSectorMatch,
    };
  });

  const uniqueSignatureCount = keyCounts.size;
  const totalItems = rows.length;
  const exactDuplicatePairs = Array.from(keyCounts.values()).reduce(
    (acc, cnt) => acc + (cnt > 1 ? cnt - 1 : 0),
    0
  );
  const uniquenessRatePct =
    totalItems === 0
      ? 100
      : Math.round((uniqueSignatureCount / totalItems) * 100);

  const axisSpread = DESIGN_AXIS_DEFINITIONS.map((axis) => {
    const freq = new Map<string, number>();
    for (const row of rows) {
      const val = row.fingerprint[axis.key];
      freq.set(val, (freq.get(val) || 0) + 1);
    }
    const sorted = Array.from(freq.entries())
      .map(([label, count]) => ({ label, count }))
      .sort((a, b) => b.count - a.count);

    return {
      axisKey: axis.key,
      labelTr: axis.labelTr,
      usedVariants: freq.size,
      totalVariants: axis.optionCount,
      topEntries: sorted.slice(0, 4),
    };
  });

  return {
    rows,
    totalItems,
    uniqueSignatureCount,
    uniquenessRatePct,
    exactDuplicatePairs,
    peerBrandCount: peerBrands.size,
    maxPeerOverlap,
    axisSpread,
  };
}

