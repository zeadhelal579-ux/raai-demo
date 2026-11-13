import { useState } from "react";
import type { ReactNode } from "react";
import {
  Ban,
  Bell,
  ChevronDown,
  CircleCheck,
  Cog,
  FileText,
  Inbox,
  Search as SearchIcon,
  Trash2,
} from "lucide-react";
import {
  Badge,
  Button,
  Card,
  CheckboxRow,
  ConfirmDialog,
  DataTable,
  Dialog,
  DialogClose,
  DialogContent,
  DialogFooter,
  DialogTrigger,
  DrawerContent,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
  EmptyState,
  ErrorState,
  Field,
  Input,
  Kbd,
  PageHeader,
  Panel,
  PasswordInput,
  Popover,
  PopoverContent,
  PopoverTrigger,
  SearchInput,
  SegmentedControl,
  Select,
  Skeleton,
  SkeletonCard,
  SkeletonText,
  StatCard,
  StatusDot,
  Switch,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
  Textarea,
  Timeline,
  Tooltip,
  useToast,
} from "@raai/ui";
import {
  BarDistributionChart,
  DonutChart,
  HorizontalBars,
  LineTrendChart,
} from "@raai/ui/charts";

/**
 * `/__ui` — every primitive in every meaningful state, English and Arabic
 * side by side, on the real dark canvas (spec §5.7). Dev-only: the route
 * that mounts it exists only when `DEV_TOOLS_ENABLED` (dev server or the
 * explicit `e2e` build mode), so it never reaches a normal production bundle.
 * Rendered inside the app's own TooltipProvider / ToastProvider.
 */
export default function ComponentGallery() {
  return (
    <div className="min-h-screen bg-canvas p-6">
      <p
        role="heading"
        aria-level={2}
        className="mb-6 text-2xl font-semibold text-fg"
      >
        Component gallery (dev only)
      </p>
      <div className="grid grid-cols-1 gap-8 xl:grid-cols-2">
        <div
          dir="ltr"
          lang="en"
          className="flex flex-col gap-10 rounded-card border border-line p-6"
        >
          <h2 className="text-2xl font-semibold text-fg">English</h2>
          <GalleryBody lang="en" />
        </div>
        <div
          dir="rtl"
          lang="ar"
          className="flex flex-col gap-10 rounded-card border border-line p-6"
        >
          <h2 className="text-2xl font-semibold text-fg">العربية</h2>
          <GalleryBody lang="ar" />
        </div>
      </div>
    </div>
  );
}

