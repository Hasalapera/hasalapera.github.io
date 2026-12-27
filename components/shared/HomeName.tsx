import { normalizeBasePath } from "../../lib/media/paths";

const home = normalizeBasePath(process.env.NEXT_PUBLIC_BASE_PATH) + "/";

export function HomeName({ name }: { name: string }) {
  return <strong><a href={home}>{name}</a></strong>;
}
