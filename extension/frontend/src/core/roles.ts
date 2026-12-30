import loadRoles from '@/api/admin/roles/getRoles.ts';

/** Every role. The panel gives them out in pages. */
export async function getRoles() {
  const first = await loadRoles(1, undefined, 100);
  const pages = Math.ceil(first.total / 100);
  const others = await Promise.all(
    Array.from({ length: Math.max(0, pages - 1) }, (_, at) => loadRoles(at + 2, undefined, 100)),
  );
  return [first, ...others].flatMap((page) => page.data);
}
