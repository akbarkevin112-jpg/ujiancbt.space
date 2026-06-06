// Generator PDF Rapor (Akademik & Keasramaan) memakai @react-pdf/renderer.
// Tata letak dibuat mengikuti template resmi (Helvetica, A4): logo kiri-atas,
// judul navy rata-kiri, garis navy, header section dengan bar vertikal, tabel
// label abu, kotak foto membulat, tanda tangan 2+1.

import React from "react";
import {
  Document,
  Page,
  View,
  Text,
  Image,
  StyleSheet,
  renderToBuffer,
} from "@react-pdf/renderer";
import { formatTanggalIndo, type RaporModel } from "./rapor-model";

const NAVY = "#0F3D5E";
const INK = "#1F2937";
const SUB = "#374151";
const MUTED = "#6B7280";
const BORDER = "#E2E5E9";
const HEADBG = "#EDEFF1";
const LABELBG = "#ECEEF0";

const DOTS = "................................";

const s = StyleSheet.create({
  page: {
    paddingTop: 116,
    paddingBottom: 44,
    paddingHorizontal: 40,
    fontFamily: "Helvetica",
    fontSize: 10,
    color: SUB,
    lineHeight: 1.35,
  },
  // Kop (fixed, di area padding atas)
  kop: { position: "absolute", top: 28, left: 40, right: 40 },
  kopRow: { flexDirection: "row", alignItems: "center", paddingBottom: 8 },
  logo: { width: 52, height: 52, marginRight: 12, objectFit: "contain" },
  title: { fontFamily: "Helvetica-Bold", fontSize: 16.5, color: NAVY, lineHeight: 1.15, marginBottom: 4 },
  metaLine: { fontSize: 9.5, color: SUB, marginTop: 1.5 },
  kopRule: { borderBottomWidth: 2, borderBottomColor: NAVY },
  // Section title
  sectionRow: { flexDirection: "row", alignItems: "center", marginTop: 8, marginBottom: 8 },
  sectionBar: { width: 4, height: 13, backgroundColor: NAVY, marginRight: 7 },
  sectionText: { fontFamily: "Helvetica-Bold", fontSize: 11, color: NAVY },
  // Info table (label/value)
  infoRow: { flexDirection: "row", borderColor: BORDER, borderWidth: 1, borderTopWidth: 0 },
  infoRowFirst: { borderTopWidth: 1 },
  infoLabel: { width: "38%", backgroundColor: LABELBG, padding: 6, fontFamily: "Helvetica-Bold", fontSize: 9, color: INK },
  infoValue: { width: "62%", padding: 6, fontSize: 9, color: SUB },
  // Foto
  fotoBox: { width: 105, height: 130, borderWidth: 1, borderColor: "#C9CDD3", borderRadius: 6, alignItems: "center", justifyContent: "center", overflow: "hidden" },
  // Tabel generik
  tOuter: { borderWidth: 1, borderColor: BORDER },
  tHeadRow: { flexDirection: "row", backgroundColor: HEADBG },
  th: { fontFamily: "Helvetica-Bold", fontSize: 9, color: INK, padding: 6 },
  tRow: { flexDirection: "row", borderTopWidth: 1, borderTopColor: BORDER },
  td: { fontSize: 9, color: SUB, padding: 6 },
  cellDivR: { borderRightWidth: 1, borderRightColor: BORDER },
  indNameRow: { borderTopWidth: 1, borderTopColor: BORDER, padding: 6 },
  indName: { fontFamily: "Helvetica-Bold", fontSize: 9, color: NAVY },
  // Kotak catatan
  noteBox: { borderWidth: 1, borderColor: "#D9DCE0", borderRadius: 6, minHeight: 58, padding: 8, marginBottom: 6 },
  // Tanda tangan
  signTopRow: { flexDirection: "row", marginTop: 18 },
  signCol: { width: "50%", alignItems: "center" },
  signCenter: { marginTop: 20, alignItems: "center" },
  signRole: { fontSize: 9, color: SUB, textAlign: "center" },
  signName: { fontFamily: "Helvetica-Bold", fontSize: 9.5, color: INK, textAlign: "center" },
  signNip: { fontSize: 8, color: MUTED, textAlign: "center", marginTop: 1 },
  signGap: { height: 46 },
  // Footer
  footer: { position: "absolute", bottom: 20, left: 40, right: 40, flexDirection: "row", justifyContent: "space-between", borderTopWidth: 1, borderTopColor: BORDER, paddingTop: 5 },
  footText: { fontFamily: "Helvetica-Oblique", fontSize: 7.5, color: MUTED },
});

const D = (v: string | undefined | null) => (v && String(v).trim() ? String(v) : "-");

