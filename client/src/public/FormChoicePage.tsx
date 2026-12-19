import { ArrowRight, ClipboardList, FileText, ShieldCheck } from "lucide-react";
import { Link } from "react-router-dom";
import { PublicFormHeader } from "./components/PublicFormHeader";

const choices = [
  {
    to: "/formulaire-n6",
    title: "Rapport journalier",
    description: "Rapport quotidien des indicateurs HSE avec archivage PDF.",
    icon: FileText,
  },
  {
    to: "/sor",
    title: "Rapport SOR",
    description: "Déclarer une observation sécurité et générer son rapport PDF.",
    icon: ClipboardList,
  },
];

export default function FormChoicePage() {
  return (
    <main className="flex min-h-screen flex-col items-center bg-bg px-4 py-10">
      <PublicFormHeader title="Déclaration HSE" subtitle="Annexe S-HSE-27 · OCP" />
      <section className="w-full max-w-[720px] space-y-3">
        <div className="mb-5 text-center">
          <h1 className="text-lg font-semibold text-ink">Choisir un formulaire</h1>
          <p className="mt-1 text-[13px] text-ink2">Sélectionnez le rapport à remplir.</p>
        </div>
        {choices.map(({ to, title, description, icon: Icon }) => (
          <Link key={to} to={to} className="card group flex items-center gap-4 px-5 py-5 transition hover:border-[#12784f]/40 hover:shadow-sm">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[10px] bg-[#e8f3ed] text-[#12784f]">
              <Icon className="h-5 w-5" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-[14px] font-semibold text-ink">{title}</span>
              <span className="mt-1 block text-[12px] text-ink2">{description}</span>
            </span>
            <ArrowRight className="h-4 w-4 shrink-0 text-ink3 transition group-hover:translate-x-0.5 group-hover:text-[#12784f]" />
          </Link>
        ))}
        <div className="flex justify-center pt-3">
          <Link
            to="/admin/login"
            className="inline-flex items-center gap-2 rounded-lg border border-[#12784f]/25 bg-white px-4 py-2.5 text-[13px] font-semibold text-[#12784f] shadow-sm transition hover:border-[#12784f]/50 hover:bg-[#e8f3ed]"
          >
            <ShieldCheck className="h-4 w-4" />
            Dashboard · accès PIN
          </Link>
        </div>
      </section>
    </main>
  );
}