const COPY = {
  en: {
    email: "Email",
    password: "Password",
    show: "Show password",
    hide: "Hide password",
    search: "Search cows",
    clear: "Clear search",
    notes: "Notes",
    species: "Species",
    agree: "I agree to the terms",
    notifications: "Enable notifications",
    farmName: "Farm name",
    farmNameError: "Farm name is required.",
    requiredLabel: "(required)",
    emptyTitle: "No farms yet",
    emptyBody: "Register your first farm to start monitoring your herd.",
    registerFarm: "Register farm",
    errorTitle: "Couldn't load cows",
    errorBody:
      "We couldn't reach the server. Check your connection and try again.",
    tryAgain: "Try again",
    name: "Cow",
    status: "Status",
    weight: "Weight",
    cow1: "Cow 1042",
    cow2: "Cow 1043",
    cow3: "Cow 1044",
    healthy: "Healthy",
    suspected: "Suspected",
    sick: "Sick",
    cancel: "Cancel",
    save: "Save changes",
    openDialog: "Open dialog",
    openDrawer: "Open drawer",
    openConfirm: "Revoke key…",
    dialogTitle: "Edit cow details",
    dialogBody: "Update the tag, breed and notes for this cow.",
    drawerTitle: "Cow 1042",
    drawerBody: "Profile summary and recent activity.",
    confirmTitle: "Revoke API key for edge-01?",
    confirmBody: "The edge device will stop syncing until you issue a new key.",
    confirmVerb: "Revoke key",
    menu: "Actions",
    menuOpen: "Open report",
    menuDownload: "Download PDF",
    menuDelete: "Delete",
    popover: "More info",
    popoverBody: "Weights come from the latest side-view capture.",
    tooltipTrigger: "Hover or focus me",
    tooltipBody: "Shown after 300 ms",
    toastInfo: "Info toast",
    toastSuccess: "Success toast",
    toastWarning: "Warning toast",
    toastDanger: "Error toast (stays until dismissed)",
    toastAction: "Toast with action",
    undo: "Undo",
    pageTitle: "Dashboard",
    pageDescription: "Herd health at a glance.",
    crumbHome: "Vet",
    crumbFarms: "Farms",
    crumbCurrent: "Al-Noor Farm",
    readOnly: "Read-only",
    kpiCows: "Cows on farm",
    kpiAlerts: "Active alerts",
    kpiLatency: "Latency",
    unit: "ms",
    missing: "No data",
    timeline1: "Alert raised: rapid weight drop",
    timeline2: "Vet confirmed condition",
    weightSeries: "Average weight",
    chartLabel:
      "Average weight over the last 7 days, rising from 452 to 460 kilograms",
    histLabel: "Weight distribution across the herd",
    histSeries: "Cows",
    weightBand: "Weight band (kg)",
    donutLabel: "Herd health: 96 healthy, 3 suspected, 1 sick",
    donutValue: "Cows",
    herd: "Herd",
    compareLabel: "Mean absolute error per experiment run, lower is better",
    maeLabel: "MAE (kg)",
    runLabel: "Run",
    showing: (a: number, b: number, c: number) => `Showing ${a}–${b} of ${c}`,
    previous: "Previous",
    next: "Next",
    rowsPerPage: "Rows per page",
    tabOne: "Overview",
    tabTwo: "Health history",
    tabOneBody: "Overview content.",
    tabTwoBody: "Health history content.",
    range: "Date range",
    day: "Day",
    week: "Week",
    month: "Month",
  },
  ar: {
    email: "البريد الإلكتروني",
    password: "كلمة المرور",
    show: "إظهار كلمة المرور",
    hide: "إخفاء كلمة المرور",
    search: "ابحث عن بقرة",
    clear: "مسح البحث",
    notes: "ملاحظات",
    species: "النوع",
    agree: "أوافق على الشروط",
    notifications: "تفعيل الإشعارات",
    farmName: "اسم المزرعة",
    farmNameError: "اسم المزرعة مطلوب.",
    requiredLabel: "(مطلوب)",
    emptyTitle: "لا توجد مزارع بعد",
    emptyBody: "سجّل أول مزرعة لبدء مراقبة قطيعك.",
    registerFarm: "تسجيل مزرعة",
    errorTitle: "تعذّر تحميل الأبقار",
    errorBody: "تعذّر الوصول إلى الخادم. تحقق من الاتصال وحاول مرة أخرى.",
    tryAgain: "حاول مرة أخرى",
    name: "البقرة",
    status: "الحالة",
    weight: "الوزن",
    cow1: "بقرة 1042",
    cow2: "بقرة 1043",
    cow3: "بقرة 1044",
    healthy: "سليمة",
    suspected: "مشتبه بها",
    sick: "مريضة",
    cancel: "إلغاء",
    save: "حفظ التغييرات",
    openDialog: "فتح نافذة",
    openDrawer: "فتح لوحة جانبية",
    openConfirm: "إلغاء المفتاح…",
    dialogTitle: "تعديل بيانات البقرة",
    dialogBody: "حدّث الرقم والسلالة والملاحظات لهذه البقرة.",
    drawerTitle: "بقرة 1042",
    drawerBody: "ملخص الملف الشخصي والنشاط الأخير.",
    confirmTitle: "إلغاء مفتاح الواجهة لـ edge-01؟",
    confirmBody: "سيتوقف الجهاز عن المزامنة حتى تُصدر مفتاحًا جديدًا.",
    confirmVerb: "إلغاء المفتاح",
    menu: "إجراءات",
    menuOpen: "فتح التقرير",
    menuDownload: "تنزيل PDF",
    menuDelete: "حذف",
    popover: "مزيد من المعلومات",
    popoverBody: "تأتي الأوزان من أحدث لقطة جانبية.",
    tooltipTrigger: "مرّر أو ركّز عليّ",
    tooltipBody: "يظهر بعد 300 مللي ثانية",
    toastInfo: "إشعار معلومات",
    toastSuccess: "إشعار نجاح",
    toastWarning: "إشعار تحذير",
    toastDanger: "إشعار خطأ (يبقى حتى إغلاقه)",
    toastAction: "إشعار مع إجراء",
    undo: "تراجع",
    pageTitle: "لوحة المعلومات",
    pageDescription: "صحة القطيع في لمحة.",
    crumbHome: "الطبيب",
    crumbFarms: "المزارع",
    crumbCurrent: "مزرعة النور",
    readOnly: "للقراءة فقط",
    kpiCows: "الأبقار في المزرعة",
    kpiAlerts: "التنبيهات النشطة",
    kpiLatency: "زمن الاستجابة",
    unit: "مللي ثانية",
    missing: "لا توجد بيانات",
    timeline1: "تنبيه: انخفاض سريع في الوزن",
    timeline2: "أكد الطبيب الحالة",
    weightSeries: "متوسط الوزن",
    chartLabel: "متوسط الوزن خلال آخر 7 أيام، يرتفع من 452 إلى 460 كيلوجرام",
    histLabel: "توزيع الأوزان في القطيع",
    histSeries: "الأبقار",
    weightBand: "فئة الوزن (كجم)",
    donutLabel: "صحة القطيع: 96 سليمة، 3 مشتبه بها، 1 مريضة",
    donutValue: "الأبقار",
    herd: "القطيع",
    compareLabel: "متوسط الخطأ المطلق لكل تجربة، الأقل أفضل",
    maeLabel: "متوسط الخطأ (كجم)",
    runLabel: "التجربة",
    showing: (a: number, b: number, c: number) => `عرض ${a}–${b} من ${c}`,
    previous: "السابق",
    next: "التالي",
    rowsPerPage: "عدد الصفوف",
    tabOne: "نظرة عامة",
    tabTwo: "السجل الصحي",
    tabOneBody: "محتوى النظرة العامة.",
    tabTwoBody: "محتوى السجل الصحي.",
    range: "النطاق الزمني",
    day: "يوم",
    week: "أسبوع",
    month: "شهر",
  },
} as const;

