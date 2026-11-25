import { z } from "zod";

// === SKEMA VALIDASI: LOGIN SISWA ===

export const studentLoginSchema = z.object({
  nama: z
    .string()
    .min(2, "Nama minimal 2 karakter")
    .max(100, "Nama maksimal 100 karakter")
    .trim(),
  kelas: z
    .string()
    .min(1, "Kelas wajib diisi")
    .max(20, "Kelas maksimal 20 karakter")
    .trim(),
  token: z
    .string()
    .min(1, "Token wajib diisi")
    .max(50, "Token maksimal 50 karakter")
    .trim(),
});

export type StudentLoginInput = z.infer<typeof studentLoginSchema>;

// === SKEMA VALIDASI: LOGIN ADMIN/GURU ===

export const adminLoginSchema = z.object({
  email: z.string().email("Format email tidak valid"),
  password: z.string().min(6, "Password minimal 6 karakter"),
});

export type AdminLoginInput = z.infer<typeof adminLoginSchema>;

// === SKEMA VALIDASI: REGISTRASI GURU ===

export const teacherRegistrationSchema = z
  .object({
    full_name: z
      .string()
      .min(2, "Nama lengkap minimal 2 karakter")
      .max(100, "Nama lengkap maksimal 100 karakter")
      .trim(),
    email: z
      .string()
      .email("Format email tidak valid")
      .max(254, "Email terlalu panjang")
      .trim()
      .toLowerCase(),
    phone: z
      .string()
      .min(8, "Nomor kontak minimal 8 karakter")
      .max(30, "Nomor kontak maksimal 30 karakter")
      .trim()
      .regex(/^[0-9+\-\s().]+$/, "Nomor kontak hanya boleh berisi angka dan simbol kontak umum"),
    institution: z
      .string()
      .min(2, "Sekolah / instansi minimal 2 karakter")
      .max(120, "Sekolah / instansi maksimal 120 karakter")
      .trim(),
    subject: z
      .string()
      .min(2, "Mapel / bidang minimal 2 karakter")
      .max(80, "Mapel / bidang maksimal 80 karakter")
      .trim(),
    password: z
      .string()
      .min(8, "Password minimal 8 karakter")
      .max(72, "Password maksimal 72 karakter"),
    confirm_password: z.string(),
    agreement: z.literal("on", {
      error: "Persetujuan wajib dicentang",
    }),
  })
  .refine((data) => data.password === data.confirm_password, {
    message: "Konfirmasi password tidak sama",
    path: ["confirm_password"],
  });

export type TeacherRegistrationInput = z.infer<typeof teacherRegistrationSchema>;

// === SKEMA: DAFTAR SEKOLAH MANDIRI (self-serve, admin baru) ===
export const schoolRegistrationSchema = z
  .object({
    school_name: z
      .string()
      .min(3, "Nama sekolah minimal 3 karakter")
      .max(120, "Nama sekolah maksimal 120 karakter")
      .trim(),
    full_name: z
      .string()
      .min(2, "Nama lengkap minimal 2 karakter")
      .max(100, "Nama lengkap maksimal 100 karakter")
      .trim(),
    email: z.string().email("Format email tidak valid").max(254).trim().toLowerCase(),
    password: z.string().min(8, "Password minimal 8 karakter").max(72, "Password maksimal 72 karakter"),
    confirm_password: z.string(),
    agreement: z.literal("on", { error: "Persetujuan wajib dicentang" }),
  })
  .refine((d) => d.password === d.confirm_password, {
    message: "Konfirmasi password tidak sama",
    path: ["confirm_password"],
  });

export type SchoolRegistrationInput = z.infer<typeof schoolRegistrationSchema>;

// === SKEMA: DAFTAR GURU MANDIRI (self-serve, teacher_solo) ===
// Guru individu membuat tenant-nya sendiri (institution_type='individual').
// Tak butuh nama sekolah; nama institusi dibuat otomatis dari nama guru.
export const soloTeacherRegistrationSchema = z
  .object({
    full_name: z
      .string()
      .min(2, "Nama lengkap minimal 2 karakter")
      .max(100, "Nama lengkap maksimal 100 karakter")
      .trim(),
    subject: z.string().max(80, "Mapel / bidang maksimal 80 karakter").trim().optional().or(z.literal("")),
    email: z.string().email("Format email tidak valid").max(254).trim().toLowerCase(),
    password: z.string().min(8, "Password minimal 8 karakter").max(72, "Password maksimal 72 karakter"),
    confirm_password: z.string(),
    agreement: z.literal("on", { error: "Persetujuan wajib dicentang" }),
  })
  .refine((d) => d.password === d.confirm_password, {
    message: "Konfirmasi password tidak sama",
    path: ["confirm_password"],
  });

export type SoloTeacherRegistrationInput = z.infer<typeof soloTeacherRegistrationSchema>;

