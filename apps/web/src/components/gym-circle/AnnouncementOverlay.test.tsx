/**
 * @vitest-environment jsdom
 */
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { announcementDismissalStorageKey } from "./social/announcements";
import { AnnouncementOverlay } from "./AnnouncementOverlay";

const serviceMocks = vi.hoisted(() => ({
  markContextualHintSeen: vi.fn(),
}));

vi.mock("@gym-circle/core/hooks", () => ({
  useGymCircleServices: () => ({
    profiles: {
      markContextualHintSeen: serviceMocks.markContextualHintSeen,
    },
  }),
}));

vi.mock("react-i18next", () => ({
  useTranslation: () => ({
    t: (key: string, values?: { current?: number; total?: number }) => {
      const labels: Record<string, string> = {
        "announcements.closeAria": "Fechar comunicado",
        "announcements.gotIt": "Entendi",
        "announcements.next": "Próximo",
        "announcements.previous": "Voltar",
        "announcements.mediaCarousel.eyebrow": "Novidades no carrossel",
        "announcements.mediaCarousel.title": "Seu carrossel, do seu jeito",
        "announcements.mediaCarousel.captions.title":
          "Uma legenda para cada foto ou vídeo",
        "announcements.mediaCarousel.captions.body": "Legenda por mídia",
        "announcements.mediaCarousel.captions.imageAlt":
          "Exemplo de legendas",
        "announcements.mediaCarousel.reorder.title":
          "Mude a ordem antes de publicar",
        "announcements.mediaCarousel.reorder.body": "Reordene as mídias",
        "announcements.mediaCarousel.reorder.imageAlt":
          "Exemplo de reordenação",
      };
      if (key === "announcements.step") {
        return `${values?.current} de ${values?.total}`;
      }
      return labels[key] ?? key;
    },
  }),
}));

vi.mock("next/image", () => ({
  default: ({ alt }: { alt: string }) => <span aria-label={alt} role="img" />,
}));

vi.mock("./design-system/BrandMark", () => ({
  BrandMark: () => <span aria-hidden="true">GC</span>,
}));

async function renderAnnouncement(userId = "user-a") {
  const rendered = render(
    <AnnouncementOverlay currentUserId={userId} seen={{}} />,
  );
  await screen.findByRole("dialog");
  return rendered;
}

describe("AnnouncementOverlay", () => {
  beforeEach(() => {
    window.localStorage.clear();
    serviceMocks.markContextualHintSeen.mockReset();
    serviceMocks.markContextualHintSeen.mockResolvedValue(undefined);
    vi.stubGlobal("requestAnimationFrame", (callback: FrameRequestCallback) => {
      callback(0);
      return 1;
    });
    vi.stubGlobal("cancelAnimationFrame", vi.fn());
  });

  it("mostra os dois passos e só conclui no último", async () => {
    await renderAnnouncement();

    expect(
      screen.getByRole("heading", {
        name: "Uma legenda para cada foto ou vídeo",
      }),
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Próximo" }));

    expect(
      screen.getByRole("heading", {
        name: "Mude a ordem antes de publicar",
      }),
    ).toBeInTheDocument();
    expect(serviceMocks.markContextualHintSeen).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole("button", { name: "Entendi" }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(serviceMocks.markContextualHintSeen).toHaveBeenCalledOnce();
  });

  it("persiste antes do sync e não reaparece no mesmo aparelho se o banco falhar", async () => {
    serviceMocks.markContextualHintSeen.mockRejectedValue(
      new Error("offline"),
    );
    const first = await renderAnnouncement();

    fireEvent.click(
      screen.getByRole("button", { name: "Fechar comunicado" }),
    );
    expect(
      window.localStorage.getItem(
        announcementDismissalStorageKey(
          "user-a",
          "announcement.2026-08-10.media-carousel-captions-order.release-1",
        ),
      ),
    ).toBe("true");

    first.unmount();
    render(<AnnouncementOverlay currentUserId="user-a" seen={{}} />);
    await act(async () => undefined);
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("não compartilha a dispensa com outra conta no mesmo aparelho", async () => {
    const first = await renderAnnouncement("user-a");
    fireEvent.click(
      screen.getByRole("button", { name: "Fechar comunicado" }),
    );
    first.unmount();

    render(<AnnouncementOverlay currentUserId="user-b" seen={{}} />);
    expect(await screen.findByRole("dialog")).toBeInTheDocument();
  });

  it("fecha com Escape, restaura o scroll e devolve o foco", async () => {
    const opener = document.createElement("button");
    document.body.appendChild(opener);
    opener.focus();
    const rendered = await renderAnnouncement();

    expect(document.body.style.overflow).toBe("hidden");
    fireEvent.keyDown(window, { key: "Escape" });
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    await waitFor(() => expect(document.body.style.overflow).toBe(""));
    expect(document.activeElement).toBe(opener);

    rendered.unmount();
    opener.remove();
  });
});
