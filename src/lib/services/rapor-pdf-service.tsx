// Generator PDF Rapor (Akademik & Keasramaan) memakai @react-pdf/renderer
// (server-side, tanpa headless browser). Tiap RaporModel = satu siswa; satu
// Document bisa memuat banyak siswa (ekspor per-kelas).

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

const C = {
  ink: "#111827",
  sub: "#374151",
  muted: "#6B7280",
  border: "#9CA3AF",
  line: "#D1D5DB",
  headBg: "#F3F4F6",
  white: "#FFFFFF",
};

const s = StyleSheet.create({
  page: {
    paddingTop: 28,
    paddingBottom: 46,
    paddingHorizontal: 36,
    fontFamily: "Helvetica",
    fontSize: 10,
    color: C.sub,
    lineHeight: 1.35,
  },
  kop: { borderBottomWidth: 1.5, borderBottomColor: C.ink, paddingBottom: 8, marginBottom: 12 },
  kopTitle: { fontFamily: "Helvetica-Bold", fontSize: 13, color: C.ink, textAlign: "center", letterSpacing: 1 },
  kopMeta: { marginTop: 8 },
  kopLine: { fontSize: 9.5, color: C.sub, marginBottom: 1 },
  bold: { fontFamily: "Helvetica-Bold", color: C.ink },
  sectionTitle: { fontFamily: "Helvetica-Bold", fontSize: 10.5, color: C.ink, marginTop: 6, marginBottom: 6, letterSpacing: 0.5 },
  // Info table (2 kolom)
  infoRow: { flexDirection: "row", borderWidth: 1, borderTopWidth: 0, borderColor: C.line },
  infoRowFirst: { borderTopWidth: 1 },
  infoLabel: { width: "38%", padding: 5, backgroundColor: C.headBg, fontSize: 9 },
  infoValue: { width: "62%", padding: 5, fontSize: 9, fontFamily: "Helvetica-Bold", color: C.ink },
  // Identitas siswa (bernomor)
  idRow: { flexDirection: "row", borderBottomWidth: 1, borderColor: C.line },
  idNo: { width: 22, padding: 4, fontSize: 9, color: C.muted },
  idLabel: { width: "44%", padding: 4, fontSize: 9 },
  idValue: { flex: 1, padding: 4, fontSize: 9, fontFamily: "Helvetica-Bold", color: C.ink },
  fotoBox: { width: 75, height: 100, borderWidth: 1, borderColor: C.border, alignItems: "center", justifyContent: "center" },
  // Tabel indikator
  tHead: { flexDirection: "row", backgroundColor: C.headBg, borderWidth: 1, borderColor: C.border },
  th: { fontFamily: "Helvetica-Bold", fontSize: 9, padding: 5, color: C.ink },
  tRow: { flexDirection: "row", borderWidth: 1, borderTopWidth: 0, borderColor: C.line },
  td: { fontSize: 9, padding: 5 },
  // Kotak catatan
  noteBox: { borderWidth: 1, borderColor: C.line, minHeight: 46, padding: 6, marginBottom: 10 },
  // Tanda tangan
  signWrap: { flexDirection: "row", justifyContent: "space-between", marginTop: 26 },
  signCol: { width: "32%", alignItems: "center" },
  signRole: { fontSize: 9, textAlign: "center", marginBottom: 44 },
  signName: { fontSize: 9, fontFamily: "Helvetica-Bold", color: C.ink, textAlign: "center" },
  signNip: { fontSize: 8, color: C.muted, textAlign: "center", marginTop: 1 },
  footer: { position: "absolute", bottom: 22, left: 36, right: 36, flexDirection: "row", justifyContent: "space-between", borderTopWidth: 1, borderTopColor: C.line, paddingTop: 4 },
  footerText: { fontSize: 7.5, color: C.muted },
});

const D = (v: string | undefined | null) => (v && String(v).trim() ? String(v) : "-");

function Kop({ model }: { model: RaporModel }) {
  const title = model.reportType === "keasramaan" ? "RAPOR KEASRAMAAN" : "RAPOR PESERTA DIDIK";
  return (
    <View style={s.kop}>
      <Text style={s.kopTitle}>{title}</Text>
      <View style={s.kopMeta}>
        <Text style={s.kopLine}>
          Nama Siswa: <Text style={s.bold}>{D(model.student.nama)}</Text>
        </Text>
        <Text style={s.kopLine}>Semester: {D(model.semester)}</Text>
        <Text style={s.kopLine}>Nama Sekolah: {D(model.school.nama)}</Text>
      </View>
    </View>
  );
}