// === SKEMA: LENGKAPI SEKOLAH (user OAuth/Google yang belum punya profil) ===
export const completeSchoolSchema = z.object({
  school_name: z.string().min(3, "Nama sekolah minimal 3 karakter").max(120).trim(),
  full_name: z.string().min(2, "Nama lengkap minimal 2 karakter").max(100).trim(),
});

export type CompleteSchoolInput = z.infer<typeof completeSchoolSchema>;

// === SKEMA: GURU GABUNG VIA UNDANGAN ===
export const teacherJoinSchema = z
  .object({
    token: z.string().min(10, "Token undangan tidak valid"),
    full_name: z.string().min(2, "Nama lengkap minimal 2 karakter").max(100).trim(),
    email: z.string().email("Format email tidak valid").max(254).trim().toLowerCase(),
    subject: z.string().max(80).trim().optional().or(z.literal("")),
    password: z.string().min(8, "Password minimal 8 karakter").max(72),
    confirm_password: z.string(),
    agreement: z.literal("on", { error: "Persetujuan wajib dicentang" }),
  })
  .refine((d) => d.password === d.confirm_password, {
    message: "Konfirmasi password tidak sama",
    path: ["confirm_password"],
  });

export type TeacherJoinInput = z.infer<typeof teacherJoinSchema>;

// === SKEMA VALIDASI: KONFIGURASI UJIAN ===

export const examConfigSchema = z
  .object({
    mapel: z.string().min(1, "Nama mata pelajaran wajib diisi").trim(),
    tipe_ujian: z.enum(["internal", "external"]),
    link_eksternal: z.string().url("URL tidak valid").nullable(),
    waktu_mulai: z.string().datetime("Format waktu mulai tidak valid"),
    waktu_selesai: z.string().datetime("Format waktu selesai tidak valid"),
    durasi_minimal_tombol_selesai: z
      .number()
      .int()
      .min(0, "Durasi minimal tidak boleh negatif"),
    proctor_pin: z.string().min(1, "Kode pengawas wajib diisi").trim(),
    allowed_extensions: z.array(z.string()).default([]),
    acak_soal: z.boolean().default(false),
    acak_opsi: z.boolean().default(false),
  })
  .refine((data) => new Date(data.waktu_selesai) > new Date(data.waktu_mulai), {
    message: "Waktu selesai harus lebih besar dari waktu mulai",
    path: ["waktu_selesai"],
  })
  .refine(
    (data) => {
      if (data.tipe_ujian === "external" && !data.link_eksternal) {
        return false;
      }
      return true;
    },
    {
      message: "Link eksternal wajib diisi untuk ujian mode external",
      path: ["link_eksternal"],
    }
  )
  .refine(
    (data) => {
      const start = new Date(data.waktu_mulai).getTime();
      const end = new Date(data.waktu_selesai).getTime();
      const maxDurationMin = Math.floor((end - start) / (1000 * 60));
      return data.durasi_minimal_tombol_selesai <= maxDurationMin;
    },
    {
      message: "Durasi minimal tombol selesai tidak boleh melebihi durasi total ujian",
      path: ["durasi_minimal_tombol_selesai"],
    }
  );

export type ExamConfigInput = z.infer<typeof examConfigSchema>;


// === SKEMA VALIDASI: OPSI JAWABAN ===

export const optionSchema = z.object({
  id: z.string().optional(), // Opsional untuk opsi baru
  teks_pilihan: z.string().min(1, "Teks opsi tidak boleh kosong").trim(),
  gambar: z.string().url("Format URL gambar opsi tidak valid").nullable().optional(),
  is_correct: z.boolean().default(false),
});

// === SKEMA VALIDASI: SOAL ===

