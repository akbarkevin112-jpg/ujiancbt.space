import { describe, it, expect } from "vitest";
import { parseDocxStructured } from "../docx-structured";

describe("parseDocxStructured — Word auto-numbering", () => {
  it("flat list + kunci di blok akhir", () => {
    const html =
      "<ol>" +
      "<li>Ibukota Indonesia?</li><li>Jakarta</li><li>Bandung</li><li>Surabaya</li>" +
      "<li>Sebelum uang, manusia memakai sistem barter untuk memenuhi kebutuhan...</li><li>opa</li><li>opb</li>" +
      "</ol>" +
      "<p>KUNCI JAWABAN</p><p>1. a</p><p>2. b</p>";
    const qs = parseDocxStructured(html);
    expect(qs).toHaveLength(2);
    expect(qs[0].jenis).toBe("pilihan_ganda");
    expect(qs[0].nomor).toBe(1);
    expect(qs[0].options).toHaveLength(3);
    expect(qs[0].kunci).toBe("A");
    expect(qs[1].kunci).toBe("B");
  });

  it("kunci dari opsi yang di-bold", () => {
    const html =
      "<ol><li>Pernyataan manakah yang benar tentang inflasi?</li>" +
      "<li>Pernyataan satu salah</li>" +
      "<li><strong>Pernyataan dua benar sekali</strong></li>" +
      "<li>Pernyataan tiga salah</li></ol>";
    const [q] = parseDocxStructured(html);
    expect(q.kunci).toBe("B");
    expect(q.options[1].is_correct).toBe(true);
  });

  it("ganda kompleks bila >=2 opsi bold", () => {
    const html =
      "<ol><li>Pilih bilangan genap berikut ini?</li>" +
      "<li><strong>Dua adalah genap</strong></li>" +
      "<li>Tiga adalah ganjil</li>" +
      "<li><strong>Empat adalah genap</strong></li></ol>";
    const [q] = parseDocxStructured(html);
    expect(q.jenis).toBe("ganda_kompleks");
    expect(q.kunci_list).toEqual(["A", "C"]);
  });

  it("kunci inline di bawah soal", () => {
    const html = "<ol><li>Apa warna langit?</li><li>Merah</li><li>Biru</li></ol><p>Kunci: B</p>";
    const [q] = parseDocxStructured(html);
    expect(q.kunci).toBe("B");
  });

  it("opsi nested di dalam stem", () => {
    const html =
      "<ol><li>Soal dengan opsi bersarang?" +
      "<ol><li>opsi satu</li><li><strong>opsi dua benar</strong></li><li>opsi tiga</li></ol>" +
      "</li></ol>";
    const [q] = parseDocxStructured(html);
    expect(q.teks_soal).toBe("Soal dengan opsi bersarang?");
    expect(q.options).toHaveLength(3);
    expect(q.kunci).toBe("B");
  });

  it("benar/salah terdeteksi", () => {
    const html = "<ol><li>Bumi berbentuk bulat?</li><li>Benar</li><li>Salah</li></ol><p>1. a</p>";
    // tanpa header KUNCI JAWABAN, '1. a' tak dianggap kunci; pakai bold/inline.
    const html2 = "<ol><li>Bumi berbentuk bulat?</li><li><strong>Benar</strong></li><li>Salah</li></ol>";
    expect(parseDocxStructured(html)[0].jenis).toBe("benar_salah");
    const [q2] = parseDocxStructured(html2);
    expect(q2.jenis).toBe("benar_salah");
    expect(q2.kunci).toBe("A");
  });

  it("benar/salah dengan kunci inline singkatan huruf (B/S) — bukan huruf posisi opsi", () => {
    const htmlBenar = "<ol><li>Bumi berbentuk bulat?</li><li>Benar</li><li>Salah</li></ol><p>Kunci: B</p>";
    const [qBenar] = parseDocxStructured(htmlBenar);
    expect(qBenar.jenis).toBe("benar_salah");
    expect(qBenar.options[0].is_correct).toBe(true); // "Benar"
    expect(qBenar.options[1].is_correct).toBe(false); // "Salah"

    const htmlSalah = "<ol><li>Bumi berbentuk bulat?</li><li>Benar</li><li>Salah</li></ol><p>Kunci: S</p>";
    const [qSalah] = parseDocxStructured(htmlSalah);
    expect(qSalah.jenis).toBe("benar_salah");
    expect(qSalah.options[0].is_correct).toBe(false); // "Benar"
    expect(qSalah.options[1].is_correct).toBe(true); // "Salah"
  });

  it("stem elipsis '….' / '……' terdeteksi", () => {
    const html = "<ol><li>Kandungan gas terbanyak di atmosfer adalah….</li><li>Oksigen</li><li>Nitrogen</li></ol>";
    const [q] = parseDocxStructured(html);
    expect(q.jenis).toBe("pilihan_ganda");
    expect(q.options).toHaveLength(2);
  });

  it("lead-in '!' tidak jadi opsi soal sebelumnya, melebur ke soal berikut", () => {
    const html =
      "<ol><li>Soal pertama yang biasa adalah …</li><li>opa</li><li>opb</li>" +
      "<li>Perhatikan gambar berikut!</li></ol>" +
      "<p>Soal kedua dari gambar adalah …</p><ol><li>opc</li><li>opd</li></ol>";
    const qs = parseDocxStructured(html);
    expect(qs).toHaveLength(2);
    expect(qs[0].options).toHaveLength(2);
    expect(qs[1].teks_soal).toContain("Perhatikan gambar berikut!");
  });

  it("opsi <p> berhuruf 'A.' (stem & opsi di paragraf, nomor dari list)", () => {
    const html =
      "<ol><li>Perhatikan contoh berikut!</li></ol>" +
      "<p>Berdasarkan hal tersebut, jawaban yang tepat adalah ....</p>" +
      "<p>A. alfa</p><p>B. beta</p><p>C. gama</p>";
    const [q] = parseDocxStructured(html);
    expect(q.options.map((o) => o.teks)).toEqual(["alfa", "beta", "gama"]);
    expect(q.teks_soal).toContain("Perhatikan contoh berikut!");
  });

  it("<ul> = stimulus (masuk stem), <ol> = opsi", () => {
    const html =
      "<p>Perhatikan daftar karya berikut:</p>" +
      "<ul><li>Patung abstrak di galeri</li><li>Meja ukir ruang tamu</li></ul>" +
      "<p>Manakah yang termasuk seni murni ....</p>" +
      "<ol><li>Pilihan nomor satu</li><li>Pilihan nomor dua</li></ol>";
    const [q] = parseDocxStructured(html);
    expect(q.teks_soal).toContain("Patung abstrak");
    expect(q.options.map((o) => o.teks)).toEqual(["Pilihan nomor satu", "Pilihan nomor dua"]);
  });

  it("tabel: opsi <br/> + kolom Jawaban jadi kunci (bukan opsi duplikat)", () => {
    const html =
      "<table><tr><td><p>Karya ini tergolong ....</p>" +
      "<p>A. seni murni asli<br/>B. seni terapan pakai<br/>C. seni kontemporer baru</p></td>" +
      "<td><p>B. seni terapan pakai</p></td><td><p>C4</p></td></tr></table>";
    const [q] = parseDocxStructured(html);
    expect(q.options.map((o) => o.teks)).toEqual(["seni murni asli", "seni terapan pakai", "seni kontemporer baru"]);
    expect(q.kunci).toBe("B");
  });

  it("kop/judul dokumen tidak masuk ke stem soal pertama", () => {
    const html =
      "<p><strong>MATA PELAJARAN GEOGRAFI</strong></p>" +
      "<p><strong>SRMA 14 KAB BANDUNG BARAT</strong></p>" +
      "<ol><li>Kandungan gas terbanyak di atmosfer adalah….</li><li>Oksigen</li><li>Nitrogen</li></ol>";
    const [q] = parseDocxStructured(html);
    expect(q.teks_soal.startsWith("Kandungan gas")).toBe(true);
  });

  it("stem berakhir 'adalah' tanpa elipsis tetap soal terpisah", () => {
    const html =
      "<ol><li>Soal satu yang lengkap adalah…</li><li>a1</li><li>a2</li>" +
      "<li>Patahan ini terbentuk akibat dua lempeng tersebut adalah</li><li>b1</li><li>b2</li></ol>";
    const qs = parseDocxStructured(html);
    expect(qs).toHaveLength(2);
    expect(qs[1].teks_soal).toContain("Patahan");
    expect(qs[1].options).toHaveLength(2);
  });

  it("label ':' pendek + sub-daftar melebur ke stem (bukan soal terpisah)", () => {
    const html =
      "<ol><li>Soal pertama biasa adalah…</li><li>a1</li><li>a2</li>" +
      "<li>Ciri-ciri awan:</li><li>warna kelabu gelap pekat</li><li>berbentuk lonceng besar</li></ol>" +
      "<p>Awan sesuai ciri tersebut adalah…</p><ol><li>Cumulus</li><li>Stratus</li></ol>";
    const qs = parseDocxStructured(html);
    expect(qs).toHaveLength(2);
    expect(qs[0].options).toHaveLength(2);
    expect(qs[1].teks_soal).toContain("Ciri-ciri awan");
    expect(qs[1].teks_soal).toContain("warna kelabu");
    expect(qs[1].options.map((o) => o.teks)).toEqual(["Cumulus", "Stratus"]);
  });

  it("blok 'Jawaban' di akhir (>=10 soal) menghentikan opsi", () => {
    let html = "";
    for (let n = 1; n <= 11; n++) {
      html += `<ol><li>Soal nomor ${n} yang benar adalah…</li><li>opa${n}</li><li>opb${n}</li></ol>`;
    }
    html += "<p><strong>Jawaban</strong></p><p><strong>A. opa1</strong></p><p><strong>B. opb2</strong></p>";
    const qs = parseDocxStructured(html);
    expect(qs).toHaveLength(11);
    expect(qs[10].options).toHaveLength(2);
  });

  it("kalimat 'Perhatikan ...' (akhiran '.') tidak jadi opsi soal sebelumnya", () => {
    const html =
      "<ol><li>Soal satu yang benar adalah…</li><li>a1</li><li>a2</li><li>a3</li><li>a4</li><li>a5</li>" +
      "<li>Perhatikan gambar di bawah.</li></ol>" +
      "<p>Soal dua dari gambar adalah…</p><ol><li>b1</li><li>b2</li></ol>";
    const qs = parseDocxStructured(html);
    expect(qs[0].options).toHaveLength(5);
    expect(qs[1].teks_soal).toContain("Perhatikan gambar di bawah");
  });

  it("baris paragraf/tabel setelah opsi tidak jadi opsi", () => {
    const html =
      "<ol><li>Soal pertama tentang pasar?</li><li>a1</li><li>a2</li><li>a3</li><li>a4</li><li>a5</li>" +
      "<li>Perhatikan data tabel permintaan dan penawaran buku tulis di bawah ini berikut</li></ol>" +
      "<p>10.000</p><p>2</p><p>10</p>" +
      "<ol><li>Berapa harga keseimbangan berdasarkan tabel di atas tersebut?</li><li>Rp2.000</li><li>Rp6.000</li></ol>";
    const qs = parseDocxStructured(html);
    expect(qs).toHaveLength(2);
    expect(qs[0].options).toHaveLength(5); // tabel/preamble tidak nyangkut jadi opsi ke-6
    expect(qs[1].teks_soal).toContain("Perhatikan data tabel");
    expect(qs[1].options).toHaveLength(2);
  });

  // ── Regresi: dokumen auto-numbering hybrid (stem = <ol><li> tunggal, opsi/kunci
  // = <p> literal). Berdasarkan file nyata "SAT BAHASA INGGRIS.docx". ──

  it("solo <li> + stimulus dialog ber-'?' melebur ke stem (bukan soal terpisah)", () => {
    const html =
      "<ol><li><strong>Read the dialogue below!</strong></li></ol>" +
      "<p>Susi: What is your favorite food?</p>" +
      "<p>Rani: I prefer fried rice.</p>" +
      "<p>Susi: Why do you prefer fried rice?</p>" +
      "<p>What food does Rani prefer?</p>" +
      "<p>A. Fried rice</p><p>B. Noodles</p><p>C. Pizza</p><p>D. Soup</p><p>E. Salad</p>" +
      "<p>Kunci: A</p>" +
      "<ol><li><strong>Read the dialogue below!</strong></li></ol>" +
      "<p>Susi: Why do you prefer fried rice?</p>" +
      "<p>Which statement shows justification?</p>" +
      "<p>A. aa</p><p>B. bb</p><p>C. cc</p><p>D. dd</p><p>E. ee</p><p>Kunci: C</p>";
    const qs = parseDocxStructured(html);
    expect(qs).toHaveLength(2);
    expect(qs[0].jenis).toBe("pilihan_ganda");
    expect(qs[0].options).toHaveLength(5);
    expect(qs[0].kunci).toBe("A");
    expect(qs[0].teks_soal).toContain("favorite food");
    expect(qs[0].teks_soal).toContain("What food does Rani prefer?");
    expect(qs[1].kunci).toBe("C");
  });

  it("solo <li> intro tanpa tanda baca ('Look at the picture') memulai soal", () => {
    const html =
      "<ol><li>Look at the picture</li></ol>" +
      "<p>The dog is ….</p>" +
      "<p>A. In the table</p><p>B. On the table</p><p>C. Under the chair</p><p>D. On the chair</p><p>E. In the box</p>" +
      "<p>Kunci: E</p>";
    const [q] = parseDocxStructured(html);
    expect(q.jenis).toBe("pilihan_ganda");
    expect(q.options).toHaveLength(5);
    expect(q.kunci).toBe("E");
    expect(q.teks_soal).toContain("Look at the picture");
    expect(q.teks_soal).toContain("The dog is");
  });

  it("flat-list: stem berakhir titik tunggal setelah soal ber-kunci = soal baru", () => {
    const html =
      "<ol><li>Pilih urutan adjective yang benar!</li></ol>" +
      "<p>A. aa</p><p>B. bb</p><p>C. cc</p><p>D. dd</p><p>E. ee</p><p>Kunci: C</p>" +
      "<ol><li>I ___ breakfast every morning.</li><li>Eat</li><li>Eats</li><li>Eating</li><li>Ate</li><li>Had eaten</li></ol>" +
      "<p>Kunci : A</p>";
    const qs = parseDocxStructured(html);
    expect(qs).toHaveLength(2);
    expect(qs[0].options).toHaveLength(5);
    expect(qs[0].kunci).toBe("C");
    expect(qs[1].teks_soal).toContain("I ___ breakfast");
    expect(qs[1].options.map((o) => o.teks)).toEqual(["Eat", "Eats", "Eating", "Ate", "Had eaten"]);
    expect(qs[1].kunci).toBe("A");
  });

  it("flat-list: opsi tanpa label berakhir elipsis tidak dipecah jadi soal", () => {
    const html =
      "<ol>" +
      "<li>Which sentence indicates showing favorite for your preference?</li>" +
      "<li>I prefer …. than …</li>" +
      "<li>Due to that reason …</li>" +
      "<li>I hope you enjoy….</li>" +
      "<li>Since ….</li>" +
      "<li>Thank you.</li>" +
      "</ol>";
    const qs = parseDocxStructured(html);
    expect(qs).toHaveLength(1);
    expect(qs[0].jenis).toBe("pilihan_ganda");
    expect(qs[0].teks_soal).toContain("Which sentence indicates");
    expect(qs[0].options.map((o) => o.teks)).toEqual([
      "I prefer …. than …",
      "Due to that reason …",
      "I hope you enjoy….",
      "Since ….",
      "Thank you.",
    ]);
  });
});