function Footer({ model }: { model: RaporModel }) {
  return (
    <View style={s.footer} fixed>
      <Text style={s.footerText}>
        {D(model.school.nama)} · Dicetak: {formatTanggalIndo(model.generatedAt)}
      </Text>
      <Text style={s.footerText} render={({ pageNumber, totalPages }) => `Halaman ${pageNumber} dari ${totalPages}`} />
    </View>
  );
}

function IdentitasSekolah({ model }: { model: RaporModel }) {
  const sc = model.school;
  const rows: [string, string][] = [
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
  ];
  return (
    <View>
      <Text style={s.sectionTitle}>IDENTITAS SATUAN PENDIDIKAN</Text>
      {rows.map(([l, v], i) => (
        <View key={l} style={[s.infoRow, ...(i === 0 ? [s.infoRowFirst] : [])]}>
          <Text style={s.infoLabel}>{l}</Text>
          <Text style={s.infoValue}>{D(v)}</Text>
        </View>
      ))}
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
      <Text style={s.sectionTitle}>IDENTITAS PESERTA DIDIK</Text>
      <View style={{ flexDirection: "row" }}>
        <View style={{ flex: 1, borderTopWidth: 1, borderColor: C.line }}>
          {rows.map(([l, v], i) => (
            <View key={i} style={s.idRow}>
              <Text style={s.idNo}>{i + 1}.</Text>
              <Text style={s.idLabel}>{l}</Text>
              <Text style={s.idValue}>{D(v)}</Text>
            </View>
          ))}
        </View>
        <View style={{ width: 95, alignItems: "center", paddingTop: 4 }}>
          <View style={s.fotoBox}>
            {st.foto_url ? (
              // eslint-disable-next-line jsx-a11y/alt-text -- @react-pdf Image bukan <img> HTML
              <Image src={st.foto_url} style={{ width: 73, height: 98 }} />
            ) : (
              <Text style={{ fontSize: 8, color: C.muted }}>FOTO 3x4</Text>
            )}
          </View>
        </View>
      </View>

      <View style={{ alignItems: "flex-end", marginTop: 18 }} wrap={false}>
        <Text style={{ fontSize: 9 }}>Kepala Sekolah</Text>
        <Text style={[s.bold, { fontSize: 9, marginTop: 42 }]}>{D(sc.kepala_sekolah_nama)}</Text>
        {sc.kepala_sekolah_nip ? (
          <Text style={s.signNip}>NIP. {sc.kepala_sekolah_nip}</Text>
        ) : null}
      </View>
    </View>
  );
}

function NoteBox({ text }: { text: string }) {
  return (
    <View style={s.noteBox}>
      <Text style={{ fontSize: 9, color: C.ink }}>{text && text.trim() ? text : "-"}</Text>
    </View>
  );
}

function Signatures({
  cols,
}: {
  cols: { role: string; name: string; nip?: string }[];
}) {
  return (
    <View style={s.signWrap} wrap={false}>
      {cols.map((c, i) => (
        <View key={i} style={s.signCol}>
          <Text style={s.signRole}>{c.role}</Text>
          <Text style={s.signName}>{c.name && c.name.trim() ? c.name : "(........................)"}</Text>
          {c.nip ? <Text style={s.signNip}>NIP. {c.nip}</Text> : null}
        </View>
      ))}
    </View>
  );
}

function CatatanAkademik({ model }: { model: RaporModel }) {
  const a = model.akademik;
  const sc = model.school;
  const ortuWali = model.student.wali_nama || model.student.ayah_nama;
  return (
    <View>
      <Text style={s.sectionTitle}>CATATAN WALI KELAS</Text>
      <NoteBox text={a.catatan_wali_kelas} />

      <Text style={s.sectionTitle}>KEPUTUSAN KENAIKAN KELAS/KELULUSAN</Text>
      <View style={[s.noteBox, { minHeight: 30 }]}>
        <Text style={{ fontSize: 9, color: C.ink }}>
          Status: <Text style={s.bold}>{D(a.keputusan)}</Text>
        </Text>
        <Text style={{ fontSize: 9, color: C.ink, marginTop: 4 }}>
          Catatan Tambahan: {D(a.catatan_tambahan)}
        </Text>
      </View>

      <Signatures
        cols={[
          { role: "Orang Tua/Wali", name: ortuWali },
          { role: "Wali Kelas", name: a.wali_kelas_nama },
          { role: "Mengetahui,\nKepala Sekolah", name: sc.kepala_sekolah_nama, nip: sc.kepala_sekolah_nip },
        ]}
      />
    </View>
  );
}