function Kop({ model }: { model: RaporModel }) {
  const title = model.reportType === "keasramaan" ? "RAPOR KEASRAMAAN" : "RAPOR PESERTA DIDIK";
  return (
    <View style={s.kop} fixed>
      <View style={s.kopRow}>
        {model.school.logo ? (
          // eslint-disable-next-line jsx-a11y/alt-text -- @react-pdf Image bukan <img> HTML
          <Image src={model.school.logo} style={s.logo} />
        ) : null}
        <View style={{ flex: 1 }}>
          <Text style={s.title}>{title}</Text>
          <Text style={s.metaLine}>Nama Siswa: {D(model.student.nama)}</Text>
          <Text style={s.metaLine}>Semester: {D(model.semester)}</Text>
          <Text style={s.metaLine}>Nama Sekolah: {D(model.school.nama)}</Text>
        </View>
      </View>
      <View style={s.kopRule} />
    </View>
  );
}

function Footer({ model }: { model: RaporModel }) {
  return (
    <View style={s.footer} fixed>
      <Text style={s.footText}>{D(model.school.nama)}</Text>
      <Text
        style={s.footText}
        render={({ pageNumber, totalPages }) =>
          `Dicetak: ${formatTanggalIndo(model.generatedAt)} | Halaman ${pageNumber} dari ${totalPages}`
        }
      />
    </View>
  );
}

function SectionTitle({ children }: { children: string }) {
  return (
    <View style={s.sectionRow}>
      <View style={s.sectionBar} />
      <Text style={s.sectionText}>{children}</Text>
    </View>
  );
}

function InfoTable({ rows }: { rows: [string, string][] }) {
  return (
    <View>
      {rows.map(([l, v], i) => (
        <View key={l} style={[s.infoRow, ...(i === 0 ? [s.infoRowFirst] : [])]}>
          <Text style={s.infoLabel}>{l}</Text>
          <Text style={s.infoValue}>{D(v)}</Text>
        </View>
      ))}
    </View>
  );
}

function PageWrap({ model, children }: { model: RaporModel; children: React.ReactNode }) {
  return (
    <Page size="A4" style={s.page}>
      <Kop model={model} />
      {children}
      <Footer model={model} />
    </Page>
  );
}

function IdentitasSekolah({ model }: { model: RaporModel }) {
  const sc = model.school;
  return (
    <View>
      <SectionTitle>IDENTITAS SATUAN PENDIDIKAN</SectionTitle>
      <InfoTable
        rows={[
          ["Nama Sekolah", sc.nama],
          ["NPSN", sc.npsn],
          ["Alamat Sekolah", sc.alamat],
          ["Kode Pos", sc.kode_pos],
          ["Desa/Kelurahan", sc.desa_kelurahan],
          ["Kecamatan", sc.kecamatan],
          ["Kabupaten/Kota", sc.kabupaten_kota],
          ["Provinsi", sc.provinsi],
          ["Website", sc.website],
          ["Email", sc.email],
        ]}
      />
    </View>
  );
}

function IdentitasSiswa({ model }: { model: RaporModel }) {
  const st = model.student;
  const sc = model.school;
  const ttl = `${D(st.tempat_lahir)}, ${formatTanggalIndo(st.tanggal_lahir)}`;
  const diterima = `a. Di kelas: ${D(st.diterima_kelas)}\nb. Pada tanggal: ${st.diterima_tanggal ? formatTanggalIndo(st.diterima_tanggal) : "-"}`;
  const namaOrtu = `a. Ayah: ${D(st.ayah_nama)}\nb. Ibu: ${D(st.ibu_nama)}`;
  const pekerjaanOrtu = `a. Ayah: ${D(st.ayah_pekerjaan)}\nb. Ibu: ${D(st.ibu_pekerjaan)}`;
  const rows: [string, string][] = [
    ["Nama Lengkap Peserta Didik", st.nama],
    ["Nomor Induk Siswa Nasional", st.nisn],
    ["Tempat, Tanggal Lahir", ttl],
    ["Jenis Kelamin", st.jenis_kelamin],
    ["Agama", st.agama],
    ["Status dalam Keluarga", st.status_keluarga],
    ["Anak ke", st.anak_ke],
    ["Alamat Peserta Didik", st.alamat],
    ["Nomor Telepon", st.no_telp],
    ["Diterima di Sekolah ini", diterima],
    ["Nama Orang Tua", namaOrtu],
    ["Alamat Orang Tua", st.alamat_ortu],
    ["Nomor Telepon Rumah (Orang Tua)", st.telp_ortu],
    ["Pekerjaan Orang Tua", pekerjaanOrtu],
    ["Nama Wali Peserta Didik", st.wali_nama],
    ["Alamat Wali Peserta Didik", st.wali_alamat],
    ["Nomor Telepon Rumah (Wali)", st.wali_telp],
    ["Pekerjaan Wali Peserta Didik", st.wali_pekerjaan],
  ];
  return (
    <View>
      <SectionTitle>IDENTITAS PESERTA DIDIK</SectionTitle>
      <View style={{ flexDirection: "row" }}>
        <View style={{ width: "62%" }}>
          {rows.map(([l, v], i) => (
            <View key={i} style={[s.infoRow, ...(i === 0 ? [s.infoRowFirst] : [])]}>
              <Text style={s.infoLabel}>{`${i + 1}. ${l}`}</Text>
              <Text style={s.infoValue}>{D(v)}</Text>
            </View>
          ))}
        </View>
        <View style={{ width: "38%", paddingLeft: 14, justifyContent: "space-between" }}>
          <View style={{ alignItems: "center" }}>
            <View style={s.fotoBox}>
              {st.foto_url ? (
                // eslint-disable-next-line jsx-a11y/alt-text -- @react-pdf Image bukan <img> HTML
                <Image src={st.foto_url} style={{ width: 105, height: 130, objectFit: "cover" }} />
              ) : (
                <Text style={{ fontSize: 8, color: MUTED }}>FOTO 3x4</Text>
              )}
            </View>
          </View>
          <View style={{ alignItems: "center", paddingBottom: 6 }}>
            <Text style={{ fontSize: 9, color: SUB }}>Kepala Sekolah</Text>
            <Text style={[s.signName, { marginTop: 42 }]}>{D(sc.kepala_sekolah_nama)}</Text>
            {sc.kepala_sekolah_nip ? <Text style={s.signNip}>NIP. {sc.kepala_sekolah_nip}</Text> : null}
          </View>
        </View>
      </View>
    </View>
  );
}

