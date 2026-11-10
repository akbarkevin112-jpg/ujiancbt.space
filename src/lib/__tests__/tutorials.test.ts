import { describe, expect, it } from "vitest";
import { canWatch, getTutorial, TUTORIAL_GROUPS, TUTORIALS, tutorialEmbedUrl, tutorialsInGroup, tutorialUrl, type Tutorial } from "@/lib/tutorials";

const sample = (over: Partial<Tutorial> = {}): Tutorial => ({ ...getTutorial("B1"), ...over });

describe("canWatch", () => {
  it("video Public dan Unlisted bisa ditonton", () => {
    expect(canWatch(sample({ youtubeId: "abc12345678", status: "public" }))).toBe(true);
    expect(canWatch(sample({ youtubeId: "abc12345678", status: "unlisted" }))).toBe(true);
  });

  it("video Private atau belum terunggah tidak tampil", () => {
    expect(canWatch(sample({ youtubeId: "abc12345678", status: "private" }))).toBe(false);
    expect(canWatch(sample({ youtubeId: null, status: "public" }))).toBe(false);
  });
});

describe("daftar video", () => {
  it("id tiap video unik", () => {
    const ids = TUTORIALS.map((t) => t.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("ID YouTube berformat 11 karakter dan tidak dobel", () => {
    const ids = TUTORIALS.map((t) => t.youtubeId).filter((id): id is string => Boolean(id));
    for (const id of ids) expect(id).toMatch(/^[\w-]{11}$/);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("SOP pengawas tidak masuk halaman publik dan tidak pernah Public", () => {
    expect(TUTORIAL_GROUPS.map((g) => g.id)).not.toContain("internal");
    expect(tutorialsInGroup("internal").map((t) => t.id)).toEqual(["C3"]);
    expect(getTutorial("C3").status).not.toBe("public");
  });

  it("semua video lain masuk salah satu bagian /panduan", () => {
    const shown = TUTORIAL_GROUPS.flatMap((g) => tutorialsInGroup(g.id).map((t) => t.id));
    expect(shown).toHaveLength(TUTORIALS.length - 1);
  });
});

describe("alamat video", () => {
  const video = sample({ youtubeId: "YLafMNTRqBw", status: "public" });

  it("link berbagi memakai youtu.be", () => {
    expect(tutorialUrl(video)).toBe("https://youtu.be/YLafMNTRqBw");
  });

  it("embed memakai domain nocookie tanpa video terkait dari channel lain", () => {
    expect(tutorialEmbedUrl(video)).toBe("https://www.youtube-nocookie.com/embed/YLafMNTRqBw?autoplay=1&rel=0");
  });
});
