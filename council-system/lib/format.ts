// Money math in integer centavos; numeric(12,2) arrives from PostgREST as a JSON number.
export const toCents = (v: number | string) => Math.round(Number(v) * 100);

const peso = new Intl.NumberFormat("en-PH", { style: "currency", currency: "PHP" });
export const formatPeso = (cents: number) => peso.format(cents / 100);

const date = new Intl.DateTimeFormat("en-PH", { dateStyle: "medium", timeZone: "Asia/Manila" });
export const formatDate = (d: string) => date.format(new Date(d));

// Obligation types as people read them.
export const TYPE_LABEL: Record<string, string> = { fine: "Fine", due: "Semester due", collectible: "Collectible" };
