/**
 * @vitest-environment jsdom
 */
import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { MediaCarousel } from "./MediaCarousel";

// O slide real desenha imagem com pinch-zoom (IntersectionObserver, next/image).
// Aqui só interessa QUEM é o slide ativo, então o conteúdo vira um marcador.
vi.mock("./PinchZoomImage", () => ({
  PinchZoomImage: ({ src }: { src: string }) => <span data-src={src} />,
}));

const media = [
  { imageUrl: "https://x/a.jpg", mediaType: "image" as const },
  { imageUrl: "https://x/b.jpg", mediaType: "image" as const },
  { imageUrl: "https://x/c.jpg", mediaType: "image" as const },
];

/**
 * jsdom não rola de verdade: `clientWidth` é sempre 0 e o handler sai cedo.
 * Fixamos a largura e movemos `scrollLeft` na mão, que é exatamente o que o
 * scroll-snap do WebKit produz.
 */
function scrollTo(track: HTMLElement, slide: number, width = 400) {
  Object.defineProperty(track, "clientWidth", { value: width, configurable: true });
  track.scrollLeft = slide * width;
  fireEvent.scroll(track);
}

function trackOf(container: HTMLElement) {
  const track = container.querySelector("[data-gc-no-screen-swipe]");
  if (!track) throw new Error("trilho do carrossel não encontrado");
  return track as HTMLElement;
}

describe("MediaCarousel — índice ativo", () => {
  it("avisa o índice inicial ao montar", () => {
    const onActiveIndexChange = vi.fn();
    render(
      <MediaCarousel altText="alt" media={media} onActiveIndexChange={onActiveIndexChange} />,
    );
    expect(onActiveIndexChange).toHaveBeenCalledWith(0);
  });

  it("avisa a cada slide ao deslizar", () => {
    const onActiveIndexChange = vi.fn();
    const { container } = render(
      <MediaCarousel altText="alt" media={media} onActiveIndexChange={onActiveIndexChange} />,
    );
    const track = trackOf(container);

    scrollTo(track, 1);
    expect(onActiveIndexChange).toHaveBeenLastCalledWith(1);
    expect(screen.getByText("2/3")).toBeInTheDocument();

    scrollTo(track, 2);
    expect(onActiveIndexChange).toHaveBeenLastCalledWith(2);
  });

  // Um scroll que não cruza a metade do slide reemite o mesmo índice: se o
  // callback disparasse assim, o card recolheria o "ver mais" durante um
  // arrasto que nem trocou de foto.
  it("não repete o aviso enquanto o slide não muda", () => {
    const onActiveIndexChange = vi.fn();
    const { container } = render(
      <MediaCarousel altText="alt" media={media} onActiveIndexChange={onActiveIndexChange} />,
    );
    const track = trackOf(container);

    scrollTo(track, 1);
    onActiveIndexChange.mockClear();
    Object.defineProperty(track, "clientWidth", { value: 400, configurable: true });
    track.scrollLeft = 430; // ainda arredonda para o slide 1
    fireEvent.scroll(track);

    expect(onActiveIndexChange).not.toHaveBeenCalled();
  });

  // O componente sai cedo com 1 mídia; o efeito precisa estar declarado ANTES
  // desse return, senão a ordem dos hooks quebra entre um post e outro.
  it("com uma mídia só ainda avisa índice 0, sem quebrar hooks", () => {
    const onActiveIndexChange = vi.fn();
    render(
      <MediaCarousel
        altText="alt"
        media={[media[0]]}
        onActiveIndexChange={onActiveIndexChange}
      />,
    );
    expect(onActiveIndexChange).toHaveBeenCalledWith(0);
  });

  it("funciona sem o callback (posts que não usam legenda por mídia)", () => {
    const { container } = render(<MediaCarousel altText="alt" media={media} />);
    expect(() => scrollTo(trackOf(container), 1)).not.toThrow();
    expect(screen.getByText("2/3")).toBeInTheDocument();
  });
});