export const questionSchema = z
  .object({
    teks_soal: z.string().min(1, "Teks soal tidak boleh kosong").trim(),
    gambar: z.string().url("Format URL gambar tidak valid").nullable().optional(),
    bobot: z
      .number()
      .positive("Bobot harus lebih dari 0")
      .max(100, "Bobot maksimal 100 per soal")
      .transform((v) => Math.round(v * 10) / 10), // rapikan ke maks 1 desimal
    jenis_soal: z.enum(["pilihan_ganda", "ganda_kompleks", "essay", "benar_salah", "isian_singkat", "menjodohkan", "matriks"]).default("pilihan_ganda"),
    allowed_extensions: z.array(z.string()).nullable().optional().default(null),
    terikat_sebelumnya: z.boolean().default(false),
    options: z
      .array(optionSchema)
      .max(20, "Soal tidak boleh memiliki lebih dari 20 opsi jawaban")
      .optional()
      .default([]),
  })
  .refine(
    (data) => {
      if (data.jenis_soal === "pilihan_ganda") {
        return data.options.length >= 2;
      }
      return true;
    },
    {
      message: "Soal pilihan ganda harus memiliki minimal 2 opsi jawaban",
      path: ["options"],
    }
  )
  .refine(
    (data) => {
      if (data.jenis_soal === "ganda_kompleks") {
        return data.options.length >= 2;
      }
      return true;
    },
    {
      message: "Soal ganda kompleks harus memiliki minimal 2 opsi jawaban",
      path: ["options"],
    }
  )
  .refine(
    (data) => {
      if (data.jenis_soal === "pilihan_ganda") {
        const correctOptions = data.options.filter((opt) => opt.is_correct);
        return correctOptions.length === 1;
      }
      return true;
    },
    {
      message: "Soal pilihan ganda harus ada tepat satu jawaban yang benar",
      path: ["options"],
    }
  )
  .refine(
    (data) => {
      if (data.jenis_soal === "ganda_kompleks") {
        const correctOptions = data.options.filter((opt) => opt.is_correct);
        return correctOptions.length >= 1;
      }
      return true;
    },
    {
      message: "Soal ganda kompleks harus ada minimal satu jawaban yang benar",
      path: ["options"],
    }
  )
  .refine(
    (data) => {
      if (data.jenis_soal === "benar_salah") {
        return data.options.length === 2;
      }
      return true;
    },
    {
      message: "Soal benar/salah harus memiliki tepat 2 opsi",
      path: ["options"],
    }
  )
  .refine(
    (data) => {
      if (data.jenis_soal === "benar_salah") {
        const correctOptions = data.options.filter((opt) => opt.is_correct);
        return correctOptions.length === 1;
      }
      return true;
    },
    {
      message: "Soal benar/salah harus ada tepat satu kunci jawaban yang benar",
      path: ["options"],
    }
  )
  .refine(
    (data) => {
      if (data.jenis_soal === "isian_singkat") {
        return data.options.length >= 1;
      }
      return true;
    },
    {
      message: "Isian singkat harus memiliki minimal 1 alternatif kunci jawaban",
      path: ["options"],
    }
  )
  .refine(
    (data) => {
      if (data.jenis_soal === "menjodohkan") {
        return data.options.length >= 2 && data.options.length % 2 === 0;
      }
      return true;
    },
    {
      message: "Menjodohkan harus memiliki pasangan yang seimbang (genap)",
      path: ["options"],
    }
  )
  .refine(
    (data) => {
      if (data.jenis_soal === "matriks") {
        return data.options.length >= 2;
      }
      return true;
    },
    {
      message: "Matriks Benar/Salah harus memiliki minimal 2 pernyataan",
      path: ["options"],
    }
  );

export type OptionInput = z.infer<typeof optionSchema>;
export type QuestionInput = z.infer<typeof questionSchema>;

// === SKEMA VALIDASI: TESTIMONI (dikelola super admin) ===

export const testimonialSchema = z.object({
  school_name: z
    .string()
    .min(2, "Nama sekolah minimal 2 karakter")
    .max(120, "Nama sekolah maksimal 120 karakter")
    .trim(),
  quote: z
    .string()
    .min(10, "Testimoni minimal 10 karakter")
    .max(600, "Testimoni maksimal 600 karakter")
    .trim(),
  author_name: z.string().max(100, "Nama maksimal 100 karakter").trim().optional().or(z.literal("")),
  author_role: z.string().max(80, "Peran maksimal 80 karakter").trim().optional().or(z.literal("")),
  logo_url: z.string().url("URL logo tidak valid").nullable().optional(),
  rating: z.number().int().min(1).max(5).nullable().optional(),
  published: z.boolean().optional().default(false),
});

export type TestimonialInput = z.infer<typeof testimonialSchema>;

// === SKEMA VALIDASI: PENGATURAN AKUN (profil & ganti password) ===

export const updateProfileSchema = z.object({
  full_name: z
    .string()
    .min(2, "Nama lengkap minimal 2 karakter")
    .max(100, "Nama lengkap maksimal 100 karakter")
    .trim(),
  phone: z
    .string()
    .max(30, "Nomor kontak maksimal 30 karakter")
    .trim()
    .regex(/^[0-9+\-\s().]*$/, "Nomor kontak hanya boleh berisi angka dan simbol kontak umum")
    .optional()
    .or(z.literal("")),
  subject: z.string().max(80, "Mapel / bidang maksimal 80 karakter").trim().optional().or(z.literal("")),
});

export type UpdateProfileInput = z.infer<typeof updateProfileSchema>;

export const changePasswordSchema = z
  .object({
    current_password: z.string().min(1, "Password saat ini wajib diisi"),
    new_password: z
      .string()
      .min(8, "Password baru minimal 8 karakter")
      .max(72, "Password baru maksimal 72 karakter"),
    confirm_password: z.string(),
  })
  .refine((data) => data.new_password === data.confirm_password, {
    message: "Konfirmasi password baru tidak sama",
    path: ["confirm_password"],
  })
  .refine((data) => data.new_password !== data.current_password, {
    message: "Password baru tidak boleh sama dengan password saat ini",
    path: ["new_password"],
  });

export type ChangePasswordInput = z.infer<typeof changePasswordSchema>;
