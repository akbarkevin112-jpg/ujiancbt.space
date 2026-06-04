export type ExtensionCategory = 'math' | 'science' | 'productivity' | 'language' | 'social' | 'data';

export interface ExtensionDef {
  id: string;
  label: string;
  description: string;
  icon: string;
  category: ExtensionCategory;
}

export const EXTENSION_CATEGORIES: { id: ExtensionCategory; label: string }[] = [
  { id: 'math', label: 'Matematika & Hitung' },
  { id: 'science', label: 'Sains' },
  { id: 'social', label: 'IPS / Ilmu Sosial' },
  { id: 'productivity', label: 'Produktivitas' },
  { id: 'language', label: 'Bahasa & Referensi' },
  { id: 'data', label: 'Tabel & Data' },
];

export const AVAILABLE_EXTENSIONS: ExtensionDef[] = [
  // Matematika & Hitung
  { id: 'calculator_basic', label: 'Kalkulator Dasar', description: 'Operasi dasar (+, -, ×, ÷)', icon: '🧮', category: 'math' },
  { id: 'calculator_scientific', label: 'Kalkulator Saintifik', description: 'Trigonometri, log, pangkat', icon: '📐', category: 'math' },
  { id: 'multiplication_table', label: 'Tabel Perkalian', description: 'Tabel perkalian 1-20', icon: '✖️', category: 'math' },
  { id: 'number_line', label: 'Garis Bilangan', description: 'Garis bilangan interaktif', icon: '📏', category: 'math' },
  { id: 'graph_plotter', label: 'Grafik Fungsi', description: 'Plot fungsi matematika', icon: '📈', category: 'math' },
  { id: 'statistics_calculator', label: 'Kalkulator Statistik', description: 'Mean, median, modus, simpangan baku', icon: '📊', category: 'math' },
  { id: 'quadratic_solver', label: 'Persamaan Kuadrat', description: 'Akar & diskriminan ax²+bx+c', icon: '🟰', category: 'math' },
  { id: 'gcd_lcm', label: 'KPK & FPB', description: 'Hitung KPK dan FPB bilangan', icon: '🧩', category: 'math' },
  { id: 'number_base_converter', label: 'Konversi Bilangan', description: 'Biner, oktal, desimal, heksa', icon: '💻', category: 'math' },
  { id: 'protractor', label: 'Busur Derajat', description: 'Ukur & peragakan sudut (0–180°)', icon: '📐', category: 'math' },

  // Sains
  { id: 'periodic_table', label: 'Tabel Periodik', description: 'Sistem periodik unsur', icon: '🧪', category: 'science' },
  { id: 'physics_constants', label: 'Konstanta Fisika', description: 'Daftar konstanta fisika penting', icon: '⚛️', category: 'science' },
  { id: 'unit_converter', label: 'Konverter Satuan', description: 'Konversi suhu, jarak, massa', icon: '⚖️', category: 'science' },
  { id: 'formula_sheet', label: 'Lembar Rumus', description: 'Rumus Mat, Fisika, Kimia, Statistika, Ekonomi — bisa dicari', icon: '📋', category: 'science' },
  { id: 'molecule_viewer', label: 'Senyawa Kimia', description: 'Rumus, Mr, bentuk & kepolaran (cari)', icon: '🧬', category: 'science' },
  { id: 'molar_mass', label: 'Kalkulator Mol & Mr', description: 'Hitung Mr dari rumus + konversi mol⇄massa', icon: '⚗️', category: 'science' },

  // IPS / Ilmu Sosial
  { id: 'world_map', label: 'Negara & Ibu Kota', description: 'Negara, ibu kota & benua dunia (cari)', icon: '🌍', category: 'social' },
  { id: 'indonesia_map', label: 'Provinsi Indonesia', description: '38 provinsi, ibu kota & pulau (cari)', icon: '🗺️', category: 'social' },
  { id: 'history_timeline', label: 'Garis Waktu Sejarah', description: 'Timeline peristiwa penting', icon: '📜', category: 'social' },
  { id: 'currency_table', label: 'Tabel Mata Uang', description: 'Daftar mata uang dunia', icon: '💴', category: 'social' },
  { id: 'economy_calculator', label: 'Kalkulator Ekonomi', description: 'Hitung bunga, pajak, diskon', icon: '💹', category: 'social' },
  { id: 'country_profiles', label: 'Profil Negara', description: 'Data dasar negara-negara', icon: '🌐', category: 'social' },

  // Produktivitas
  { id: 'scratch_pad', label: 'Catatan Coret-coretan', description: 'Notepad sementara', icon: '📝', category: 'productivity' },
  { id: 'drawing_board', label: 'Papan Gambar', description: 'Canvas untuk sketsa bebas', icon: '🎨', category: 'productivity' },
  { id: 'highlighter', label: 'Penanda Teks', description: 'Highlight teks soal', icon: '🖍️', category: 'productivity' },
  { id: 'stopwatch', label: 'Stopwatch', description: 'Timer & penghitung waktu', icon: '⏱️', category: 'productivity' },
  { id: 'digital_ruler', label: 'Penggaris Digital', description: 'Ukur jarak di layar', icon: '📏', category: 'productivity' },
  { id: 'date_calculator', label: 'Kalkulator Tanggal', description: 'Selisih tanggal, usia, ± hari', icon: '📅', category: 'productivity' },

  // Bahasa & Referensi
  { id: 'kbbi_dictionary', label: 'Kamus KBBI', description: 'Pencarian kata KBBI', icon: '📖', category: 'language' },
  { id: 'en_id_dictionary', label: 'Kamus Inggris-Indonesia', description: 'Terjemahan EN ↔ ID', icon: '🇺🇸', category: 'language' },
  { id: 'character_map', label: 'Peta Karakter', description: 'Simbol khusus & aksen', icon: '©️', category: 'language' },

  // Tabel & Data
  { id: 'trig_table', label: 'Tabel Trigonometri', description: 'Nilai sin, cos, tan', icon: '📐', category: 'data' },
  { id: 'log_table', label: 'Tabel Logaritma', description: 'Nilai log 10 dan ln', icon: '🔢', category: 'data' },
  { id: 'prime_numbers', label: 'Tabel Bilangan Prima', description: 'Bilangan prima 1-10k', icon: '#️⃣', category: 'data' },
  { id: 'ascii_table', label: 'Tabel ASCII', description: 'Kode karakter dec/hex (cari)', icon: '🔡', category: 'data' },
];
