export type PricingTab = "shifa" | "mansouraSaadah";

export type ConfigBranch = {
  id: string;
  name: string;
  englishName: string;
  phone: string;
  whatsappPhone: string;
  hours: string;
  friday: string;
  mapUrl: string;
};

export type ConfigPlan = {
  id: string;
  name: string;
  eyebrow: string;
  price: string;
  period: string;
  benefits: string[];
  freeDays: string;
  freezeDays: string;
  featured?: boolean;
  badge?: string;
};

export type ConfigCampaign = {
  label: string;
  tabLabel: string;
  whatsappPhone: string;
  contacts: string;
  plans: ConfigPlan[];
  alert?: string;
};

export type SiteConfig = {
  version: 1;
  hero: {
    badge: string;
    headline: string;
    accent: string;
    subheadline: string;
    ctaLabel: string;
  };
  exclusiveBanner: {
    enabled: boolean;
    badge: string;
    kicker: string;
    title: string;
    note: string;
    branchesText: string;
    ctaLabel: string;
  };
  pricingSection: {
    eyebrow: string;
    headline: string;
    accent: string;
    subheadline: string;
    planCtaLabel: string;
    modalTitle: string;
  };
  branches: ConfigBranch[];
  campaigns: Record<PricingTab, ConfigCampaign>;
};

export const SITE_CONFIG_STORAGE_KEY = "my-health-gym:site-config:v2";
export const SITE_CONFIG_UPDATED_EVENT = "my-health-gym:site-config-updated";

const plan = (
  id: string,
  name: string,
  eyebrow: string,
  price: string,
  period: string,
  benefits: string[],
  freeDays = "0",
  freezeDays = "0",
  extra: Pick<ConfigPlan, "featured" | "badge"> = {},
): ConfigPlan => ({
  id,
  name,
  eyebrow,
  price,
  period,
  benefits,
  freeDays,
  freezeDays,
  ...extra,
});

const createUnifiedPlans = (prefix: string): ConfigPlan[] => [
  plan(
    `${prefix}-3-months`,
    "3 شهور",
    "بداية قوية",
    "850",
    "عضوية شاملة",
    ["دخول النادي", "المسابح والمرافق", "شامل جميع الأجهزة"],
  ),
  plan(
    `${prefix}-6-months`,
    "6 شهور",
    "التزام أقوى",
    "1200",
    "عضوية شاملة",
    ["دخول النادي", "المسابح والمرافق", "شامل جميع الأجهزة"],
    "0",
    "0",
    { featured: true, badge: "الأكثر طلباً" },
  ),
  plan(
    `${prefix}-1-year`,
    "سنة",
    "استمرارية ونتائج",
    "2000",
    "12 شهراً",
    ["وصول كامل طوال العام", "المسابح والمرافق", "أفضل توفير سنوي"],
    "0",
    "0",
    { badge: "القيمة الأفضل" },
  ),
];

export const defaultSiteConfig: SiteConfig = {
  version: 1,
  hero: {
    badge: "الوجهة الرياضية الأولى في الرياض",
    headline: "طريقك لحياة صحية",
    accent: "وليـاقة متكاملة.",
    subheadline:
      "كل ما تحتاجه لتبدأ وتستمر في رحلتك. تجهيزات احترافية، مرافق متكاملة، ومدربون معتمدون يساندونك في كل خطوة.",
    ctaLabel: "احجز باقتك الآن",
  },
  exclusiveBanner: {
    enabled: true,
    badge: "باقات عضوية مرنة",
    kicker: "مركز صحتي الرياضي | MY HEALTH",
    title: "أسعارنا متميزة.. ولياقتك تستحق الأفضل",
    note: "باقات اشتراك شاملة وموحدة في جميع فروعنا بأعلى تجهيز",
    branchesText: "متاحة في جميع الفروع: الشفاء • المنصورة • السعادة",
    ctaLabel: "احجز باقتك الآن",
  },
  pricingSection: {
    eyebrow: "باقات العضوية",
    headline: "اختر باقتك،",
    accent: " وابدأ بقوة.",
    subheadline: "باقات اشتراك موحدة في جميع فروعنا — اختر الفرع والباقة التي تناسب هدفك.",
    planCtaLabel: "احجز الباقة الآن عبر واتساب",
    modalTitle: "تأكيد الاشتراك وحجز الباقة",
  },
  branches: [
    {
      id: "mansoura",
      name: "فرع المنصورة",
      englishName: "Al Mansoura",
      phone: "0536903636",
      whatsappPhone: "0509284419",
      hours: "05:00 صباحاً – 03:00 صباحاً",
      friday: "الجمعة: 01:00 ظهراً – 12:00 منتصف الليل",
      mapUrl:
        "https://www.google.com/maps/search/?api=1&query=My+Health+Gym+Al+Mansoura+Riyadh",
    },
    {
      id: "saadah",
      name: "فرع السعادة",
      englishName: "Al Saadah",
      phone: "0552632207",
      whatsappPhone: "0552632207",
      hours: "05:30 صباحاً – 03:00 صباحاً",
      friday: "الجمعة: 02:00 ظهراً – 12:00 منتصف الليل",
      mapUrl:
        "https://www.google.com/maps/search/?api=1&query=My+Health+Gym+Al+Saadah+Riyadh",
    },
    {
      id: "shifa",
      name: "فرع الشفا",
      englishName: "Al Shifa",
      phone: "0552631967",
      whatsappPhone: "0534951220",
      hours: "06:00 صباحاً – 02:00 صباحاً",
      friday: "طوال أيام الأسبوع",
      mapUrl:
        "https://www.google.com/maps/search/?api=1&query=My+Health+Gym+Al+Shifa+Riyadh",
    },
  ],
  campaigns: {
    shifa: {
      label: "فرع الشفاء (شارع الخليل بن أحمد)",
      tabLabel: "فرع الشفاء",
      whatsappPhone: "0534951220",
      contacts: "فرع الشفاء (هاتف: 0534951220 / 0552631967 / 0534909220)",
      plans: createUnifiedPlans("shifa"),
    },
    mansouraSaadah: {
      label: "فرع المنصورة & فرع السعادة",
      tabLabel: "فرع المنصورة & فرع السعادة",
      whatsappPhone: "0509284419",
      contacts: "فرع المنصورة (0509284419) | فرع السعادة (0552632207)",
      plans: createUnifiedPlans("mansoura-saadah"),
    },
  },
};

