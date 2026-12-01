import {
  ClipboardCheck,
  FileBarChart,
  GraduationCap,
  LayoutDashboard,
  ListChecks,
  Settings,
  ShieldCheck,
  TrendingUp,
  UserCog,
  Users,
  UsersRound,
  type LucideIcon,
} from "lucide-react";

export interface NavItem {
  label: string;
  path: string;
  icon: LucideIcon;
  badge?: "sor" | "actions" | "assessments";
}

export interface NavSection {
  label: string;
  items: NavItem[];
}

export const NAV_SECTIONS: NavSection[] = [
  {
    label: "Analytics",
    items: [
      { label: "Overview", path: "/admin", icon: LayoutDashboard },
      { label: "Performance", path: "/admin/performance", icon: TrendingUp },
    ],
  },
  {
    label: "People",
    items: [
      { label: "Employees", path: "/admin/employees", icon: Users },
      { label: "Supervisors", path: "/admin/supervisors", icon: UserCog },
      { label: "Teams", path: "/admin/teams", icon: UsersRound },
      { label: "Behavioural Assessments", path: "/admin/behavioral", icon: ClipboardCheck, badge: "assessments" },
    ],
  },
  {
    label: "Safety & execution",
    items: [
      { label: "HSE & SOR", path: "/admin/hse", icon: ShieldCheck, badge: "sor" },
      { label: "Action Plans", path: "/admin/actions", icon: ListChecks, badge: "actions" },
      { label: "Training", path: "/admin/training", icon: GraduationCap },
      { label: "Reports", path: "/admin/reports", icon: FileBarChart },
    ],
  },
  {
    label: "System",
    items: [{ label: "Settings", path: "/admin/settings", icon: Settings }],
  },
];

export const ALL_NAV = NAV_SECTIONS.flatMap((s) => s.items);

export interface PageMeta {
  title: string;
  subtitle: string;
  actionLabel?: string;
  breadcrumb: string[];
}

export const PAGE_META: { match: (p: string) => boolean; meta: PageMeta }[] = [
  { match: (p) => p === "/admin", meta: { title: "Performance Overview", subtitle: "Monitor performance, people, operational excellence and safety.", breadcrumb: ["Analytics", "Overview"], actionLabel: "New assessment" } },
  { match: (p) => p.startsWith("/admin/performance/"), meta: { title: "Employee Profile", subtitle: "Individual performance, development and evaluation history.", breadcrumb: ["Performance", "Employee profile"], actionLabel: "New assessment" } },
  { match: (p) => p.startsWith("/admin/performance"), meta: { title: "Employee Performance", subtitle: "Individual performance, professional development and evaluation.", breadcrumb: ["Performance", "Employees"], actionLabel: "New assessment" } },
  { match: (p) => p.startsWith("/admin/employees/"), meta: { title: "Employee Profile", subtitle: "Individual performance, development and evaluation history.", breadcrumb: ["Employees", "Profile"], actionLabel: "New assessment" } },
  { match: (p) => p.startsWith("/admin/employees"), meta: { title: "Employee Directory", subtitle: "Workforce register, assignment and evaluation coverage.", breadcrumb: ["People", "Directory"] } },
  { match: (p) => p.startsWith("/admin/supervisors"), meta: { title: "Supervisor Performance", subtitle: "Team results, operational follow-up and leadership evaluation.", breadcrumb: ["People", "Supervisors"] } },
  { match: (p) => p.startsWith("/admin/teams/"), meta: { title: "Team Detail", subtitle: "Team composition, performance profile and action follow-up.", breadcrumb: ["People", "Teams", "Detail"] } },
  { match: (p) => p.startsWith("/admin/teams"), meta: { title: "Team Performance", subtitle: "Compare team results, capability and safety performance.", breadcrumb: ["People", "Teams"] } },
  { match: (p) => p.startsWith("/admin/behavioral"), meta: { title: "Behavioural Assessments", subtitle: "Structured evaluation of professional and safety behaviours.", breadcrumb: ["People", "Behavioural assessments"], actionLabel: "New assessment" } },
  { match: (p) => p.startsWith("/admin/hse"), meta: { title: "HSE & SOR Intelligence", subtitle: "Safety observations, risk trends and corrective action follow-up.", breadcrumb: ["Safety", "HSE & SOR"], actionLabel: "New observation" } },
  { match: (p) => p.startsWith("/admin/actions"), meta: { title: "Action Plans", subtitle: "Corrective and preventive actions, ownership and closure.", breadcrumb: ["Safety", "Action plans"], actionLabel: "New action" } },
  { match: (p) => p.startsWith("/admin/training"), meta: { title: "Training & Development", subtitle: "Sessions, skills acquisition and certification compliance.", breadcrumb: ["People", "Training"], actionLabel: "Schedule session" } },
  { match: (p) => p.startsWith("/admin/reports"), meta: { title: "Reports & Analytics", subtitle: "Generate and export consolidated performance reports.", breadcrumb: ["Analytics", "Reports"] } },
  { match: (p) => p.startsWith("/admin/settings"), meta: { title: "Settings", subtitle: "Organisation, scoring model, evaluation criteria and preferences.", breadcrumb: ["System", "Settings"] } },
];

export function pageMeta(pathname: string): PageMeta {
  const found = PAGE_META.find((p) => p.match(pathname));
  return (
    found?.meta ?? {
      title: "Performance Overview",
      subtitle: "Monitor performance, people, operational excellence and safety.",
      breadcrumb: ["Analytics", "Overview"],
    }
  );
}
