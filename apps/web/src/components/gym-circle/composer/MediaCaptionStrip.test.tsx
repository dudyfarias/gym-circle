/**
 * @vitest-environment jsdom
 */
import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { MediaCaptionStrip } from "./MediaCaptionStrip";

const media = [
  { imageUrl: "https://x/a.jpg", mediaType: "image" as const },
  { imageUrl: "https://x/b.jpg", mediaType: "image" as const },
  { imageUrl: "https://x/c.jpg", mediaType: "image" as const },
];

function setup(
  overrides: Partial<React.ComponentProps<typeof MediaCaptionStrip>> = {},
) {
  const props = {
    media,
    captions: { "https://x/a.jpg": "legenda A" } as Record<string, string>,
    activeIndex: 0,
    captionsEnabled: true,
    onActiveIndexChange: vi.fn(),
    onCaptionChange: vi.fn(),
    onReorder: vi.fn(),
    ...overrides,
  };
  render(<MediaCaptionStrip {...props} />);
  return props;
}

describe("MediaCaptionStrip", () => {
  it("mostra a posição atual e o contador de caracteres", () => {
    setup();
    expect(screen.getByText(/1 de 3/)).toBeInTheDocument();
    expect(screen.getByText(/9\/300/)).toBeInTheDocument();
  });

  it("tocar numa miniatura troca qual legenda é editada", () => {
    const props = setup();
    fireEvent.click(screen.getByRole("button", { name: /mídia 2 de 3/i }));
    expect(props.onActiveIndexChange).toHaveBeenCalledWith(1);
  });

  it("a miniatura ativa recebe aria-current", () => {
    setup({ activeIndex: 2 });
    expect(
      screen.getByRole("button", { name: /mídia 3 de 3/i }),
    ).toHaveAttribute("aria-current", "true");
  });

  it("editar a caixa emite a legenda da mídia ativa, por URL", () => {
    const props = setup();
    fireEvent.change(screen.getByRole("textbox"), {
      target: { value: "nova legenda" },
    });
    expect(props.onCaptionChange).toHaveBeenCalledWith(
      "https://x/a.jpg",
      "nova legenda",
    );
  });

  it("o nome acessível diz quem já tem legenda", () => {
    setup();
    expect(
      screen.getByRole("button", { name: /mídia 1 de 3, com legenda/i }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: /mídia 2 de 3, sem legenda/i }),
    ).toBeInTheDocument();
  });

  // Reordenar é independente do modo de legenda: a tira é o gerenciador de
  // mídia, não um widget de legenda.
  it("as setas reordenam mesmo com as legendas desligadas", () => {
    const props = setup({ captionsEnabled: false });
    expect(screen.queryByRole("textbox")).toBeNull();
    fireEvent.click(screen.getAllByRole("button", { name: /avançar/i })[0]);
    expect(props.onReorder).toHaveBeenCalledWith(0, 1);
  });

  it("recuar move para trás", () => {
    const props = setup();
    fireEvent.click(screen.getAllByRole("button", { name: /recuar/i })[1]);
    expect(props.onReorder).toHaveBeenCalledWith(1, 0);
  });

  it("a primeira não recua e a última não avança", () => {
    setup();
    const recuar = screen.getAllByRole("button", { name: /recuar/i });
    const avancar = screen.getAllByRole("button", { name: /avançar/i });
    expect(recuar[0]).toBeDisabled();
    expect(avancar[avancar.length - 1]).toBeDisabled();
  });

  it("com menos de 2 mídias a tira não aparece", () => {
    render(
      <MediaCaptionStrip
        media={[media[0]]}
        captions={{}}
        activeIndex={0}
        captionsEnabled
        onActiveIndexChange={vi.fn()}
        onCaptionChange={vi.fn()}
        onReorder={vi.fn()}
      />,
    );
    expect(screen.queryByRole("textbox")).toBeNull();
  });
});
