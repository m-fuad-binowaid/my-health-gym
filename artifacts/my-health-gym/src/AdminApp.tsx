import { useEffect, useState } from "react";
import {
  AlertCircle,
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  Building2,
  Check,
  ChevronLeft,
  ExternalLink,
  Eye,
  EyeOff,
  LayoutTemplate,
  LockKeyhole,
  LogOut,
  MapPin,
  MessageCircle,
  Package,
  Phone,
  Plus,
  RefreshCw,
  RotateCcw,
  Save,
  ShieldCheck,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";

import {
  defaultSiteConfig,
  fetchKvSiteConfig,
  loadSiteConfig,
  resetSiteConfig,
  saveKvSiteConfig,
  saveSiteConfig,
  verifyAdminPinOnServer,
  type ConfigBranch,
  type ConfigPlan,
  type PricingTab,
  type SiteConfig,
} from "./siteConfig";
import "./admin.css";

const ADMIN_PIN = "1234";
const ADMIN_SESSION_KEY = "my-health-gym:admin-unlocked";
const ADMIN_PIN_SESSION_KEY = "my-health-gym:admin-pin";

type AdminSection = "packages" | "appearance" | "branches";

type AdminNotice = {
  tone: "success" | "error" | "info";
  message: string;
} | null;

function cloneConfig(config: SiteConfig): SiteConfig {
  return JSON.parse(JSON.stringify(config)) as SiteConfig;
}

function normalizeDigits(value: string) {
  return value
    .replace(/[٠-٩]/g, (digit) => String(digit.charCodeAt(0) - 0x660))
    .replace(/[۰-۹]/g, (digit) => String(digit.charCodeAt(0) - 0x6f0))
    .replace(/\D/g, "");
}

function formatWhatsAppPreview(phone: string) {
  const digits = normalizeDigits(phone);
  if (!digits) return "";
  return `https://wa.me/966${digits.replace(/^0/, "")}`;
}

// ============================================================================
// Shared UI Primitives
// ============================================================================
function Field({
  label,
  value,
  onChange,
  type = "text",
  placeholder,
  inputMode,
  hint,
  suffix,
  multiline = false,
  testId,
  dir,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  type?: string;
  placeholder?: string;
  inputMode?: React.HTMLAttributes<HTMLInputElement>["inputMode"];
  hint?: string;
  suffix?: string;
  multiline?: boolean;
  testId?: string;
  dir?: "rtl" | "ltr";
}) {
  return (
    <label className="admin-field">
      <span className="admin-field-label">{label}</span>
      <div className={`admin-input-wrap ${suffix ? "has-suffix" : ""}`}>
        {multiline ? (
          <textarea
            data-testid={testId}
            value={value}
            placeholder={placeholder}
            dir={dir}
            onChange={(event) => onChange(event.target.value)}
          />
        ) : (
          <input
            data-testid={testId}
            type={type}
            value={value}
            placeholder={placeholder}
            inputMode={inputMode}
            dir={dir}
            onChange={(event) => onChange(event.target.value)}
          />
        )}
        {suffix && <span className="admin-input-suffix">{suffix}</span>}
      </div>
      {hint && <small className="admin-field-hint">{hint}</small>}
    </label>
  );
}

function Toggle({
  checked,
  onChange,
  label,
  description,
  testId,
}: {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label: string;
  description?: string;
  testId?: string;
}) {
  return (
    <label className="admin-toggle">
      <div className="admin-toggle-copy">
        <span>{label}</span>
        {description && <small>{description}</small>}
      </div>
      <input
        data-testid={testId}
        type="checkbox"
        checked={checked}
        onChange={(event) => onChange(event.target.checked)}
      />
      <span className="admin-toggle-track" aria-hidden="true">
        <span />
      </span>
    </label>
  );
}

// ============================================================================
// 1. Local PIN Lock Screen
// ============================================================================
function normalizePasswordInput(value: string) {
  return value
    .replace(/[٠-٩]/g, (digit) => String(digit.charCodeAt(0) - 0x660))
    .replace(/[۰-۹]/g, (digit) => String(digit.charCodeAt(0) - 0x6f0));
}

function PinLock({ onUnlock }: { onUnlock: (pin: string) => void }) {
  const [pin, setPin] = useState("");
  const [error, setError] = useState("");
  const [showPin, setShowPin] = useState(false);
  const [checking, setChecking] = useState(false);

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const cleanedPassword = normalizePasswordInput(pin).trim();
    if (!cleanedPassword) {
      setError("يرجى إدخال كلمة المرور.");
      return;
    }

    setChecking(true);
    const serverCheck = await verifyAdminPinOnServer(cleanedPassword);
    setChecking(false);

    if (serverCheck.available) {
      if (serverCheck.valid) {
        setError("");
        onUnlock(cleanedPassword);
        return;
      }
      setError("كلمة المرور غير صحيحة. حاول مرة أخرى.");
      setPin("");
      return;
    }

    if (cleanedPassword === ADMIN_PIN) {
      setError("");
      onUnlock(cleanedPassword);
      return;
    }

    setError("كلمة المرور غير صحيحة. حاول مرة أخرى.");
    setPin("");
  };

  return (
    <main className="admin-lock-screen" dir="rtl">
      <div className="admin-lock-glow admin-lock-glow-one" />
      <div className="admin-lock-glow admin-lock-glow-two" />
      <section className="admin-lock-card" aria-labelledby="admin-lock-title">
        <div className="admin-lock-header">
          <div className="admin-lock-mark">
            <LockKeyhole size={26} />
          </div>
          <div>
            <span className="admin-kicker">MY HEALTH / ADMIN PORTAL</span>
            <h1 id="admin-lock-title">لوحة تحكم الإدارة</h1>
          </div>
        </div>
        <p className="admin-lock-subtitle">
          أدخل كلمة المرور للوصول إلى تعديل الأسعار، أسماء الباقات والعروض،
          البانر الترويجي، وبيانات الفروع.
        </p>

        <form onSubmit={handleSubmit} className="admin-auth-form">
          <label className="admin-auth-label">
            <span>كلمة المرور</span>
            <div className="admin-auth-password-wrap">
              <input
                data-testid="input-admin-pin"
                type={showPin ? "text" : "password"}
                autoComplete="current-password"
                autoFocus
                value={pin}
                onChange={(e) => {
                  setPin(normalizePasswordInput(e.target.value));
                  if (error) setError("");
                }}
                placeholder="••••••••"
                dir="ltr"
              />
              <button
                type="button"
                data-testid="button-toggle-pin"
                className="admin-eye-button"
                onClick={() => setShowPin((visible) => !visible)}
                aria-label={showPin ? "إخفاء كلمة المرور" : "إظهار كلمة المرور"}
              >
                {showPin ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>
          </label>

          {error && (
            <div className="admin-field-error" role="alert">
              <AlertCircle size={16} />
              <span>{error}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={checking}
            data-testid="button-submit-pin"
            className="admin-primary-button admin-lock-submit"
          >
            {checking ? (
              <>
                <RefreshCw size={17} className="admin-spin" />
                جاري التحقق...
              </>
            ) : (
              <>
                دخول إلى لوحة التحكم
                <ChevronLeft size={18} />
              </>
            )}
          </button>
        </form>

        <div className="admin-lock-footer">
          <span className="admin-lock-hint">
            <ShieldCheck size={14} />
            دخول محمي بكلمة مرور الإدارة
          </span>
          <a href="/" className="admin-back-site-link">
            العودة للموقع
            <ExternalLink size={13} />
          </a>
        </div>
      </section>
    </main>
  );
}

// ============================================================================
// 2. Packages & Pricing Editor
// ============================================================================
function PlanEditorCard({
  plan,
  index,
  total,
  tab,
  onChange,
  onMove,
  onDelete,
  onSetFeatured,
}: {
  plan: ConfigPlan;
  index: number;
  total: number;
  tab: PricingTab;
  onChange: (patch: Partial<ConfigPlan>) => void;
  onMove: (direction: -1 | 1) => void;
  onDelete: () => void;
  onSetFeatured: (featured: boolean) => void;
}) {
  const updateBenefit = (benefitIndex: number, text: string) => {
    const next = [...plan.benefits];
    next[benefitIndex] = text;
    onChange({ benefits: next });
  };

  const addBenefit = () => {
    onChange({ benefits: [...plan.benefits, "ميزة جديدة"] });
  };

  const removeBenefit = (benefitIndex: number) => {
    onChange({
      benefits: plan.benefits.filter((_, i) => i !== benefitIndex),
    });
  };

  return (
    <article
      className={`admin-plan-card ${plan.featured ? "is-featured" : ""}`}
      data-testid={`card-plan-${plan.id}`}
    >
      <div className="admin-card-heading">
        <div className="admin-card-title-group">
          <span className="admin-card-index">0{index + 1}</span>
          <div>
            <h3>{plan.name || "باقة بدون اسم"}</h3>
            <div className="admin-card-submeta">
              <strong className="admin-card-price-pill">
                {plan.price || "0"} ر.س
              </strong>
              {plan.badge && (
                <span className="admin-card-badge-pill">{plan.badge}</span>
              )}
            </div>
          </div>
        </div>

        <div className="admin-card-controls">
          <button
            type="button"
            className="admin-mini-btn"
            disabled={index === 0}
            onClick={() => onMove(-1)}
            title="تحريك للأعلى"
            aria-label="تحريك للأعلى"
          >
            <ArrowUp size={14} />
          </button>
          <button
            type="button"
            className="admin-mini-btn"
            disabled={index === total - 1}
            onClick={() => onMove(1)}
            title="تحريك للأسفل"
            aria-label="تحريك للأسفل"
          >
            <ArrowDown size={14} />
          </button>
          <button
            type="button"
            data-testid={`button-delete-plan-${plan.id}`}
            className="admin-danger-button"
            disabled={total <= 1}
            onClick={onDelete}
            title={total <= 1 ? "يجب بقاء باقة واحدة على الأقل" : "حذف الباقة"}
            aria-label={`حذف ${plan.name || "الباقة"}`}
          >
            <Trash2 size={14} />
            حذف
          </button>
        </div>
      </div>

      <div className="admin-plan-fields">
        <Field
          label="اسم الباقة / العرض"
          value={plan.name}
          onChange={(value) => onChange({ name: value })}
          placeholder="مثال: 6 شهور"
          testId={`input-plan-name-${plan.id}`}
        />
        <Field
          label="السعر"
          value={plan.price}
          onChange={(value) =>
            onChange({ price: normalizeDigits(value).slice(0, 5) })
          }
          inputMode="numeric"
          suffix="ر.س"
          placeholder="1200"
          dir="ltr"
          testId={`input-plan-price-${plan.id}`}
        />
        <Field
          label="العنوان الفرعي أعلى البطاقة"
          value={plan.eyebrow}
          onChange={(value) => onChange({ eyebrow: value })}
          placeholder="مثال: التزام أقوى"
          testId={`input-plan-eyebrow-${plan.id}`}
        />
        <Field
          label="الوصف بجانب السعر"
          value={plan.period}
          onChange={(value) => onChange({ period: value })}
          placeholder="مثال: عضوية شاملة"
          testId={`input-plan-period-${plan.id}`}
        />
        <Field
          label="نص الشارة العلوية (اختياري)"
          value={plan.badge ?? ""}
          onChange={(value) =>
            onChange({ badge: value.trim() ? value : undefined })
          }
          placeholder="مثال: الأكثر طلباً أو القيمة الأفضل"
          testId={`input-plan-badge-${plan.id}`}
        />
        <div className="admin-plan-featured-box">
          <Toggle
            checked={Boolean(plan.featured)}
            onChange={onSetFeatured}
            label="الباقة الرئيسية المميزة"
            description="تظهر بإطار ذهبي بارز وتُختار تلقائياً في زر البانر"
            testId={`toggle-plan-featured-${tab}-${plan.id}`}
          />
        </div>
      </div>

      <div className="admin-benefits-editor">
        <div className="admin-benefits-header">
          <span>المميزات الظاهرة في البطاقة ({plan.benefits.length})</span>
          <button
            type="button"
            className="admin-quiet-button"
            onClick={addBenefit}
          >
            <Plus size={14} />
            إضافة ميزة
          </button>
        </div>

        <div className="admin-benefits-list">
          {plan.benefits.map((benefit, benefitIndex) => (
            <div key={benefitIndex} className="admin-benefit-row">
              <span className="admin-benefit-check" aria-hidden="true">
                <Check size={13} />
              </span>
              <input
                type="text"
                value={benefit}
                onChange={(e) => updateBenefit(benefitIndex, e.target.value)}
                placeholder="اكتب ميزة الباقة..."
                aria-label={`ميزة رقم ${benefitIndex + 1}`}
              />
              <button
                type="button"
                className="admin-mini-btn danger"
                onClick={() => removeBenefit(benefitIndex)}
                aria-label="حذف الميزة"
                title="حذف الميزة"
              >
                <X size={14} />
              </button>
            </div>
          ))}
        </div>
      </div>
    </article>
  );
}

// ============================================================================
// 3. Main Admin Dashboard
// ============================================================================
function AdminDashboard({
  adminPin,
  onLock,
}: {
  adminPin: string;
  onLock: () => void;
}) {
  const [draft, setDraft] = useState<SiteConfig>(() => loadSiteConfig());
  const [savedSnapshot, setSavedSnapshot] = useState(() =>
    JSON.stringify(loadSiteConfig()),
  );
  const [activeSection, setActiveSection] = useState<AdminSection>("packages");
  const [activeTab, setActiveTab] = useState<PricingTab>("shifa");
  const [activeBranchId, setActiveBranchId] = useState(
    () => loadSiteConfig().branches[0]?.id ?? "mansoura",
  );
  const [showLivePreview, setShowLivePreview] = useState(true);
  const [saving, setSaving] = useState(false);
  const [kvStatus, setKvStatus] = useState<"checking" | "connected" | "local">(
    "checking",
  );
  const [confirmResetOpen, setConfirmResetOpen] = useState(false);
  const [notice, setNotice] = useState<AdminNotice>(null);

  useEffect(() => {
    let cancelled = false;
    fetchKvSiteConfig().then(({ configured, config }) => {
      if (cancelled) return;
      if (configured) {
        setKvStatus("connected");
        if (config) {
          const serialized = JSON.stringify(config);
          setDraft(config);
          setSavedSnapshot(serialized);
          saveSiteConfig(config);
        }
      } else {
        setKvStatus("local");
      }
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const isDirty = JSON.stringify(draft) !== savedSnapshot;
  const activeBranch =
    draft.branches.find((b) => b.id === activeBranchId) ?? draft.branches[0];
  const activeCampaign = draft.campaigns[activeTab];
  const featuredPlan =
    activeCampaign.plans.find((p) => p.featured) ?? activeCampaign.plans[0];

  const updateDraft = (updater: (current: SiteConfig) => SiteConfig) => {
    setDraft((current) => updater(current));
    setNotice(null);
  };

  const updatePlan = (planId: string, patch: Partial<ConfigPlan>) => {
    updateDraft((current) => ({
      ...current,
      campaigns: {
        ...current.campaigns,
        [activeTab]: {
          ...current.campaigns[activeTab],
          plans: current.campaigns[activeTab].plans.map((p) =>
            p.id === planId ? { ...p, ...patch } : p,
          ),
        },
      },
    }));
  };

  const movePlan = (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= activeCampaign.plans.length) return;
    updateDraft((current) => {
      const next = [...current.campaigns[activeTab].plans];
      [next[index], next[target]] = [next[target], next[index]];
      return {
        ...current,
        campaigns: {
          ...current.campaigns,
          [activeTab]: {
            ...current.campaigns[activeTab],
            plans: next,
          },
        },
      };
    });
  };

  const setFeaturedPlan = (planId: string, featured: boolean) => {
    updateDraft((current) => ({
      ...current,
      campaigns: {
        ...current.campaigns,
        [activeTab]: {
          ...current.campaigns[activeTab],
          plans: current.campaigns[activeTab].plans.map((p) => ({
            ...p,
            featured: p.id === planId ? featured : featured ? false : p.featured,
          })),
        },
      },
    }));
  };

  const addPlan = () => {
    const newId = `${activeTab}-${Date.now().toString().slice(-5)}`;
    updateDraft((current) => ({
      ...current,
      campaigns: {
        ...current.campaigns,
        [activeTab]: {
          ...current.campaigns[activeTab],
          plans: [
            ...current.campaigns[activeTab].plans,
            {
              id: newId,
              name: "باقة جديدة",
              eyebrow: "عضوية مرنة",
              price: "850",
              period: "عضوية شاملة",
              benefits: ["دخول النادي", "المسابح والمرافق", "شامل جميع الأجهزة"],
              freeDays: "0",
              freezeDays: "0",
            },
          ],
        },
      },
    }));
  };

  const deletePlan = (planId: string) => {
    if (activeCampaign.plans.length <= 1) return;
    updateDraft((current) => ({
      ...current,
      campaigns: {
        ...current.campaigns,
        [activeTab]: {
          ...current.campaigns[activeTab],
          plans: current.campaigns[activeTab].plans.filter(
            (p) => p.id !== planId,
          ),
        },
      },
    }));
  };

  const unifyPlansAcrossBranches = () => {
    const sourcePlans = activeCampaign.plans;
    const otherTab: PricingTab =
      activeTab === "shifa" ? "mansouraSaadah" : "shifa";
    const prefix = otherTab === "shifa" ? "shifa" : "mansoura-saadah";
    const clonedPlans = sourcePlans.map((p, idx) => ({
      ...cloneConfig({ ...defaultSiteConfig }).campaigns[otherTab].plans[0],
      ...p,
      benefits: [...p.benefits],
      id: `${prefix}-plan-${idx + 1}-${Date.now().toString().slice(-3)}`,
    }));

    updateDraft((current) => ({
      ...current,
      campaigns: {
        ...current.campaigns,
        [otherTab]: {
          ...current.campaigns[otherTab],
          plans: clonedPlans,
          alert: current.campaigns[activeTab].alert,
        },
      },
    }));

    setNotice({
      tone: "info",
      message:
        "تم نسخ الباقات والأسعار إلى جميع الفروع! اضغط «حفظ ونشر التعديلات» لتطبيقها على الموقع.",
    });
  };

  const updateBranch = (patch: Partial<ConfigBranch>) => {
    updateDraft((current) => ({
      ...current,
      branches: current.branches.map((branch) =>
        branch.id === activeBranch.id ? { ...branch, ...patch } : branch,
      ),
    }));
  };

  const handleSaveAndPublish = async () => {
    setSaving(true);
    const normalized = saveSiteConfig(draft);
    setDraft(normalized);
    setSavedSnapshot(JSON.stringify(normalized));

    const kvResult = await saveKvSiteConfig(normalized, adminPin);
    setSaving(false);

    if (kvResult.saved) {
      setKvStatus("connected");
      setNotice({
        tone: "success",
        message:
          "تم حفظ التعديلات ونشرها لجميع الزوار عبر Cloudflare KV بنجاح!",
      });
      return;
    }

    if (kvResult.reason === "UNAUTHORIZED") {
      setNotice({
        tone: "error",
        message:
          "تم الحفظ محلياً فقط، لكن رمز PIN غير مطابق للرمز المضبوط في Cloudflare (ADMIN_PIN). اقفل اللوحة وأعد الدخول.",
      });
      return;
    }

    if (kvResult.reason === "KV_NOT_BOUND") {
      setKvStatus("local");
      setNotice({
        tone: "info",
        message:
          "تم الحفظ في متصفحك فقط لأن ربط KV (SITE_CONFIG_KV) غير مضاف بعد في إعدادات Cloudflare Pages.",
      });
      return;
    }

    setNotice({
      tone: "success",
      message: "تم حفظ التعديلات محلياً بنجاح!",
    });
  };

  const handleDiscard = () => {
    setDraft(JSON.parse(savedSnapshot) as SiteConfig);
    setNotice({
      tone: "info",
      message: "تم التراجع عن التعديلات غير المحفوظة.",
    });
  };

  const handleResetDefaults = async () => {
    setSaving(true);
    const defaults = resetSiteConfig();
    setDraft(defaults);
    setSavedSnapshot(JSON.stringify(defaults));
    setConfirmResetOpen(false);
    const kvResult = await saveKvSiteConfig(defaults, adminPin);
    setSaving(false);
    setNotice({
      tone: "success",
      message: kvResult.saved
        ? "تمت استعادة الإعدادات الافتراضية وتحديثها لجميع الزوار في Cloudflare KV."
        : "تمت استعادة الإعدادات الافتراضية محلياً بنجاح.",
    });
  };

  const navItems: {
    id: AdminSection;
    label: string;
    description: string;
    icon: typeof Package;
  }[] = [
    {
      id: "packages",
      label: "الباقات والأسعار",
      description: "الأسعار، أسماء العروض، الشارات والمميزات",
      icon: Package,
    },
    {
      id: "appearance",
      label: "البانر والواجهة",
      description: "البانر الترويجي، عنوان الهيرو وزر الحجز",
      icon: LayoutTemplate,
    },
    {
      id: "branches",
      label: "الفروع والواتساب",
      description: "أرقام الهاتف، الواتساب، المواعيد والخرائط",
      icon: Building2,
    },
  ];

  return (
    <div className="admin-shell" dir="rtl">
      {/* Topbar */}
      <header className="admin-topbar">
        <div className="admin-brand-lockup">
          <span className="admin-brand-mark">MH</span>
          <div>
            <strong>مركز صحتي الرياضي</strong>
            <small>ADMIN DASHBOARD</small>
          </div>
          <span
            className={`admin-sync-badge ${kvStatus === "connected" ? "is-live" : ""}`}
          >
            <span className="status-indicator-dot" />
            {kvStatus === "connected"
              ? "متصل بـ Cloudflare KV (عام للجميع)"
              : kvStatus === "checking"
                ? "جاري فحص Cloudflare KV..."
                : "حفظ محلي (KV غير مربوط)"}
          </span>
        </div>

        <div className="admin-topbar-actions">
          <div className={`admin-save-state ${isDirty ? "is-dirty" : ""}`}>
            <span />
            {isDirty ? "تعديلات غير منشورة" : "كل التغييرات محفوظة"}
          </div>

          <button
            type="button"
            className="admin-quiet-button"
            onClick={() => setConfirmResetOpen(true)}
          >
            <RotateCcw size={14} />
            استعادة الافتراضي
          </button>

          <a
            href="/"
            target="_blank"
            rel="noopener noreferrer"
            className="admin-quiet-button"
          >
            <ExternalLink size={14} />
            معاينة الموقع
          </a>

          <button
            type="button"
            data-testid="button-lock-admin"
            className="admin-logout-button"
            onClick={onLock}
          >
            <LogOut size={15} />
            قفل اللوحة
          </button>
        </div>
      </header>

      {/* Main Layout */}
      <div className="admin-layout">
        <aside className="admin-sidebar">
          <div className="admin-sidebar-intro">
            <span className="admin-kicker">MY HEALTH CONTROL</span>
            <h1>لوحة التحكم</h1>
            <p>
              عدّل الأسعار، أسماء الباقات، البانر، وبيانات الفروع من مكان واحد
              بسرعة وبساطة.
            </p>
          </div>

          <nav className="admin-nav" aria-label="أقسام لوحة التحكم">
            {navItems.map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  type="button"
                  className={activeSection === item.id ? "is-active" : ""}
                  onClick={() => setActiveSection(item.id)}
                >
                  <Icon size={18} />
                  <span className="admin-nav-copy">
                    <strong>{item.label}</strong>
                    <small>{item.description}</small>
                  </span>
                  <ChevronLeft size={16} />
                </button>
              );
            })}
          </nav>

          <div className="admin-sidebar-summary">
            <div>
              <span>الفروع</span>
              <strong>{draft.branches.length}</strong>
            </div>
            <div>
              <span>الباقات</span>
              <strong>{activeCampaign.plans.length}</strong>
            </div>
            <div>
              <span>المميزة</span>
              <strong>{featuredPlan?.price ?? "—"} ر.س</strong>
            </div>
          </div>
        </aside>

        <main className="admin-content">
          {notice && (
            <div className={`admin-notice ${notice.tone}`} role="status">
              {notice.tone === "success" ? (
                <Check size={17} />
              ) : (
                <AlertCircle size={17} />
              )}
              <span>{notice.message}</span>
              <button
                type="button"
                onClick={() => setNotice(null)}
                aria-label="إغلاق التنبيه"
              >
                <X size={15} />
              </button>
            </div>
          )}

          {/* SECTION 1: PACKAGES & PRICING */}
          {activeSection === "packages" && (
            <section className="admin-section">
              <div className="admin-section-heading">
                <div>
                  <span className="admin-kicker">PACKAGES & PRICING</span>
                  <h2>الباقات والأسعار</h2>
                  <p>
                    عدّل أسماء الباقات والعروض، الأسعار، الشارات، والمميزات لكل
                    باقة مع معاينة فورية.
                  </p>
                </div>
                <div className="admin-heading-actions">
                  <button
                    type="button"
                    className="admin-secondary-button"
                    onClick={() => setShowLivePreview((prev) => !prev)}
                  >
                    <Eye size={15} />
                    {showLivePreview ? "إخفاء المعاينة" : "معاينة البطاقات"}
                  </button>
                  <button
                    type="button"
                    className="admin-primary-button"
                    onClick={unifyPlansAcrossBranches}
                  >
                    <Sparkles size={15} />
                    توحيد الأسعار على كل الفروع
                  </button>
                </div>
              </div>

              <div className="admin-tab-row" role="tablist">
                {(["shifa", "mansouraSaadah"] as PricingTab[]).map((tab) => {
                  const campaign = draft.campaigns[tab];
                  return (
                    <button
                      key={tab}
                      type="button"
                      role="tab"
                      aria-selected={activeTab === tab}
                      className={activeTab === tab ? "is-active" : ""}
                      onClick={() => setActiveTab(tab)}
                    >
                      <span>{campaign.tabLabel}</span>
                      <small>{campaign.plans.length} باقات عضوية</small>
                    </button>
                  );
                })}
              </div>

              {showLivePreview && (
                <div className="admin-preview-shell">
                  <div className="admin-preview-label">
                    <span className="admin-live-label">
                      معاينة حية كما تظهر للزوار ({activeCampaign.tabLabel})
                    </span>
                  </div>
                  <div className="admin-preview-plans-grid">
                    {activeCampaign.plans.map((p, idx) => (
                      <div
                        key={p.id}
                        className={`admin-preview-plan ${p.featured ? "featured" : ""}`}
                      >
                        {p.badge && (
                          <span className="admin-preview-badge">
                            <Sparkles size={11} />
                            {p.badge}
                          </span>
                        )}
                        <div className="admin-preview-top">
                          <span>{p.eyebrow}</span>
                          <span>0{idx + 1}</span>
                        </div>
                        <h4>{p.name || "—"}</h4>
                        <div className="admin-preview-price">
                          <strong>{p.price || "0"}</strong>
                          <span>
                            ر.س
                            <small>{p.period}</small>
                          </span>
                        </div>
                        <ul>
                          {p.benefits.slice(0, 4).map((b, bi) => (
                            <li key={bi}>
                              <Check size={11} />
                              {b}
                            </li>
                          ))}
                        </ul>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="admin-plan-grid">
                {activeCampaign.plans.map((plan, index) => (
                  <PlanEditorCard
                    key={plan.id}
                    plan={plan}
                    index={index}
                    total={activeCampaign.plans.length}
                    tab={activeTab}
                    onChange={(patch) => updatePlan(plan.id, patch)}
                    onMove={(dir) => movePlan(index, dir)}
                    onDelete={() => deletePlan(plan.id)}
                    onSetFeatured={(featured) =>
                      setFeaturedPlan(plan.id, featured)
                    }
                  />
                ))}
              </div>

              <div className="admin-packages-footer">
                <button
                  type="button"
                  data-testid="button-add-plan"
                  className="admin-secondary-button"
                  onClick={addPlan}
                >
                  <Plus size={16} />
                  إضافة باقة جديدة
                </button>

                <div className="admin-alert-input-box">
                  <Field
                    label="ملاحظة أسفل الباقات (اختياري — اتركه فارغاً للإخفاء)"
                    value={activeCampaign.alert ?? ""}
                    onChange={(value) =>
                      updateDraft((cur) => ({
                        ...cur,
                        campaigns: {
                          ...cur.campaigns,
                          [activeTab]: {
                            ...cur.campaigns[activeTab],
                            alert: value.trim() ? value : undefined,
                          },
                        },
                      }))
                    }
                    placeholder="مثال: الأسعار شاملة الضريبة وجميع المرافق"
                  />
                </div>
              </div>
            </section>
          )}

          {/* SECTION 2: BANNER, HERO & HEADINGS */}
          {activeSection === "appearance" && (
            <section className="admin-section">
              <div className="admin-section-heading">
                <div>
                  <span className="admin-kicker">BANNER & HERO</span>
                  <h2>البانر الترويجي والواجهة الرئيسية</h2>
                  <p>
                    تحكم في نصوص البانر العلوي للباقات، عناوين الصفحة الرئيسية،
                    ونصوص أزرار الحجز.
                  </p>
                </div>
                <span className="admin-section-icon">
                  <LayoutTemplate size={22} />
                </span>
              </div>

              {draft.exclusiveBanner.enabled && (
                <div className="admin-preview-shell">
                  <div className="admin-preview-label">
                    <span className="admin-live-label">
                      معاينة حية للبانر الترويجي
                    </span>
                  </div>
                  <div className="admin-banner-preview">
                    <div className="admin-banner-preview-icon">
                      <Sparkles size={20} />
                    </div>
                    <div className="admin-banner-preview-copy">
                      <span>{draft.exclusiveBanner.kicker}</span>
                      <strong>{draft.exclusiveBanner.title}</strong>
                      <small>{draft.exclusiveBanner.note}</small>
                    </div>
                    <div className="admin-banner-preview-side">
                      <span className="admin-banner-preview-badge">
                        <Sparkles size={12} />
                        {draft.exclusiveBanner.badge}
                      </span>
                      <small>{draft.exclusiveBanner.branchesText}</small>
                      <span className="admin-banner-preview-btn">
                        {draft.exclusiveBanner.ctaLabel}
                        <ArrowLeft size={13} />
                      </span>
                    </div>
                  </div>
                </div>
              )}

              <div className="admin-settings-grid">
                <div className="admin-settings-card admin-settings-card-wide">
                  <div className="admin-card-heading">
                    <div>
                      <span className="admin-card-index">01</span>
                      <h3>البانر الترويجي للباقات</h3>
                    </div>
                    <Toggle
                      checked={draft.exclusiveBanner.enabled}
                      onChange={(checked) =>
                        updateDraft((cur) => ({
                          ...cur,
                          exclusiveBanner: {
                            ...cur.exclusiveBanner,
                            enabled: checked,
                          },
                        }))
                      }
                      label="إظهار البانر في الموقع"
                      testId="toggle-exclusive-banner"
                    />
                  </div>

                  <div className="admin-plan-fields">
                    <Field
                      label="الشارة العلوية الصغيرة"
                      value={draft.exclusiveBanner.badge}
                      onChange={(val) =>
                        updateDraft((cur) => ({
                          ...cur,
                          exclusiveBanner: {
                            ...cur.exclusiveBanner,
                            badge: val,
                          },
                        }))
                      }
                    />
                    <Field
                      label="العنوان الفرعي يميناً"
                      value={draft.exclusiveBanner.kicker}
                      onChange={(val) =>
                        updateDraft((cur) => ({
                          ...cur,
                          exclusiveBanner: {
                            ...cur.exclusiveBanner,
                            kicker: val,
                          },
                        }))
                      }
                    />
                    <Field
                      label="العنوان الرئيسي العريض"
                      value={draft.exclusiveBanner.title}
                      onChange={(val) =>
                        updateDraft((cur) => ({
                          ...cur,
                          exclusiveBanner: {
                            ...cur.exclusiveBanner,
                            title: val,
                          },
                        }))
                      }
                    />
                    <Field
                      label="الوصف السفلي"
                      value={draft.exclusiveBanner.note}
                      onChange={(val) =>
                        updateDraft((cur) => ({
                          ...cur,
                          exclusiveBanner: {
                            ...cur.exclusiveBanner,
                            note: val,
                          },
                        }))
                      }
                    />
                    <Field
                      label="نص الفروع بجانب الزر"
                      value={draft.exclusiveBanner.branchesText}
                      onChange={(val) =>
                        updateDraft((cur) => ({
                          ...cur,
                          exclusiveBanner: {
                            ...cur.exclusiveBanner,
                            branchesText: val,
                          },
                        }))
                      }
                    />
                    <Field
                      label="نص زر البانر"
                      value={draft.exclusiveBanner.ctaLabel}
                      onChange={(val) =>
                        updateDraft((cur) => ({
                          ...cur,
                          exclusiveBanner: {
                            ...cur.exclusiveBanner,
                            ctaLabel: val,
                          },
                        }))
                      }
                    />
                  </div>
                </div>

                <div className="admin-settings-card">
                  <div className="admin-card-heading">
                    <div>
                      <span className="admin-card-index">02</span>
                      <h3>واجهة الهيرو (أعلى الصفحة)</h3>
                    </div>
                  </div>
                  <div className="admin-form-stack">
                    <Field
                      label="شارة الهيرو العلوية"
                      value={draft.hero.badge}
                      onChange={(val) =>
                        updateDraft((cur) => ({
                          ...cur,
                          hero: { ...cur.hero, badge: val },
                        }))
                      }
                    />
                    <Field
                      label="العنوان الرئيسي"
                      value={draft.hero.headline}
                      onChange={(val) =>
                        updateDraft((cur) => ({
                          ...cur,
                          hero: { ...cur.hero, headline: val },
                        }))
                      }
                      testId="input-hero-headline"
                    />
                    <Field
                      label="التكملة المميزة (باللون الليموني)"
                      value={draft.hero.accent}
                      onChange={(val) =>
                        updateDraft((cur) => ({
                          ...cur,
                          hero: { ...cur.hero, accent: val },
                        }))
                      }
                      testId="input-hero-accent"
                    />
                    <Field
                      label="الوصف التعريفي"
                      value={draft.hero.subheadline}
                      multiline
                      onChange={(val) =>
                        updateDraft((cur) => ({
                          ...cur,
                          hero: { ...cur.hero, subheadline: val },
                        }))
                      }
                    />
                    <Field
                      label="نص زر الحجز الرئيسي"
                      value={draft.hero.ctaLabel}
                      onChange={(val) =>
                        updateDraft((cur) => ({
                          ...cur,
                          hero: { ...cur.hero, ctaLabel: val },
                        }))
                      }
                    />
                  </div>
                </div>

                <div className="admin-settings-card">
                  <div className="admin-card-heading">
                    <div>
                      <span className="admin-card-index">03</span>
                      <h3>عناوين قسم الباقات والنافذة المنبثقة</h3>
                    </div>
                  </div>
                  <div className="admin-form-stack">
                    <Field
                      label="عنوان القسم الصغير"
                      value={draft.pricingSection.eyebrow}
                      onChange={(val) =>
                        updateDraft((cur) => ({
                          ...cur,
                          pricingSection: {
                            ...cur.pricingSection,
                            eyebrow: val,
                          },
                        }))
                      }
                    />
                    <Field
                      label="العنوان الرئيسي"
                      value={draft.pricingSection.headline}
                      onChange={(val) =>
                        updateDraft((cur) => ({
                          ...cur,
                          pricingSection: {
                            ...cur.pricingSection,
                            headline: val,
                          },
                        }))
                      }
                    />
                    <Field
                      label="التكملة المميزة"
                      value={draft.pricingSection.accent}
                      onChange={(val) =>
                        updateDraft((cur) => ({
                          ...cur,
                          pricingSection: {
                            ...cur.pricingSection,
                            accent: val,
                          },
                        }))
                      }
                    />
                    <Field
                      label="وصف قسم الباقات"
                      value={draft.pricingSection.subheadline}
                      onChange={(val) =>
                        updateDraft((cur) => ({
                          ...cur,
                          pricingSection: {
                            ...cur.pricingSection,
                            subheadline: val,
                          },
                        }))
                      }
                    />
                    <Field
                      label="نص زر البطاقة"
                      value={draft.pricingSection.planCtaLabel}
                      onChange={(val) =>
                        updateDraft((cur) => ({
                          ...cur,
                          pricingSection: {
                            ...cur.pricingSection,
                            planCtaLabel: val,
                          },
                        }))
                      }
                    />
                    <Field
                      label="عنوان نافذة تأكيد الاشتراك"
                      value={draft.pricingSection.modalTitle}
                      onChange={(val) =>
                        updateDraft((cur) => ({
                          ...cur,
                          pricingSection: {
                            ...cur.pricingSection,
                            modalTitle: val,
                          },
                        }))
                      }
                    />
                  </div>
                </div>
              </div>
            </section>
          )}

          {/* SECTION 3: BRANCHES & WHATSAPP */}
          {activeSection === "branches" && (
            <section className="admin-section">
              <div className="admin-section-heading">
                <div>
                  <span className="admin-kicker">BRANCHES & CONTACTS</span>
                  <h2>الفروع وأرقام الواتساب</h2>
                  <p>
                    تعديل أرقام الاتصال، أرقام استقبال حجوزات الواتساب، أوقات
                    العمل، وروابط الخرائط لكل فرع.
                  </p>
                </div>
                <span className="admin-section-icon">
                  <Building2 size={22} />
                </span>
              </div>

              <div className="admin-branch-tabs" role="tablist">
                {draft.branches.map((b) => (
                  <button
                    key={b.id}
                    type="button"
                    role="tab"
                    aria-selected={activeBranch.id === b.id}
                    className={activeBranch.id === b.id ? "is-active" : ""}
                    onClick={() => setActiveBranchId(b.id)}
                  >
                    <span>{b.name}</span>
                    <small dir="ltr">{b.whatsappPhone}</small>
                  </button>
                ))}
              </div>

              <div className="admin-branch-editor">
                <div className="admin-branch-editor-heading">
                  <span className="admin-branch-avatar">
                    <MapPin size={20} />
                  </span>
                  <div>
                    <span className="admin-live-label">الفرع قيد التعديل</span>
                    <h3>
                      {activeBranch.name} ({activeBranch.englishName})
                    </h3>
                  </div>
                </div>

                <div className="admin-settings-grid">
                  <Field
                    label="اسم الفرع بالعربية"
                    value={activeBranch.name}
                    onChange={(val) => updateBranch({ name: val })}
                    testId="input-branch-name"
                  />
                  <Field
                    label="اسم الفرع بالإنجليزية"
                    value={activeBranch.englishName}
                    onChange={(val) => updateBranch({ englishName: val })}
                    dir="ltr"
                  />
                  <Field
                    label="رقم الهاتف للاتصال"
                    value={activeBranch.phone}
                    onChange={(val) =>
                      updateBranch({ phone: normalizeDigits(val).slice(0, 10) })
                    }
                    inputMode="numeric"
                    dir="ltr"
                    testId="input-branch-phone"
                  />
                  <Field
                    label="رقم الواتساب لاستقبال الحجوزات"
                    value={activeBranch.whatsappPhone}
                    onChange={(val) =>
                      updateBranch({
                        whatsappPhone: normalizeDigits(val).slice(0, 10),
                      })
                    }
                    inputMode="numeric"
                    dir="ltr"
                    hint={
                      activeBranch.whatsappPhone
                        ? `رابط التحويل: ${formatWhatsAppPreview(activeBranch.whatsappPhone)}`
                        : undefined
                    }
                    testId="input-branch-whatsapp"
                  />
                  <Field
                    label="ساعات العمل اليومية"
                    value={activeBranch.hours}
                    onChange={(val) => updateBranch({ hours: val })}
                    testId="input-branch-hours"
                  />
                  <Field
                    label="مواعيد يوم الجمعة"
                    value={activeBranch.friday}
                    onChange={(val) => updateBranch({ friday: val })}
                  />
                </div>

                <div style={{ marginTop: "14px" }}>
                  <Field
                    label="رابط الموقع على خرائط Google"
                    value={activeBranch.mapUrl}
                    onChange={(val) => updateBranch({ mapUrl: val })}
                    dir="ltr"
                  />
                </div>

                <div className="admin-branch-quicklinks">
                  {activeBranch.whatsappPhone && (
                    <a
                      href={formatWhatsAppPreview(activeBranch.whatsappPhone)}
                      target="_blank"
                      rel="noreferrer"
                      className="admin-quiet-button"
                    >
                      <MessageCircle size={14} />
                      اختبار رابط الواتساب
                    </a>
                  )}
                  {activeBranch.phone && (
                    <a
                      href={`tel:${activeBranch.phone}`}
                      className="admin-quiet-button"
                    >
                      <Phone size={14} />
                      اختبار رقم الاتصال
                    </a>
                  )}
                  {activeBranch.mapUrl && (
                    <a
                      href={activeBranch.mapUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="admin-quiet-button"
                    >
                      <MapPin size={14} />
                      فتح الخريطة
                    </a>
                  )}
                </div>
              </div>
            </section>
          )}
        </main>
      </div>

      {/* Sticky Save Bar */}
      {isDirty && (
        <div className="admin-savebar" dir="rtl">
          <div className="admin-savebar-copy">
            <Save size={18} />
            <div>
              <strong>لديك تعديلات غير منشورة!</strong>
              <span>اضغط حفظ ونشر لتطبيق الأسعار والنصوص الجديدة فوراً.</span>
            </div>
          </div>
          <div className="admin-savebar-actions">
            <button
              type="button"
              className="admin-secondary-button"
              onClick={handleDiscard}
            >
              <RotateCcw size={15} />
              تراجع
            </button>
            <button
              type="button"
              disabled={saving}
              data-testid="button-save-publish"
              className="admin-primary-button admin-publish-button"
              onClick={handleSaveAndPublish}
            >
              {saving ? (
                <>
                  <RefreshCw size={15} className="admin-spin" />
                  جاري النشر...
                </>
              ) : (
                <>
                  <Check size={16} />
                  حفظ ونشر التعديلات
                </>
              )}
            </button>
          </div>
        </div>
      )}

      {/* Confirm Reset Modal */}
      {confirmResetOpen && (
        <div
          className="admin-modal-backdrop"
          onClick={() => setConfirmResetOpen(false)}
        >
          <div
            className="admin-modal-card admin-modal-danger"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="admin-modal-header">
              <h3>
                <RotateCcw size={18} />
                تأكيد استعادة الإعدادات الافتراضية
              </h3>
              <button
                type="button"
                className="admin-mini-btn"
                onClick={() => setConfirmResetOpen(false)}
              >
                <X size={16} />
              </button>
            </div>
            <div className="admin-modal-body">
              <p>
                سيتم إرجاع جميع الأسعار، الباقات، البانر، والفروع إلى القيم
                الافتراضية الرسمية (850 / 1200 / 2000 ريال). هل تريد المتابعة؟
              </p>
            </div>
            <div className="admin-modal-footer">
              <button
                type="button"
                className="admin-secondary-button"
                onClick={() => setConfirmResetOpen(false)}
              >
                إلغاء
              </button>
              <button
                type="button"
                className="admin-danger-button-solid"
                onClick={handleResetDefaults}
              >
                نعم، استعادة الافتراضي
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// ============================================================================
// 4. Root Export
// ============================================================================
export default function AdminApp() {
  const [adminPin, setAdminPin] = useState<string | null>(() => {
    if (typeof window === "undefined") return null;
    if (window.sessionStorage.getItem(ADMIN_SESSION_KEY) !== "1") return null;
    return window.sessionStorage.getItem(ADMIN_PIN_SESSION_KEY) || ADMIN_PIN;
  });

  useEffect(() => {
    document.documentElement.lang = "ar";
    document.documentElement.dir = "rtl";
  }, []);

  const handleUnlock = (verifiedPin: string) => {
    window.sessionStorage.setItem(ADMIN_SESSION_KEY, "1");
    window.sessionStorage.setItem(ADMIN_PIN_SESSION_KEY, verifiedPin);
    setAdminPin(verifiedPin);
  };

  const handleLock = () => {
    window.sessionStorage.removeItem(ADMIN_SESSION_KEY);
    window.sessionStorage.removeItem(ADMIN_PIN_SESSION_KEY);
    setAdminPin(null);
  };

  return adminPin !== null ? (
    <AdminDashboard adminPin={adminPin} onLock={handleLock} />
  ) : (
    <PinLock onUnlock={handleUnlock} />
  );
}
