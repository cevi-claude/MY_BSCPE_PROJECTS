import { approvedLine, resolvedPrefix, whereasPrefix, type Signatories } from "@/lib/resolutions";

export type ResolutionDoc = {
  number: number;
  series_year: number;
  title: string;
  whereas: string[];
  resolved: string[];
  approved_date: string | null;
  place: string | null;
  signatories: Signatories;
};

function Signer({ name, role }: { name: string; role: string }) {
  return (
    <div className="break-inside-avoid text-center">
      <p className="mt-8 border-b border-neutral-800 pb-0.5 text-sm font-bold uppercase">{name || " "}</p>
      <p className="text-xs">{role}</p>
    </div>
  );
}

// The formal document: letterhead, number, title, clauses, approval line, signatures. Prints on A4.
// The letterhead comes in rendered (it reads server config), so the editor can show this as a live preview.
export function ResolutionDocument({ header, r }: { header: React.ReactNode; r: ResolutionDoc }) {
  return (
    <div className="rounded-2xl bg-surface sm:p-6 print:bg-transparent print:p-0">
    <article className="mx-auto max-w-3xl rounded-2xl bg-white p-4 scheme-light font-serif sm:rounded-none sm:p-6 text-[13px] leading-relaxed text-neutral-900 shadow-sm print:p-0 print:shadow-none">
      {header}
      <h2 className="mb-5 text-center text-sm font-bold uppercase">{r.title}</h2>

      <div className="grid gap-3 sm:text-justify print:text-justify">
        {r.whereas.map((c, i) => (
          <p key={`w${i}`} className="indent-10">
            <strong>{whereasPrefix()}</strong>
            {c}
          </p>
        ))}
        {r.resolved.map((c, i) => (
          <p key={`r${i}`} className="indent-10">
            <strong>{resolvedPrefix(i)}</strong>
            {c}
          </p>
        ))}
        <p className="indent-10">{approvedLine(r.approved_date, r.place)}</p>
      </div>

      {r.signatories.officers.length > 0 && (
        <>
          <p className="mt-8 text-xs font-semibold">Signed by:</p>
          <div className="grid grid-cols-2 gap-x-10 gap-y-2 sm:grid-cols-3">
            {r.signatories.officers.map((o, i) => (
              <Signer key={i} name={o.name} role={o.position} />
            ))}
          </div>
        </>
      )}
      <div className="mt-8 grid grid-cols-2 gap-10">
        <div>
          <p className="text-xs font-semibold">Noted by:</p>
          <Signer name={r.signatories.adviser} role="Adviser" />
        </div>
        <div>
          <p className="text-xs font-semibold">Approved by:</p>
          <Signer name={r.signatories.dean} role="Dean" />
        </div>
      </div>
    </article>
    </div>
  );
}