const cloneDefaults = () =>
  JSON.parse(JSON.stringify(defaultSiteConfig)) as SiteConfig;

const pickString = (value: unknown, fallback: string) =>
  typeof value === "string" ? value : fallback;

function normalizePlan(
  input: Partial<ConfigPlan>,
  fallback: ConfigPlan,
): ConfigPlan {
  return {
    ...fallback,
    ...input,
    id: typeof input.id === "string" && input.id ? input.id : fallback.id,
    name: pickString(input.name, fallback.name),
    eyebrow: pickString(input.eyebrow, fallback.eyebrow),
    price: pickString(input.price, fallback.price),
    period: pickString(input.period, fallback.period),
    freeDays: pickString(input.freeDays, fallback.freeDays),
    freezeDays: pickString(input.freezeDays, fallback.freezeDays),
    badge: typeof input.badge === "string" ? input.badge : fallback.badge,
    benefits: Array.isArray(input.benefits)
      ? input.benefits.filter((b): b is string => typeof b === "string")
      : fallback.benefits,
  };
}

function normalizeBranch(
  input: Partial<ConfigBranch> | undefined,
  fallback: ConfigBranch,
): ConfigBranch {
  return {
    ...fallback,
    ...(input && typeof input === "object" ? input : {}),
    id: fallback.id,
    name: pickString(input?.name, fallback.name),
    englishName: pickString(input?.englishName, fallback.englishName),
    phone: pickString(input?.phone, fallback.phone),
    whatsappPhone: pickString(input?.whatsappPhone, fallback.whatsappPhone),
    hours: pickString(input?.hours, fallback.hours),
    friday: pickString(input?.friday, fallback.friday),
    mapUrl: pickString(input?.mapUrl, fallback.mapUrl),
  };
}