function NilaiAkademik({ model }: { model: RaporModel }) {
  const rows = model.akademik.nilai;
  return (
    <View>
      <SectionTitle>NILAI AKADEMIK</SectionTitle>
      <View style={s.tOuter}>
        <View style={s.tHeadRow} fixed>
          <Text style={[s.th, s.cellDivR, { width: "40%" }]}>Mata Pelajaran</Text>
          <Text style={[s.th, s.cellDivR, { width: "15%", textAlign: "center" }]}>Nilai</Text>
          <Text style={[s.th, { width: "45%" }]}>Deskripsi</Text>
        </View>
        {rows.length === 0 ? (
          <View style={s.tRow}>
            <Text style={[s.td, { width: "100%", color: MUTED }]}>Belum ada nilai.</Text>
          </View>
        ) : (
          rows.map((n, i) => (
            <View key={i} style={s.tRow} wrap={false}>
              <Text style={[s.td, s.cellDivR, { width: "40%", color: INK }]}>{D(n.mapel)}</Text>
              <Text style={[s.td, s.cellDivR, { width: "15%", textAlign: "center", fontFamily: "Helvetica-Bold", color: INK }]}>{D(n.nilai)}</Text>
              <Text style={[s.td, { width: "45%" }]}>{D(n.deskripsi)}</Text>
            </View>
          ))
        )}
      </View>
    </View>
  );
}

function SignName({ name }: { name: string }) {
  return name && name.trim() ? (
    <Text style={s.signName}>{name}</Text>
  ) : (
    <Text style={{ fontSize: 9, color: INK, textAlign: "center" }}>{DOTS}</Text>
  );
}

function SignBlock2plus1({
  left,
  right,
  kepsekNama,
  kepsekNip,
}: {
  left: { role: string; name: string };
  right: { role: string; name: string };
  kepsekNama: string;
  kepsekNip: string;
}) {
  return (
    <View wrap={false}>
      <View style={s.signTopRow}>
        <View style={s.signCol}>
          <Text style={s.signRole}>{left.role}</Text>
          <View style={s.signGap} />
          <SignName name={left.name} />
        </View>
        <View style={s.signCol}>
          <Text style={s.signRole}>{right.role}</Text>
          <View style={s.signGap} />
          <SignName name={right.name} />
        </View>
      </View>
      <View style={s.signCenter}>
        <Text style={s.signRole}>Kepala Sekolah</Text>
        <View style={s.signGap} />
        <Text style={s.signName}>{D(kepsekNama)}</Text>
        {kepsekNip ? <Text style={s.signNip}>NIP. {kepsekNip}</Text> : null}
      </View>
    </View>
  );
}

