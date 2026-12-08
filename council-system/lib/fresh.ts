import { revalidatePath } from "next/cache";

// Call after every write, and before redirects that change who is signed in.
// Re-renders the current page and drops every tab cached in the browser (next.config staleTimes),
// so no screen shows data older than the write.
export const refreshAll = () => revalidatePath("/", "layout");
