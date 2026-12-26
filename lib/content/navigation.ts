import type { SectionConfig, SectionId } from "./types";

export interface NavigationItem<Id extends SectionId> {
  readonly id: Id;
  readonly navigationLabel: string;
}

export function sectionHref(id: SectionId): `#${SectionId}` {
  return `#${id}`;
}

// Keep renderer values opaque here so tests and previews need no React runtime.
export function resolveNavigation<Id extends SectionId, Renderer>(
  visible: readonly SectionConfig[],
  menu: readonly SectionConfig[],
  registry: Readonly<Record<Id, Renderer | undefined>>,
) {
  function registered(id: SectionId): id is Id {
    return Object.hasOwn(registry, id);
  }

  type Destination = SectionConfig & { readonly id: Id; readonly render: Renderer };
  const sections: Destination[] = [];
  const skipped: SectionId[] = [];
  for (const section of visible) {
    const { id } = section;
    if (!registered(id) || registry[id] === undefined) {
      skipped.push(id);
      continue;
    }

    const destination = { ...section, id, render: registry[id] };
    if (id === "home") sections.unshift(destination);
    else sections.push(destination);
  }

  const menuIds = new Set(menu.map(section => section.id));
  const items: NavigationItem<Id>[] = sections
    .filter(({ id }) => menuIds.has(id))
    .map(({ id, navigationLabel }) => ({ id, navigationLabel }));

  return { sections, items, skipped };
}
