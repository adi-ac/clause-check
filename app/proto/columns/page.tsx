// Prototype only (/proto/columns, Dec 21): Margin's desktop columns from 1280 up, four variants on the real review in a
// frame of a chosen width (columns-proto.tsx, variants.ts). Unlisted and noindex. Never merged to main: delete
// app/proto/columns before the next merge of refine (its code stays in its commit).
import { ColumnsProto } from "./columns-proto.tsx";

export const metadata = { title: "Columns · ClauseCheck", robots: { index: false, follow: false } };
export const dynamic = "force-static";

export default function Page() {
  return <ColumnsProto />;
}