function CatatanAkademik({ model }: { model: RaporModel }) {
  const a = model.akademik;
  const sc = model.school;
  const ortuWali = model.student.wali_nama || model.student.ayah_nama;
  return (
    <View>
      <SectionTitle>CATATAN WALI KELAS</SectionTitle>
      <View style={s.noteBox}>
        <Text style={{ fontSize: 9, color: INK }}>{a.catatan_wali_kelas?.trim() ? a.catatan_wali_kelas : ""}</Text>
      </View>

      <SectionTitle>KEPUTUSAN KENAIKAN KELAS/KELULUSAN</SectionTitle>
      <InfoTable
        rows={[
          ["Status", a.keputusan],
          ["Catatan Tambahan", a.catatan_tambahan],
        ]}
      />

      <SignBlock2plus1
        left={{ role: "Orang Tua/Wali", name: ortuWali }}
        right={{ role: "Wali Kelas", name: a.wali_kelas_nama }}
        kepsekNama={sc.kepala_sekolah_nama}
        kepsekNip={sc.kepala_sekolah_nip}
      />
    </View>
  );
}

function Indikator({ model, compact }: { model: RaporModel; compact: boolean }) {
  // Mode "compact" = baris rapat (11 indikator muat 1 halaman).
  // Mode template (default) = baris longgar sehingga terpecah 2 halaman.
  const nameRowStyle = compact ? s.indNameRow : [s.indNameRow, { paddingVertical: 13 }];
  const valRowStyle = compact ? s.tRow : [s.tRow, { minHeight: 36 }];
  return (
    <View>
      <SectionTitle>INDIKATOR SIKAP &amp; PERILAKU</SectionTitle>
      <View style={s.tOuter}>
        <View style={s.tHeadRow} fixed>
          <Text style={[s.th, s.cellDivR, { width: "30%" }]}>Indikator</Text>
          <Text style={[s.th, s.cellDivR, { width: "15%", textAlign: "center" }]}>Predikat</Text>
          <Text style={[s.th, { width: "55%" }]}>Deskripsi</Text>
        </View>
        {model.keasramaan.indikator.map((it, i) => (
          <View key={i} wrap={false}>
            <View style={nameRowStyle}>
              <Text style={s.indName}>{it.indikator}</Text>
            </View>
            <View style={valRowStyle}>
              <View style={[s.cellDivR, { width: "30%" }]} />
              <Text style={[s.td, s.cellDivR, { width: "15%", textAlign: "center", fontFamily: "Helvetica-Bold", color: INK }]}>{D(it.predikat)}</Text>
              <Text style={[s.td, { width: "55%" }]}>{D(it.deskripsi)}</Text>
            </View>
          </View>
        ))}
      </View>
    </View>
  );
}

function CatatanAsrama({ model }: { model: RaporModel }) {
  const k = model.keasramaan;
  const sc = model.school;
  return (
    <View>
      <SectionTitle>CATATAN WALI ASRAMA</SectionTitle>
      <View style={s.noteBox}>
        <Text style={{ fontSize: 9, color: INK }}>{k.catatan?.trim() ? k.catatan : ""}</Text>
      </View>
      <SignBlock2plus1
        left={{ role: "Wali Asuh", name: k.wali_asuh_nama }}
        right={{ role: "Wali Asrama", name: k.wali_asrama_nama }}
        kepsekNama={sc.kepala_sekolah_nama}
        kepsekNip={sc.kepala_sekolah_nip}
      />
    </View>
  );
}

function AkademikDoc({ models }: { models: RaporModel[] }) {
  return (
    <Document title="Rapor Akademik" author="Ujian CBT">
      {models.map((m, idx) => (
        <React.Fragment key={idx}>
          <PageWrap model={m}><IdentitasSekolah model={m} /></PageWrap>
          <PageWrap model={m}><IdentitasSiswa model={m} /></PageWrap>
          <PageWrap model={m}><NilaiAkademik model={m} /></PageWrap>
          <PageWrap model={m}><CatatanAkademik model={m} /></PageWrap>
        </React.Fragment>
      ))}
    </Document>
  );
}

function KeasramaanDoc({ models, compact }: { models: RaporModel[]; compact: boolean }) {
  return (
    <Document title="Rapor Keasramaan" author="Ujian CBT">
      {models.map((m, idx) => (
        <React.Fragment key={idx}>
          <PageWrap model={m}><IdentitasSekolah model={m} /></PageWrap>
          <PageWrap model={m}><IdentitasSiswa model={m} /></PageWrap>
          <PageWrap model={m}><Indikator model={m} compact={compact} /></PageWrap>
          <PageWrap model={m}><CatatanAsrama model={m} /></PageWrap>
        </React.Fragment>
      ))}
    </Document>
  );
}

export async function generateRaporAkademikBuffer(models: RaporModel[]): Promise<Buffer> {
  const buf = await renderToBuffer(<AkademikDoc models={models} />);
  return buf as Buffer;
}

export async function generateRaporKeasramaanBuffer(
  models: RaporModel[],
  opts: { compact?: boolean } = {}
): Promise<Buffer> {
  const buf = await renderToBuffer(<KeasramaanDoc models={models} compact={opts.compact ?? false} />);
  return buf as Buffer;
}
