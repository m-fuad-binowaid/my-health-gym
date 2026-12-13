import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { User } from "@supabase/supabase-js";
import {
  AlertCircle,
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  Building2,
  Check,
  ChevronLeft,
  Cloud,
  Copy,
  Database,
  Download,
  Edit3,
  ExternalLink,
  Eye,
  EyeOff,
  Filter,
  Layers,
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
  Search,
  ShieldCheck,
  Sparkles,
  Trash2,
  Upload,
  X,
} from "lucide-react";

import {
  defaultSiteConfig,
  fetchRemoteSiteConfig,
  loadSiteConfig,
  normalizeConfig,
  resetSiteConfig,
  saveSiteConfig,
  syncSiteConfigToSupabase,
  type ConfigBranch,
  type ConfigPlan,
  type PricingTab,
  type SiteConfig,
} from "./siteConfig";
import {
  isSupabaseConfigured,
  supabase,
  type Item,
  type NewItem,
} from "./lib/supabase";
import "./admin.css";

type AdminSection = "packages" | "appearance" | "branches" | "cloud";

type AdminNotice = {
  tone: "success" | "error" | "info";
  message: string;
} | null;

const SCHEMA_SQL_SNIPPET = `-- تشغيل هذا الكود في Supabase Dashboard -> SQL Editor
CREATE TABLE IF NOT EXISTS public.site_settings (
  id TEXT PRIMARY KEY,
  config JSONB NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);
ALTER TABLE public.site_settings ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Allow public read site_settings" ON public.site_settings FOR SELECT TO public USING (true);
CREATE POLICY "Allow authenticated write site_settings" ON public.site_settings FOR ALL TO authenticated USING (true) WITH CHECK (true);`;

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
// 1. Supabase Authentication Screen
// ============================================================================
function SupabaseAuthLock({
  onAuthenticated,
}: {
  onAuthenticated: (user: User) => void;
}) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [isSignUp, setIsSignUp] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    setMessage(null);

    if (!email.trim() || !password) {
      setError("يرجى إدخال البريد الإلكتروني وكلمة المرور.");
      return;
    }

    if (!isSupabaseConfigured()) {
      setError("إعدادات Supabase غير مكتملة في ملف البيئة (.env).");
      return;
    }

    setLoading(true);

    try {
      if (isSignUp) {
        const { data, error: signUpError } = await supabase.auth.signUp({
          email: email.trim(),
          password,
        });
        if (signUpError) throw signUpError;

        if (data.user) {
          if (data.session) {
            onAuthenticated(data.user);
          } else {
            setMessage(
              "تم إنشاء الحساب! تحقق من بريدك الإلكتروني لتأكيد التسجيل قبل الدخول.",
            );
          }
        }
      } else {
        const { data, error: signInError } =
          await supabase.auth.signInWithPassword({
            email: email.trim(),
            password,
          });
        if (signInError) throw signInError;
        if (data.user) onAuthenticated(data.user);
      }
    } catch (err: unknown) {
      const errorMessage =
        err instanceof Error
          ? err.message === "Invalid login credentials"
            ? "البريد الإلكتروني أو كلمة المرور غير صحيحة."
            : err.message === "User already registered"
              ? "هذا البريد مسجل بالفعل. يمكنك تسجيل الدخول مباشرة."
              : err.message
          : "حدث خطأ أثناء تسجيل الدخول.";
      setError(errorMessage);
    } finally {
      setLoading(false);
    }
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
          سجّل الدخول لإدارة الأسعار، الباقات، البانر الترويجي، وأرقام التواصل
          والفروع بسهولة.
        </p>

        <form onSubmit={handleSubmit} className="admin-auth-form">
          <label className="admin-auth-label">
            <span>البريد الإلكتروني</span>
            <input
              data-testid="input-admin-email"
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="admin@myhealthsa.com"
              dir="ltr"
            />
          </label>

          <label className="admin-auth-label">
            <span>كلمة المرور</span>
            <div className="admin-auth-password-wrap">
              <input
                data-testid="input-admin-password"
                type={showPassword ? "text" : "password"}
                required
                autoComplete={isSignUp ? "new-password" : "current-password"}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                dir="ltr"
              />
              <button
                type="button"
                data-testid="button-toggle-password"
                className="admin-eye-button"
                onClick={() => setShowPassword((visible) => !visible)}
                aria-label={
                  showPassword ? "إخفاء كلمة المرور" : "إظهار كلمة المرور"
                }
              >
                {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>
          </label>

          {error && (
            <div className="admin-field-error" role="alert">
              <AlertCircle size={16} />
              <span>{error}</span>
            </div>
          )}

          {message && (
            <div className="admin-field-success" role="status">
              <Check size={16} />
              <span>{message}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            data-testid="button-submit-auth"
            className="admin-primary-button admin-lock-submit"
          >
            {loading ? (
              <>
                <RefreshCw size={17} className="admin-spin" />
                جاري التحقق...
              </>
            ) : isSignUp ? (
              <>
                إنشاء حساب مسؤول جديد
                <ChevronLeft size={18} />
              </>
            ) : (
              <>
                دخول إلى لوحة التحكم
                <ChevronLeft size={18} />
              </>
            )}
          </button>

          <div className="admin-auth-switch">
            <button
              type="button"
              className="admin-text-link"
              onClick={() => {
                setIsSignUp((prev) => !prev);
                setError(null);
                setMessage(null);
              }}
            >
              {isSignUp
                ? "لديك حساب بالفعل؟ تسجيل الدخول"
                : "أول مرة تستخدم اللوحة؟ إنشاء حساب جديد"}
            </button>
          </div>
        </form>

        <div className="admin-lock-footer">
          <span className="admin-lock-hint">
            <ShieldCheck size={14} />
            حماية عبر Supabase Auth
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
// 3. Supabase Live Items CRUD Component
// ============================================================================
function SupabaseItemsManager({
  setNotice,
}: {
  setNotice: (n: AdminNotice) => void;
}) {
  const [items, setItems] = useState<Item[]>([]);
  const [loading, setLoading] = useState(true);
  const [tableMissing, setTableMissing] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState<
    "all" | "active" | "inactive"
  >("all");

  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<Item | null>(null);
  const [deletingItem, setDeletingItem] = useState<Item | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const [newItem, setNewItem] = useState<NewItem>({
    title: "",
    price: 850,
    category: "shifa",
    image: "",
    active: true,
  });

  const loadItems = useCallback(async () => {
    setLoading(true);
    setTableMissing(false);
    try {
      const { data, error } = await supabase
        .from("items")
        .select("*")
        .order("created_at", { ascending: false });

      if (error) {
        if (error.code === "PGRST205" || error.message.includes("public.items")) {
          setTableMissing(true);
          setItems([]);
          return;
        }
        throw error;
      }
      setItems(data || []);
    } catch (err: unknown) {
      setNotice({
        tone: "error",
        message:
          err instanceof Error
            ? err.message
            : "فشل تحميل البيانات من Supabase.",
      });
    } finally {
      setLoading(false);
    }
  }, [setNotice]);

  useEffect(() => {
    loadItems();
  }, [loadItems]);

  const handleAddItem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newItem.title.trim() || newItem.price <= 0) {
      setNotice({
        tone: "error",
        message: "يرجى إدخال عنوان وسعر صالح للباقة.",
      });
      return;
    }

    setSubmitting(true);
    try {
      const { error } = await supabase.from("items").insert([
        {
          title: newItem.title.trim(),
          price: Number(newItem.price),
          category: newItem.category,
          image: newItem.image?.trim() || "",
          active: newItem.active ?? true,
        },
      ]);

      if (error) throw error;

      setNotice({
        tone: "success",
        message: `تمت إضافة باقة "${newItem.title}" في Supabase بنجاح.`,
      });
      setIsAddModalOpen(false);
      setNewItem({
        title: "",
        price: 850,
        category: "shifa",
        image: "",
        active: true,
      });
      loadItems();
    } catch (err: unknown) {
      setNotice({
        tone: "error",
        message:
          err instanceof Error ? err.message : "حدث خطأ أثناء إضافة العنصر.",
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleUpdateItem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingItem) return;

    setSubmitting(true);
    try {
      const { error } = await supabase
        .from("items")
        .update({
          title: editingItem.title.trim(),
          price: Number(editingItem.price),
          category: editingItem.category,
          image: editingItem.image?.trim() || "",
          active: editingItem.active,
        })
        .eq("id", editingItem.id);

      if (error) throw error;

      setNotice({
        tone: "success",
        message: `تم تحديث "${editingItem.title}" بنجاح.`,
      });
      setEditingItem(null);
      loadItems();
    } catch (err: unknown) {
      setNotice({
        tone: "error",
        message: err instanceof Error ? err.message : "حدث خطأ أثناء التحديث.",
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteItem = async () => {
    if (!deletingItem) return;
    setSubmitting(true);

    try {
      const { error } = await supabase
        .from("items")
        .delete()
        .eq("id", deletingItem.id);
      if (error) throw error;

      setNotice({
        tone: "success",
        message: `تم حذف "${deletingItem.title}" بنجاح.`,
      });
      setDeletingItem(null);
      loadItems();
    } catch (err: unknown) {
      setNotice({
        tone: "error",
        message: err instanceof Error ? err.message : "حدث خطأ أثناء الحذف.",
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleActive = async (item: Item) => {
    const updatedStatus = !item.active;
    setItems((prev) =>
      prev.map((i) => (i.id === item.id ? { ...i, active: updatedStatus } : i)),
    );

    try {
      const { error } = await supabase
        .from("items")
        .update({ active: updatedStatus })
        .eq("id", item.id);
      if (error) throw error;
      setNotice({
        tone: "success",
        message: `تم ${updatedStatus ? "تفعيل" : "تعطيل"} "${item.title}".`,
      });
    } catch (err: unknown) {
      setItems((prev) =>
        prev.map((i) => (i.id === item.id ? { ...i, active: item.active } : i)),
      );
      setNotice({
        tone: "error",
        message:
          err instanceof Error ? err.message : "فشل تعديل حالة الباقة.",
      });
    }
  };

  const filteredItems = useMemo(() => {
    return items.filter((item) => {
      const matchesSearch = item.title
        .toLowerCase()
        .includes(searchQuery.toLowerCase());
      const matchesCategory =
        categoryFilter === "all" ||
        item.category.toLowerCase() === categoryFilter.toLowerCase();
      const matchesStatus =
        statusFilter === "all"
          ? true
          : statusFilter === "active"
            ? item.active
            : !item.active;
      return matchesSearch && matchesCategory && matchesStatus;
    });
  }, [items, searchQuery, categoryFilter, statusFilter]);

  const categories = useMemo(
    () => Array.from(new Set(items.map((i) => i.category))),
    [items],
  );

  if (tableMissing) {
    return (
      <div className="admin-empty-callout">
        <Database size={28} />
        <div>
          <h4>جدول الباقات المباشر (`public.items`) غير مُنشأ بعد في Supabase</h4>
          <p>
            يعمل الموقع حالياً بالباقات والإعدادات الأساسية بنجاح. إذا أردت
            إدارة جدول باقات منفصل في قاعدة البيانات، نفّذ ملف{" "}
            <code>supabase/schema.sql</code> في Supabase SQL Editor ثم اضغط تحديث.
          </p>
          <button
            type="button"
            className="admin-secondary-button"
            onClick={loadItems}
          >
            <RefreshCw size={15} />
            إعادة التحقق
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="admin-supabase-manager">
      <div className="admin-toolbar">
        <div className="admin-toolbar-search">
          <Search size={17} />
          <input
            type="text"
            placeholder="بحث عن باقة..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
          {searchQuery && (
            <button
              type="button"
              className="admin-clear-search"
              onClick={() => setSearchQuery("")}
            >
              <X size={14} />
            </button>
          )}
        </div>

        <div className="admin-toolbar-filters">
          <div className="admin-select-wrapper">
            <Filter size={15} />
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              aria-label="تصفية حسب الفئة"
            >
              <option value="all">جميع الفئات</option>
              <option value="shifa">فرع الشفاء</option>
              <option value="mansouraSaadah">المنصورة والسعادة</option>
              {categories
                .filter((c) => c !== "shifa" && c !== "mansouraSaadah")
                .map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
            </select>
          </div>

          <div className="admin-select-wrapper">
            <select
              value={statusFilter}
              onChange={(e) =>
                setStatusFilter(e.target.value as "all" | "active" | "inactive")
              }
              aria-label="تصفية حسب الحالة"
            >
              <option value="all">كل الحالات</option>
              <option value="active">النشطة فقط</option>
              <option value="inactive">المعطلة فقط</option>
            </select>
          </div>

          <button
            type="button"
            className="admin-secondary-button"
            onClick={loadItems}
          >
            <RefreshCw size={15} className={loading ? "admin-spin" : ""} />
            تحديث
          </button>

          <button
            type="button"
            data-testid="button-open-add-item"
            className="admin-primary-button"
            onClick={() => setIsAddModalOpen(true)}
          >
            <Plus size={16} />
            إضافة باقة
          </button>
        </div>
      </div>

      <div className="admin-table-container">
        {loading ? (
          <div className="admin-table-empty">
            <RefreshCw size={26} className="admin-spin" />
            <p>جاري تحميل الباقات من Supabase...</p>
          </div>
        ) : filteredItems.length === 0 ? (
          <div className="admin-table-empty">
            <Layers size={34} />
            <p>لا توجد عناصر مسجلة مطابقة للتصفية الحالية.</p>
          </div>
        ) : (
          <table className="admin-items-table">
            <thead>
              <tr>
                <th>العنوان</th>
                <th>الفئة</th>
                <th>السعر</th>
                <th>الحالة</th>
                <th>الإجراءات</th>
              </tr>
            </thead>
            <tbody>
              {filteredItems.map((item) => (
                <tr key={item.id} className={!item.active ? "row-inactive" : ""}>
                  <td className="cell-title">
                    <strong>{item.title}</strong>
                  </td>
                  <td>
                    <span className="admin-category-badge">
                      {item.category === "shifa"
                        ? "فرع الشفاء"
                        : item.category === "mansouraSaadah"
                          ? "المنصورة والسعادة"
                          : item.category}
                    </span>
                  </td>
                  <td className="cell-price">
                    <strong>{item.price}</strong>
                    <small> ر.س</small>
                  </td>
                  <td>
                    <button
                      type="button"
                      className={`admin-status-pill ${item.active ? "active" : "inactive"}`}
                      onClick={() => handleToggleActive(item)}
                    >
                      <span className="admin-status-dot" />
                      {item.active ? "نشط" : "معطل"}
                    </button>
                  </td>
                  <td className="cell-actions">
                    <button
                      type="button"
                      className="admin-action-btn edit"
                      onClick={() => setEditingItem({ ...item })}
                    >
                      <Edit3 size={14} />
                      تعديل
                    </button>
                    <button
                      type="button"
                      className="admin-action-btn delete"
                      onClick={() => setDeletingItem(item)}
                    >
                      <Trash2 size={14} />
                      حذف
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {isAddModalOpen && (
        <div
          className="admin-modal-backdrop"
          onClick={() => setIsAddModalOpen(false)}
        >
          <div
            className="admin-modal-card"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="admin-modal-header">
              <h3>
                <Plus size={18} />
                إضافة باقة في Supabase
              </h3>
              <button
                type="button"
                className="admin-mini-btn"
                onClick={() => setIsAddModalOpen(false)}
              >
                <X size={16} />
              </button>
            </div>
            <form onSubmit={handleAddItem} className="admin-modal-form">
              <Field
                label="اسم الباقة"
                value={newItem.title}
                onChange={(val) => setNewItem({ ...newItem, title: val })}
                placeholder="مثال: 6 شهور"
                testId="input-new-item-title"
              />
              <div className="admin-settings-grid">
                <Field
                  label="السعر"
                  value={String(newItem.price)}
                  onChange={(val) =>
                    setNewItem({ ...newItem, price: Number(val) || 0 })
                  }
                  inputMode="numeric"
                  type="number"
                  suffix="ر.س"
                  dir="ltr"
                  testId="input-new-item-price"
                />
                <label className="admin-field">
                  <span className="admin-field-label">الفئة</span>
                  <select
                    value={newItem.category}
                    onChange={(e) =>
                      setNewItem({ ...newItem, category: e.target.value })
                    }
                    className="admin-select"
                  >
                    <option value="shifa">فرع الشفاء (shifa)</option>
                    <option value="mansouraSaadah">
                      المنصورة والسعادة (mansouraSaadah)
                    </option>
                    <option value="general">عام لجميع الفروع</option>
                  </select>
                </label>
              </div>
              <div className="admin-modal-toggle">
                <Toggle
                  checked={Boolean(newItem.active)}
                  onChange={(checked) =>
                    setNewItem({ ...newItem, active: checked })
                  }
                  label="تفعيل الباقة فوراً"
                  testId="toggle-new-item-active"
                />
              </div>
              <div className="admin-modal-footer">
                <button
                  type="button"
                  className="admin-secondary-button"
                  onClick={() => setIsAddModalOpen(false)}
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="admin-primary-button"
                >
                  {submitting ? "جاري الحفظ..." : "حفظ الباقة"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {editingItem && (
        <div
          className="admin-modal-backdrop"
          onClick={() => setEditingItem(null)}
        >
          <div
            className="admin-modal-card"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="admin-modal-header">
              <h3>
                <Edit3 size={18} />
                تعديل: {editingItem.title}
              </h3>
              <button
                type="button"
                className="admin-mini-btn"
                onClick={() => setEditingItem(null)}
              >
                <X size={16} />
              </button>
            </div>
            <form onSubmit={handleUpdateItem} className="admin-modal-form">
              <Field
                label="اسم الباقة"
                value={editingItem.title}
                onChange={(val) =>
                  setEditingItem({ ...editingItem, title: val })
                }
                testId="input-edit-item-title"
              />
              <div className="admin-settings-grid">
                <Field
                  label="السعر"
                  value={String(editingItem.price)}
                  onChange={(val) =>
                    setEditingItem({
                      ...editingItem,
                      price: Number(val) || 0,
                    })
                  }
                  inputMode="numeric"
                  type="number"
                  suffix="ر.س"
                  dir="ltr"
                  testId="input-edit-item-price"
                />
                <label className="admin-field">
                  <span className="admin-field-label">الفئة</span>
                  <select
                    value={editingItem.category}
                    onChange={(e) =>
                      setEditingItem({
                        ...editingItem,
                        category: e.target.value,
                      })
                    }
                    className="admin-select"
                  >
                    <option value="shifa">فرع الشفاء (shifa)</option>
                    <option value="mansouraSaadah">
                      المنصورة والسعادة (mansouraSaadah)
                    </option>
                    <option value="general">عام لجميع الفروع</option>
                  </select>
                </label>
              </div>
              <div className="admin-modal-toggle">
                <Toggle
                  checked={editingItem.active}
                  onChange={(checked) =>
                    setEditingItem({ ...editingItem, active: checked })
                  }
                  label="الباقة مفعلة في الموقع"
                  testId="toggle-edit-item-active"
                />
              </div>
              <div className="admin-modal-footer">
                <button
                  type="button"
                  className="admin-secondary-button"
                  onClick={() => setEditingItem(null)}
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="admin-primary-button"
                >
                  {submitting ? "جاري التحديث..." : "حفظ التعديلات"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {deletingItem && (
        <div
          className="admin-modal-backdrop"
          onClick={() => setDeletingItem(null)}
        >
          <div
            className="admin-modal-card admin-modal-danger"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="admin-modal-header">
              <h3>
                <AlertCircle size={18} />
                تأكيد حذف الباقة
              </h3>
              <button
                type="button"
                className="admin-mini-btn"
                onClick={() => setDeletingItem(null)}
              >
                <X size={16} />
              </button>
            </div>
            <div className="admin-modal-body">
              <p>
                هل أنت متأكد من حذف <strong>"{deletingItem.title}"</strong> من
                Supabase؟
              </p>
            </div>
            <div className="admin-modal-footer">
              <button
                type="button"
                className="admin-secondary-button"
                onClick={() => setDeletingItem(null)}
              >
                إلغاء
              </button>
              <button
                type="button"
                disabled={submitting}
                className="admin-danger-button-solid"
                onClick={handleDeleteItem}
              >
                {submitting ? "جاري الحذف..." : "نعم، احذف الباقة"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// ============================================================================
// 4. Main Admin Dashboard
// ============================================================================
function AdminDashboard({
  user,
  onSignOut,
}: {
  user: User;
  onSignOut: () => void;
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
  const [cloudSynced, setCloudSynced] = useState<boolean | null>(null);
  const [confirmResetOpen, setConfirmResetOpen] = useState(false);
  const [notice, setNotice] = useState<AdminNotice>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    let cancelled = false;
    fetchRemoteSiteConfig().then((remote) => {
      if (cancelled) return;
      if (remote) {
        const serialized = JSON.stringify(remote);
        setDraft(remote);
        setSavedSnapshot(serialized);
        saveSiteConfig(remote);
        setCloudSynced(true);
      } else {
        setCloudSynced(false);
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

    const cloudResult = await syncSiteConfigToSupabase(normalized);
    setSaving(false);

    if (cloudResult.synced) {
      setCloudSynced(true);
      setNotice({
        tone: "success",
        message: "تم حفظ التعديلات ونشرها محلياً وسحابياً عبر Supabase بنجاح!",
      });
    } else {
      setNotice({
        tone: "success",
        message:
          "تم حفظ التعديلات وتطبيقها على الموقع فوراً! (ملاحظة: المزامنة السحابية تتطلب تفعيل جدول site_settings في تبويب قاعدة البيانات).",
      });
    }
  };

  const handleDiscard = () => {
    setDraft(JSON.parse(savedSnapshot) as SiteConfig);
    setNotice({
      tone: "info",
      message: "تم التراجع عن التعديلات غير المحفوظة.",
    });
  };

  const handleResetDefaults = async () => {
    const defaults = resetSiteConfig();
    setDraft(defaults);
    setSavedSnapshot(JSON.stringify(defaults));
    setConfirmResetOpen(false);
    await syncSiteConfigToSupabase(defaults);
    setNotice({
      tone: "success",
      message: "تمت استعادة الإعدادات الافتراضية للموقع بنجاح.",
    });
  };

  const handleExportConfig = () => {
    const blob = new Blob([JSON.stringify(draft, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `my-health-config-${new Date().toISOString().slice(0, 10)}.json`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const handleImportConfig = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = normalizeConfig(JSON.parse(String(reader.result)));
        setDraft(parsed);
        setNotice({
          tone: "info",
          message:
            "تم استيراد ملف الإعدادات بنجاح. راجع البيانات ثم اضغط حفظ ونشر.",
        });
      } catch {
        setNotice({
          tone: "error",
          message: "ملف JSON غير صالح. تأكد من صحة الملف.",
        });
      }
    };
    reader.readAsText(file);
    event.target.value = "";
  };

  const copySqlSnippet = async () => {
    try {
      await navigator.clipboard.writeText(SCHEMA_SQL_SNIPPET);
      setNotice({
        tone: "success",
        message: "تم نسخ كود SQL! الصقه في Supabase SQL Editor ثم اضغط Run.",
      });
    } catch {
      setNotice({
        tone: "error",
        message: "تعذّر النسخ التلقائي — يمكنك نسخ الكود من الصندوق يدوياً.",
      });
    }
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
    {
      id: "cloud",
      label: "السحابة والنسخ",
      description: "مزامنة Supabase، الاستيراد والتصدير",
      icon: Cloud,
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
            className={`admin-sync-badge ${cloudSynced ? "is-live" : ""}`}
            title={
              cloudSynced
                ? "متصل بقاعدة بيانات Supabase السحابية"
                : "الحفظ المحلي مفعّل"
            }
          >
            <span className="status-indicator-dot" />
            {cloudSynced ? "مزامنة سحابية" : "حفظ محلي"}
          </span>
        </div>

        <div className="admin-topbar-actions">
          <div className={`admin-save-state ${isDirty ? "is-dirty" : ""}`}>
            <span />
            {isDirty ? "تعديلات غير منشورة" : "كل التغييرات منشورة"}
          </div>

          <span className="admin-user-pill" dir="ltr">
            {user.email}
          </span>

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
            data-testid="button-signout-admin"
            className="admin-logout-button"
            onClick={onSignOut}
          >
            <LogOut size={15} />
            خروج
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
              وبدون تعقيد.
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

              {/* Branch Tab Selector */}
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

              {/* Live Preview Strip */}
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

              {/* Plan Cards */}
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

              {/* Add Plan & Optional Alert */}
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

              {/* Live Banner Preview */}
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

          {/* SECTION 4: CLOUD SYNC, BACKUP & SUPABASE ITEMS */}
          {activeSection === "cloud" && (
            <section className="admin-section">
              <div className="admin-section-heading">
                <div>
                  <span className="admin-kicker">CLOUD SYNC & BACKUP</span>
                  <h2>المزامنة السحابية والنسخ الاحتياطي</h2>
                  <p>
                    تصدير واستيراد نسخة من إعدادات الموقع، مزامنة الإعدادات مع
                    Supabase، وإدارة جدول الباقات المباشر.
                  </p>
                </div>
                <span className="admin-section-icon">
                  <Database size={22} />
                </span>
              </div>

              <div className="admin-settings-grid">
                <div className="admin-settings-card">
                  <div className="admin-card-heading">
                    <div>
                      <span className="admin-card-index">01</span>
                      <h3>تفعيل المزامنة السحابية للجميع</h3>
                    </div>
                  </div>
                  <p className="admin-card-copy">
                    عند تفعيل جدول <code>site_settings</code> في Supabase، أي
                    تعديل تحفظه في هذه اللوحة يظهر لجميع زوار الموقع على
                    الإنترنت مباشرة.
                  </p>
                  <div className="admin-cloud-actions">
                    <button
                      type="button"
                      className="admin-primary-button"
                      onClick={handleSaveAndPublish}
                      disabled={saving}
                    >
                      <Cloud size={15} />
                      {saving ? "جاري المزامنة..." : "مزامنة وحفظ الآن"}
                    </button>
                    <button
                      type="button"
                      className="admin-secondary-button"
                      onClick={copySqlSnippet}
                    >
                      <Copy size={15} />
                      نسخ كود SQL
                    </button>
                  </div>
                </div>

                <div className="admin-settings-card">
                  <div className="admin-card-heading">
                    <div>
                      <span className="admin-card-index">02</span>
                      <h3>النسخ الاحتياطي والاستعادة</h3>
                    </div>
                  </div>
                  <p className="admin-card-copy">
                    احفظ نسخة احتياطية من الأسعار والإعدادات بصيغة JSON أو
                    استعد الإعدادات الافتراضية للموقع.
                  </p>
                  <div className="admin-cloud-actions">
                    <button
                      type="button"
                      className="admin-secondary-button"
                      onClick={handleExportConfig}
                    >
                      <Download size={15} />
                      تصدير JSON
                    </button>
                    <button
                      type="button"
                      className="admin-secondary-button"
                      onClick={() => fileInputRef.current?.click()}
                    >
                      <Upload size={15} />
                      استيراد JSON
                    </button>
                    <button
                      type="button"
                      className="admin-danger-button"
                      onClick={() => setConfirmResetOpen(true)}
                    >
                      <RotateCcw size={14} />
                      استعادة الافتراضي
                    </button>
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="application/json"
                      hidden
                      onChange={handleImportConfig}
                    />
                  </div>
                </div>
              </div>

              <div className="admin-settings-card" style={{ marginTop: "18px" }}>
                <div className="admin-card-heading">
                  <div>
                    <span className="admin-card-index">03</span>
                    <h3>جدول الباقات المباشر (Supabase `items`)</h3>
                  </div>
                </div>
                <SupabaseItemsManager setNotice={setNotice} />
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
// 5. Root Export
// ============================================================================
export default function AdminApp() {
  const [user, setUser] = useState<User | null>(null);
  const [checkingAuth, setCheckingAuth] = useState(true);

  useEffect(() => {
    document.documentElement.lang = "ar";
    document.documentElement.dir = "rtl";

    if (!isSupabaseConfigured()) {
      setCheckingAuth(false);
      return undefined;
    }

    supabase.auth.getSession().then(({ data: { session } }) => {
      setUser(session?.user ?? null);
      setCheckingAuth(false);
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null);
    });

    return () => {
      subscription.unsubscribe();
    };
  }, []);

  const handleSignOut = async () => {
    try {
      await supabase.auth.signOut();
    } catch (err) {
      console.error("Signout error:", err);
    }
    setUser(null);
  };

  if (checkingAuth) {
    return (
      <main className="admin-lock-screen" dir="rtl">
        <div className="admin-lock-mark">
          <RefreshCw size={26} className="admin-spin" />
        </div>
        <p style={{ color: "#94a3b8", marginTop: "14px", fontSize: "13px" }}>
          جاري التحقق من جلسة الإدارة...
        </p>
      </main>
    );
  }

  return user ? (
    <AdminDashboard user={user} onSignOut={handleSignOut} />
  ) : (
    <SupabaseAuthLock
      onAuthenticated={(authenticatedUser) => setUser(authenticatedUser)}
    />
  );
}
