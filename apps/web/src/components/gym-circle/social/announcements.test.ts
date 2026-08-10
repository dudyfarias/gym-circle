import { describe, expect, it, vi } from "vitest";
import {
  announcementDismissalStorageKey,
  isAnnouncementDismissedLocally,
  persistAnnouncementDismissal,
  selectPendingAnnouncement,
  type Announcement,
} from "./announcements";

const a: Announcement = { id: "a", titleKey: "t.a", bodyKey: "b.a" };
const b: Announcement = { id: "b", titleKey: "t.b", bodyKey: "b.b" };

describe("selectPendingAnnouncement", () => {
  it("devolve o primeiro não visto", () => {
    expect(selectPendingAnnouncement([a, b], {})).toBe(a);
  });

  it("pula os já vistos", () => {
    expect(selectPendingAnnouncement([a, b], { a: "2026-08-06" })).toBe(b);
  });

  it("devolve null quando todos foram vistos", () => {
    expect(
      selectPendingAnnouncement([a, b], { a: "x", b: "y" }),
    ).toBeNull();
  });

  // Sem esta guarda o comunicado piscaria antes do perfil carregar e seria
  // marcado como visto sem a pessoa ter lido.
  it("devolve null enquanto o mapa de vistos não carregou", () => {
    expect(selectPendingAnnouncement([a, b], undefined)).toBeNull();
  });

  it("sem comunicados, devolve null", () => {
    expect(selectPendingAnnouncement([], {})).toBeNull();
  });

  it("pula o comunicado dispensado localmente enquanto o banco sincroniza", () => {
    expect(selectPendingAnnouncement([a, b], {}, new Set(["a"]))).toBe(b);
  });
});

describe("persistência local do comunicado", () => {
  it("isola a dispensa por conta e por comunicado", () => {
    expect(announcementDismissalStorageKey("user a", "notice/1")).toBe(
      "gc-announcement-dismissed-v1:user%20a:notice%2F1",
    );
    expect(announcementDismissalStorageKey("user b", "notice/1")).not.toBe(
      announcementDismissalStorageKey("user a", "notice/1"),
    );
  });

  it("grava e lê a dispensa sem compartilhar entre contas", () => {
    const values = new Map<string, string>();
    const storage = {
      getItem: (key: string) => values.get(key) ?? null,
      setItem: (key: string, value: string) => values.set(key, value),
    };

    expect(persistAnnouncementDismissal(storage, "user-a", "notice")).toBe(
      true,
    );
    expect(
      isAnnouncementDismissedLocally(storage, "user-a", "notice"),
    ).toBe(true);
    expect(
      isAnnouncementDismissedLocally(storage, "user-b", "notice"),
    ).toBe(false);
  });

  it("falha de storage nunca impede fechar o comunicado", () => {
    const getItem = vi.fn(() => {
      throw new Error("storage unavailable");
    });
    const setItem = vi.fn(() => {
      throw new Error("storage unavailable");
    });

    expect(
      isAnnouncementDismissedLocally({ getItem }, "user-a", "notice"),
    ).toBe(false);
    expect(
      persistAnnouncementDismissal({ setItem }, "user-a", "notice"),
    ).toBe(false);
  });
});
