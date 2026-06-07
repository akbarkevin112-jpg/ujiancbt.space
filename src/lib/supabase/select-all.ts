// Ambil SEMUA baris dari sebuah query Supabase dengan paginasi `.range()`.
// Perlu karena PostgREST membatasi jumlah baris per response (default ~1000),
// sehingga query besar (mis. data penilaian 1 kelas = puluhan siswa × puluhan
// indikator) terpotong diam-diam. Pakai order stabil + page ≤ batas server.

type Page<T> = { data: T[] | null; error: { code?: string } | null };

export async function selectAllRows<T>(
  make: (from: number, to: number) => PromiseLike<Page<T>>,
  pageSize = 1000
): Promise<Page<T>> {
  const all: T[] = [];
  let from = 0;
  for (;;) {
    const { data, error } = await make(from, from + pageSize - 1);
    if (error) return { data: all.length ? all : null, error };
    const rows = data ?? [];
    all.push(...rows);
    if (rows.length < pageSize) break;
    from += pageSize;
  }
  return { data: all, error: null };
}