function NilaiAkademik({ model }: { model: RaporModel }) {
  const rows = model.akademik.nilai;
  return (
    <View>
      <Text style={s.sectionTitle}>NILAI AKADEMIK</Text>
      <View style={s.tHead} fixed>
        <Text style={[s.th, { width: "45%" }]}>Mata Pelajaran</Text>
        <Text style={[s.th, { width: "15%", textAlign: "center" }]}>Nilai</Text>
        <Text style={[s.th, { width: "40%" }]}>Deskripsi</Text>
      </View>
      {rows.length === 0 ? (
        <View style={s.tRow}>
          <Text style={[s.td, { width: "100%", color: C.muted }]}>Belum ada nilai.</Text>
        </View>
      ) : (
        rows.map((n, i) => (
          <View key={i} style={s.tRow} wrap={false}>
            <Text style={[s.td, { width: "45%" }]}>{D(n.mapel)}</Text>
            <Text style={[s.td, { width: "15%", textAlign: "center", fontFamily: "Helvetica-Bold", color: C.ink }]}>{D(n.nilai)}</Text>
            <Text style={[s.td, { width: "40%" }]}>{D(n.deskripsi)}</Text>
          </View>
        ))
      )}
    </View>
  );
}

function Indikator({ model }: { model: RaporModel }) {
  return (
    <View>
      <Text style={s.sectionTitle}>INDIKATOR SIKAP &amp; PERILAKU</Text>
      <View style={s.tHead} fixed>
        <Text style={[s.th, { width: "45%" }]}>Indikator</Text>
        <Text style={[s.th, { width: "15%", textAlign: "center" }]}>Predikat</Text>
        <Text style={[s.th, { width: "40%" }]}>Deskripsi</Text>
      </View>
      {model.keasramaan.indikator.map((it, i) => (
        <View key={i} style={s.tRow} wrap={false}>
          <Text style={[s.td, { width: "45%" }]}>{it.indikator}</Text>
          <Text style={[s.td, { width: "15%", textAlign: "center", fontFamily: "Helvetica-Bold", color: C.ink }]}>{D(it.predikat)}</Text>
          <Text style={[s.td, { width: "40%" }]}>{D(it.deskripsi)}</Text>
        </View>
      ))}
    </View>
  );
}

function CatatanAsrama({ model }: { model: RaporModel }) {
  const k = model.keasramaan;
  const sc = model.school;
  return (
    <View>
      <Text style={s.sectionTitle}>CATATAN WALI ASRAMA</Text>
      <NoteBox text={k.catatan} />
      <Signatures
        cols={[
          { role: "Wali Asuh", name: k.wali_asuh_nama },
          { role: "Wali Asrama", name: k.wali_asrama_nama },
          { role: "Mengetahui,\nKepala Sekolah", name: sc.kepala_sekolah_nama, nip: sc.kepala_sekolah_nip },
        ]}
      />
    </View>
  );
}

function AkademikDoc({ models }: { models: RaporModel[] }) {
  return (
    <Document title="Rapor Akademik" author="Ujian CBT">
      {models.map((m, idx) => (
        <React.Fragment key={idx}>
          <Page size="A4" style={s.page}>
            <Kop model={m} />
            <IdentitasSekolah model={m} />
            <Footer model={m} />
          </Page>
          <Page size="A4" style={s.page}>
            <Kop model={m} />
            <IdentitasSiswa model={m} />
            <Footer model={m} />
          </Page>
          <Page size="A4" style={s.page}>
            <Kop model={m} />
            <NilaiAkademik model={m} />
            <Footer model={m} />
          </Page>
          <Page size="A4" style={s.page}>
            <Kop model={m} />
            <CatatanAkademik model={m} />
            <Footer model={m} />
          </Page>
        </React.Fragment>
      ))}
    </Document>
  );
}

function KeasramaanDoc({ models }: { models: RaporModel[] }) {
  return (
    <Document title="Rapor Keasramaan" author="Ujian CBT">
      {models.map((m, idx) => (
        <React.Fragment key={idx}>
          <Page size="A4" style={s.page}>
            <Kop model={m} />
            <IdentitasSekolah model={m} />
            <Footer model={m} />
          </Page>
          <Page size="A4" style={s.page}>
            <Kop model={m} />
            <IdentitasSiswa model={m} />
            <Footer model={m} />
          </Page>
          <Page size="A4" style={s.page}>
            <Kop model={m} />
            <Indikator model={m} />
            <Footer model={m} />
          </Page>
          <Page size="A4" style={s.page}>
            <Kop model={m} />
            <CatatanAsrama model={m} />
            <Footer model={m} />
          </Page>
        </React.Fragment>
      ))}
    </Document>
  );
}

export async function generateRaporAkademikBuffer(models: RaporModel[]): Promise<Buffer> {
  const buf = await renderToBuffer(<AkademikDoc models={models} />);
  return buf as Buffer;
}

export async function generateRaporKeasramaanBuffer(models: RaporModel[]): Promise<Buffer> {
  const buf = await renderToBuffer(<KeasramaanDoc models={models} />);
  return buf as Buffer;
}