type Lang = keyof typeof COPY;
type CopyDict = (typeof COPY)[Lang];

interface CowRow {
  id: string;
  name: string;
  status: string;
  weight: number;
}

const TREND = [
  { date: "2026-09-14", w: 452 },
  { date: "2026-09-15", w: 453 },
  { date: "2026-09-16", w: 455 },
  { date: "2026-09-17", w: 454 },
  { date: "2026-09-18", w: 457 },
  { date: "2026-09-19", w: 458 },
  { date: "2026-09-20", w: 460 },
];

function GalleryBody({ lang }: { lang: Lang }) {
  const t = COPY[lang];
  const [search, setSearch] = useState("");
  const [checked, setChecked] = useState(true);
  const [range, setRange] = useState<"day" | "week" | "month">("week");
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [page, setPage] = useState(1);
  const { pushToast } = useToast();

  const rows: CowRow[] = [
    { id: "1", name: t.cow1, status: t.healthy, weight: 452.4 },
    { id: "2", name: t.cow2, status: t.suspected, weight: 431.0 },
    { id: "3", name: t.cow3, status: t.sick, weight: 398.7 },
  ];

  return (
    <>
      <Section title="Button">
        <div className="flex flex-wrap gap-3">
          <Button>Default</Button>
          <Button className="bg-primary-hover">Hover (forced)</Button>
          <Button className="outline outline-2 outline-offset-2 outline-primary">
            Focus (forced)
          </Button>
          <Button disabled>Disabled</Button>
          <Button loading>Loading</Button>
          <Button
            loading
            leadingIcon={<FileText className="size-4" aria-hidden="true" />}
          >
            Loading + icon
          </Button>
          <Button variant="secondary">Secondary</Button>
          <Button variant="ghost">Ghost</Button>
          <Button variant="warning">Warning</Button>
          <Button variant="danger">Danger</Button>
          <Button variant="danger-solid">Danger solid</Button>
          <Button variant="accent">Correct detection</Button>
          <Button size="sm">Small</Button>
          <Button size="lg">Large</Button>
          <Tooltip content="Settings">
            <Button aria-label="Settings" variant="secondary" size="icon">
              <Cog className="size-4" aria-hidden="true" />
            </Button>
          </Tooltip>
        </div>
      </Section>

      <Section title="Field, Input, Textarea, Select">
        <div className="flex flex-col gap-4">
          <Field label={t.email} helperText="name@farm.org">
            <Input type="email" placeholder="vet@raai.app" />
          </Field>
          <Field label={t.password}>
            <PasswordInput showLabel={t.show} hideLabel={t.hide} />
          </Field>
          <Field
            label={t.farmName}
            required
            requiredLabel={t.requiredLabel}
            error={t.farmNameError}
          >
            <Input />
          </Field>
          <Field label={`${t.email} (disabled)`}>
            <Input disabled placeholder="disabled" />
          </Field>
          <Field label={t.search}>
            <SearchInput
              value={search}
              onChange={setSearch}
              clearLabel={t.clear}
              placeholder={t.search}
            />
          </Field>
          <Field label={t.notes}>
            <Textarea placeholder="…" />
          </Field>
          <Field label={t.species}>
            <Select defaultValue="cattle">
              <option value="cattle">Cattle</option>
              <option value="sheep">Sheep</option>
            </Select>
          </Field>
        </div>
      </Section>

      <Section title="Checkbox, Switch">
        <div className="flex flex-col gap-1">
          <CheckboxRow label={t.agree} defaultChecked />
          <Switch
            checked={checked}
            onCheckedChange={setChecked}
            label={t.notifications}
          />
        </div>
      </Section>

      <Section title="Badge, StatusDot">
        <div className="flex flex-wrap items-center gap-3">
          <Badge tone="ok" dot>
            {t.healthy}
          </Badge>
          <Badge tone="warn" dot>
            {t.suspected}
          </Badge>
          <Badge tone="danger" dot>
            {t.sick}
          </Badge>
          <Badge tone="info">Info</Badge>
          <Badge tone="neutral">Neutral</Badge>
          <Badge tone="ok" mono>
            ready
          </Badge>
          <Badge tone="neutral" mono>
            cuda:0
          </Badge>
          <StatusDot tone="online" label="Online" />
          <StatusDot tone="offline" label="Offline" />
          <StatusDot tone="degraded" label="Degraded" />
        </div>
      </Section>

      <Section title="Card, Panel, StatCard">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <StatCard
            label={t.kpiCows}
            value="128"
            tone="ok"
            delta={{ direction: "up", percent: "4%", sentiment: "good" }}
            footer="vs. last week"
          />
          <StatCard
            label={t.kpiAlerts}
            value="3"
            tone="danger"
            delta={{ direction: "up", percent: "2", sentiment: "bad" }}
          />
          <StatCard
            label={t.kpiLatency}
            value="42"
            unit={t.unit}
            tone="neutral"
          />
          <StatCard label={t.kpiCows} isLoading />
          <StatCard label={t.kpiAlerts} missingLabel={t.missing} />
          <StatCard asChild label={t.kpiAlerts} value="3" tone="warn">
            <a href="#alerts" />
          </StatCard>
          <Panel
            title="Panel title"
            actions={
              <Badge tone="ok" mono>
                ready
              </Badge>
            }
          >
            <p className="text-sm text-fg-muted">Panel body content.</p>
          </Panel>
          <Card className="p-5 text-sm text-fg-muted">Plain card surface.</Card>
        </div>
      </Section>

      <Section title="Tabs, SegmentedControl">
        <div className="flex flex-col gap-4">
          <Tabs defaultValue="one">
            <TabsList>
              <TabsTrigger value="one">{t.tabOne}</TabsTrigger>
              <TabsTrigger value="two">
                {t.tabTwo}
                <Badge tone="neutral">4</Badge>
              </TabsTrigger>
            </TabsList>
            <TabsContent value="one">{t.tabOneBody}</TabsContent>
            <TabsContent value="two">{t.tabTwoBody}</TabsContent>
          </Tabs>
          <SegmentedControl
            aria-label={t.range}
            value={range}
            onChange={setRange}
            options={[
              { value: "day", label: t.day },
              { value: "week", label: t.week },
              { value: "month", label: t.month },
            ]}
          />
        </div>
      </Section>

      <Section title="DataTable — data (sortable, clickable, paginated), loading, empty, error">
        <div className="flex flex-col gap-4">
          <DataTable<CowRow>
            caption={t.name}
            columns={[
              {
                key: "name",
                header: t.name,
                render: (r) => r.name,
                sortValue: (r) => r.name,
              },
              {
                key: "status",
                header: t.status,
                render: (r) => (
                  <Badge
                    tone={
                      r.status === t.healthy
                        ? "ok"
                        : r.status === t.suspected
                          ? "warn"
                          : "danger"
                    }
                    dot
                  >
                    {r.status}
                  </Badge>
                ),
              },
              {
                key: "weight",
                header: t.weight,
                numeric: true,
                render: (r) => r.weight.toFixed(1),
                sortValue: (r) => r.weight,
              },
            ]}
            rows={rows}
            getRowId={(r) => r.id}
            onRowClick={() => pushToast({ title: t.menuOpen, tone: "info" })}
            pagination={{
              page,
              pageSize: 25,
              total: 214,
              onPageChange: setPage,
              onPageSizeChange: () => {},
            }}
            labels={{
              showing: t.showing,
              previous: t.previous,
              next: t.next,
              rowsPerPage: t.rowsPerPage,
            }}
          />
          <DataTable<CowRow>
            columns={[
              { key: "name", header: t.name, render: () => null },
              { key: "status", header: t.status, render: () => null },
              {
                key: "weight",
                header: t.weight,
                numeric: true,
                render: () => null,
              },
            ]}
            rows={[]}
            getRowId={() => ""}
            isLoading
          />
          <DataTable<CowRow>
            columns={[{ key: "name", header: t.name, render: () => null }]}
            rows={[]}
            getRowId={() => ""}
            emptyMessage={t.emptyTitle}
            emptyDescription={t.emptyBody}
            emptyAction={<Button size="sm">{t.registerFarm}</Button>}
          />
          <DataTable<CowRow>
            columns={[{ key: "name", header: t.name, render: () => null }]}
            rows={[]}
            getRowId={() => ""}
            error={{
              title: t.errorTitle,
              description: t.errorBody,
              technicalMessage: "GET /api/v1/animals → 503 Service Unavailable",
            }}
            onRetry={() => {}}
            retryLabel={t.tryAgain}
          />
        </div>
      </Section>

      <Section title="EmptyState, ErrorState, Skeleton family">
        <div className="flex flex-col gap-4">
          <EmptyState
            icon={Inbox}
            title={t.emptyTitle}
            description={t.emptyBody}
            action={<Button size="sm">{t.registerFarm}</Button>}
          />
          <ErrorState
            title={t.errorTitle}
            description={t.errorBody}
            onRetry={() => {}}
            retryLabel={t.tryAgain}
            technicalMessage="GET /api/v1/animals → 503"
          />
          <div className="grid gap-4 sm:grid-cols-2">
            <SkeletonCard />
            <div className="flex flex-col gap-3 rounded-card border border-line bg-surface p-5">
              <Skeleton className="h-4 w-40" />
              <SkeletonText lines={3} />
            </div>
          </div>
        </div>
      </Section>

      <Section title="Dialog, Drawer, ConfirmDialog">
        <div className="flex flex-wrap gap-3">
          <Dialog>
            <DialogTrigger asChild>
              <Button variant="secondary">{t.openDialog}</Button>
            </DialogTrigger>
            <DialogContent
              title={t.dialogTitle}
              description={t.dialogBody}
              closeLabel={t.cancel}
            >
              <Field label={t.notes}>
                <Textarea />
              </Field>
              <DialogFooter>
                <DialogClose asChild>
                  <Button variant="secondary">{t.cancel}</Button>
                </DialogClose>
                <Button>{t.save}</Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
          <Dialog>
            <DialogTrigger asChild>
              <Button variant="secondary">{t.openDrawer}</Button>
            </DialogTrigger>
            <DrawerContent
              title={t.drawerTitle}
              description={t.drawerBody}
              closeLabel={t.cancel}
            >
              <SkeletonText lines={4} />
            </DrawerContent>
          </Dialog>
          <Button
            variant="danger"
            leadingIcon={<Trash2 className="size-4" aria-hidden="true" />}
            onClick={() => setConfirmOpen(true)}
          >
            {t.openConfirm}
          </Button>
          <ConfirmDialog
            open={confirmOpen}
            onOpenChange={setConfirmOpen}
            title={t.confirmTitle}
            description={t.confirmBody}
            confirmLabel={t.confirmVerb}
            cancelLabel={t.cancel}
            closeLabel={t.cancel}
            onConfirm={() => setConfirmOpen(false)}
          />
        </div>
      </Section>

      <Section title="Tooltip, Popover, DropdownMenu, Toast">
        <div className="flex flex-wrap items-center gap-3">
          <Tooltip content={t.tooltipBody}>
            <Button variant="secondary" size="sm">
              {t.tooltipTrigger}
            </Button>
          </Tooltip>
          <Popover>
            <PopoverTrigger asChild>
              <Button variant="secondary" size="sm">
                {t.popover}
              </Button>
            </PopoverTrigger>
            <PopoverContent>
              <p className="text-sm text-fg-muted">{t.popoverBody}</p>
            </PopoverContent>
          </Popover>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                variant="secondary"
                size="sm"
                trailingIcon={
                  <ChevronDown className="size-4" aria-hidden="true" />
                }
              >
                {t.menu}
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent>
              <DropdownMenuLabel>{t.menu}</DropdownMenuLabel>
              <DropdownMenuItem>{t.menuOpen}</DropdownMenuItem>
              <DropdownMenuItem>{t.menuDownload}</DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem className="text-danger">
                {t.menuDelete}
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => pushToast({ title: t.toastInfo, tone: "info" })}
          >
            {t.toastInfo}
          </Button>
          <Button
            variant="secondary"
            size="sm"
            onClick={() =>
              pushToast({ title: t.toastSuccess, tone: "success" })
            }
          >
            {t.toastSuccess}
          </Button>
          <Button
            variant="secondary"
            size="sm"
            onClick={() =>
              pushToast({ title: t.toastWarning, tone: "warning" })
            }
          >
            {t.toastWarning}
          </Button>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => pushToast({ title: t.toastDanger, tone: "danger" })}
          >
            {t.toastDanger}
          </Button>
          <Button
            variant="secondary"
            size="sm"
            onClick={() =>
              pushToast({
                title: t.toastAction,
                tone: "success",
                action: { label: t.undo, onClick: () => {} },
              })
            }
          >
            {t.toastAction}
          </Button>
        </div>
      </Section>

      <Section title="PageHeader, Kbd, Timeline">
        <div className="flex flex-col gap-6">
          <PageHeader
            title={t.pageTitle}
            description={t.pageDescription}
            breadcrumbs={[
              { label: t.crumbHome, href: "#" },
              { label: t.crumbFarms, href: "#" },
              { label: t.crumbCurrent },
            ]}
            badge={<Badge tone="info">{t.readOnly}</Badge>}
            actions={<Button size="sm">{t.save}</Button>}
          />
          <p className="text-sm text-fg-muted">
            <Kbd>Space</Kbd> approve · <Kbd>1–9</Kbd> disease class
          </p>
          <Timeline
            entries={[
              {
                id: "a",
                timestamp: "2026-09-19T08:30:00Z",
                title: t.timeline1,
                tone: "danger",
                href: "#a",
              },
              {
                id: "b",
                timestamp: "2026-09-19T10:05:00Z",
                title: t.timeline2,
                tone: "neutral",
              },
            ]}
          />
        </div>
      </Section>

      <Section title="Charts">
        <div className="flex flex-col gap-6">
          <LineTrendChart
            data={TREND}
            xKey="date"
            series={[{ key: "w", name: t.weightSeries, tone: "primary" }]}
            ariaLabel={t.chartLabel}
            yUnit="kg"
            formatX={(d) => d.slice(5)}
          />
          <BarDistributionChart
            data={[
              { label: "380", value: 4 },
              { label: "400", value: 11 },
              { label: "420", value: 24 },
              { label: "440", value: 31 },
              { label: "460", value: 19 },
              { label: "480", value: 8 },
            ]}
            seriesName={t.histSeries}
            xLabel={t.weightBand}
            ariaLabel={t.histLabel}
          />
          <DonutChart
            data={[
              { name: t.healthy, value: 96, tone: "primary" },
              { name: t.suspected, value: 3, tone: "warning" },
              { name: t.sick, value: 1, tone: "danger" },
            ]}
            ariaLabel={t.donutLabel}
            valueLabel={t.donutValue}
            nameLabel={t.status}
            centerValue={100}
            centerLabel={t.herd}
          />
          <HorizontalBars
            data={[
              { name: "Exp_V4", value: 12.4 },
              { name: "Exp_V3", value: 14.1 },
              { name: "Exp_V2", value: 15.8 },
            ]}
            ariaLabel={t.compareLabel}
            valueLabel={t.maeLabel}
            nameLabel={t.runLabel}
          />
        </div>
      </Section>

      <Section title="Icon legibility check">
        <div className="flex gap-4 text-fg">
          <SearchIcon aria-hidden="true" />
          <Ban aria-hidden="true" />
          <CircleCheck aria-hidden="true" />
          <Bell aria-hidden="true" />
        </div>
      </Section>
    </>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section>
      <h3 className="mb-3 text-xs font-semibold uppercase tracking-wider text-fg-muted">
        {title}
      </h3>
      {children}
    </section>
  );
}

// Type-only export so the copy dictionary stays checked against both languages.
export type GalleryCopy = CopyDict;