export function normalizeConfig(value: unknown): SiteConfig {
  const fallback = cloneDefaults();
  if (!value || typeof value !== "object") return fallback;
  const input = value as Partial<SiteConfig>;
  const branches = fallback.branches.map((branch) => {
    const stored = input.branches?.find(
      (candidate) => candidate?.id === branch.id,
    );
    return normalizeBranch(stored, branch);
  });
  const campaigns = { ...fallback.campaigns };

  for (const tab of ["shifa", "mansouraSaadah"] as PricingTab[]) {
    const stored = input.campaigns?.[tab];
    if (!stored) continue;
    const fallbackPlans = fallback.campaigns[tab].plans;
    const storedPlans = Array.isArray(stored.plans) ? stored.plans : [];
    campaigns[tab] = {
      ...fallback.campaigns[tab],
      ...stored,
      plans: storedPlans.length
        ? storedPlans.map((item, index) =>
            normalizePlan(item, fallbackPlans[index] ?? fallbackPlans[0]),
          )
        : fallbackPlans,
    };
  }

  return {
    version: 1,
    hero: {
      badge: pickString(input.hero?.badge, fallback.hero.badge),
      headline: pickString(input.hero?.headline, fallback.hero.headline),
      accent: pickString(input.hero?.accent, fallback.hero.accent),
      subheadline: pickString(input.hero?.subheadline, fallback.hero.subheadline),
      ctaLabel: pickString(input.hero?.ctaLabel, fallback.hero.ctaLabel),
    },
    exclusiveBanner: {
      enabled:
        typeof input.exclusiveBanner?.enabled === "boolean"
          ? input.exclusiveBanner.enabled
          : fallback.exclusiveBanner.enabled,
      badge: pickString(input.exclusiveBanner?.badge, fallback.exclusiveBanner.badge),
      kicker: pickString(input.exclusiveBanner?.kicker, fallback.exclusiveBanner.kicker),
      title: pickString(input.exclusiveBanner?.title, fallback.exclusiveBanner.title),
      note: pickString(input.exclusiveBanner?.note, fallback.exclusiveBanner.note),
      branchesText: pickString(
        input.exclusiveBanner?.branchesText,
        fallback.exclusiveBanner.branchesText,
      ),
      ctaLabel: pickString(
        input.exclusiveBanner?.ctaLabel,
        fallback.exclusiveBanner.ctaLabel,
      ),
    },
    pricingSection: {
      eyebrow: pickString(
        input.pricingSection?.eyebrow,
        fallback.pricingSection.eyebrow,
      ),
      headline: pickString(
        input.pricingSection?.headline,
        fallback.pricingSection.headline,
      ),
      accent: pickString(
        input.pricingSection?.accent,
        fallback.pricingSection.accent,
      ),
      subheadline: pickString(
        input.pricingSection?.subheadline,
        fallback.pricingSection.subheadline,
      ),
      planCtaLabel: pickString(
        input.pricingSection?.planCtaLabel,
        fallback.pricingSection.planCtaLabel,
      ),
      modalTitle: pickString(
        input.pricingSection?.modalTitle,
        fallback.pricingSection.modalTitle,
      ),
    },
    branches,
    campaigns,
  };
}

export function loadSiteConfig(): SiteConfig {
  if (typeof window === "undefined") return cloneDefaults();
  try {
    const stored = window.localStorage.getItem(SITE_CONFIG_STORAGE_KEY);
    return stored ? normalizeConfig(JSON.parse(stored)) : cloneDefaults();
  } catch {
    return cloneDefaults();
  }
}

export function saveSiteConfig(config: SiteConfig) {
  const normalized = normalizeConfig(config);
  window.localStorage.setItem(
    SITE_CONFIG_STORAGE_KEY,
    JSON.stringify(normalized),
  );
  window.dispatchEvent(new CustomEvent(SITE_CONFIG_UPDATED_EVENT));
  return normalized;
}

export function resetSiteConfig() {
  const defaults = cloneDefaults();
  saveSiteConfig(defaults);
  return defaults;
}

const SITE_CONFIG_ENDPOINT = "/api/site-config";

export async function fetchKvSiteConfig(): Promise<{
  configured: boolean;
  config: SiteConfig | null;
}> {
  if (typeof window === "undefined") {
    return { configured: false, config: null };
  }
  try {
    const res = await fetch(SITE_CONFIG_ENDPOINT, {
      method: "GET",
      headers: { Accept: "application/json" },
      cache: "no-store",
    });
    const contentType = res.headers.get("content-type") ?? "";
    if (!res.ok || !contentType.includes("application/json")) {
      return { configured: false, config: null };
    }
    const payload = (await res.json()) as {
      ok?: boolean;
      configured?: boolean;
      config?: unknown;
    };
    return {
      configured: Boolean(payload.configured),
      config: payload.config ? normalizeConfig(payload.config) : null,
    };
  } catch {
    return { configured: false, config: null };
  }
}

export async function verifyAdminPinOnServer(
  pin: string,
): Promise<{ available: boolean; valid: boolean }> {
  try {
    const res = await fetch(SITE_CONFIG_ENDPOINT, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ pin }),
    });
    const contentType = res.headers.get("content-type") ?? "";
    if (!contentType.includes("application/json")) {
      return { available: false, valid: false };
    }
    return { available: true, valid: res.ok };
  } catch {
    return { available: false, valid: false };
  }
}

export async function saveKvSiteConfig(
  config: SiteConfig,
  pin: string,
): Promise<{ saved: boolean; reason?: string }> {
  const normalized = normalizeConfig(config);
  try {
    const res = await fetch(SITE_CONFIG_ENDPOINT, {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
        "x-admin-pin": pin,
      },
      body: JSON.stringify({ config: normalized }),
    });
    const contentType = res.headers.get("content-type") ?? "";
    if (!contentType.includes("application/json")) {
      return { saved: false, reason: "ENDPOINT_UNAVAILABLE" };
    }
    const payload = (await res.json()) as { ok?: boolean; error?: string };
    if (!res.ok || !payload.ok) {
      return { saved: false, reason: payload.error ?? `HTTP_${res.status}` };
    }
    return { saved: true };
  } catch {
    return { saved: false, reason: "NETWORK_ERROR" };
  }
}
