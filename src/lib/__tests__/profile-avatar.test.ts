import { describe, expect, it } from "vitest";
import { avatarFileName, ownAvatarPath } from "@/lib/profile-avatar";

const SUPA = "https://abc.supabase.co";
const USER = "11111111-2222-3333-4444-555555555555";
const pub = (path: string) => `${SUPA}/storage/v1/object/public/question-images/${path}`;

describe("avatarFileName", () => {
  it("unik per unggahan, di bawah avatars/<userId>-", () => {
    expect(avatarFileName(USER, "image/webp", 1700000000000, "abc123")).toBe(
      `avatars/${USER}-1700000000000-abc123.webp`
    );
    expect(avatarFileName(USER, "image/jpeg", 1, "x")).toMatch(/\.jpg$/);
    expect(avatarFileName(USER, "image/png", 1, "x")).toMatch(/\.png$/);
  });
});

describe("ownAvatarPath", () => {
  it("mengembalikan path foto milik pengguna sendiri", () => {
    expect(ownAvatarPath(pub(`avatars/${USER}-1-a.webp`), USER, SUPA)).toBe(`avatars/${USER}-1-a.webp`);
  });
  it("menolak foto pengguna lain, gambar soal, host lain, dan URL rusak", () => {
    expect(ownAvatarPath(pub(`avatars/99999999-0000-0000-0000-000000000000-1-a.webp`), USER, SUPA)).toBeNull();
    expect(ownAvatarPath(pub(`1700-abc.png`), USER, SUPA)).toBeNull();
    expect(ownAvatarPath(`https://evil.example/storage/v1/object/public/question-images/avatars/${USER}-1.webp`, USER, SUPA)).toBeNull();
    expect(ownAvatarPath(pub(`avatars/${USER}-../../x.png`), USER, SUPA)).toBeNull();
    expect(ownAvatarPath("bukan url", USER, SUPA)).toBeNull();
    expect(ownAvatarPath(null, USER, SUPA)).toBeNull();
  });
});
