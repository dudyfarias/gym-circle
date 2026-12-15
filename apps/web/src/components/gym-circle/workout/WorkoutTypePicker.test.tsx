/** @vitest-environment jsdom */
import { fireEvent, render, screen, within } from "@testing-library/react";
import { useState } from "react";
import { describe, expect, it, vi } from "vitest";
import { WorkoutTypePicker } from "./WorkoutTypePicker";

vi.mock("react-i18next", () => ({
  useTranslation: () => ({
    i18n: { language: "pt-BR" },
    t: (key: string, options?: { name?: string }) =>
      options?.name ? `${key} ${options.name}` : key,
  }),
}));

function Picker({ initial = [] }: { initial?: string[] }) {
  const [values, setValues] = useState(initial);
  return (
    <>
      <WorkoutTypePicker
        emptyLabel="Adicionar"
        onChange={setValues}
        title="Tipo de treino"
        values={values}
      />
      <ul aria-label="Valores salvos">
        {values.map((value) => <li key={value}>{value}</li>)}
      </ul>
    </>
  );
}

describe("WorkoutTypePicker", () => {
  it("combines category browsing, alias search and a custom name", () => {
    render(<Picker initial={["Corrida no parque"]} />);
    expect(screen.queryByRole("searchbox")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: /Tipo de treino/ }));

    fireEvent.change(screen.getByRole("combobox"), { target: { value: "wellness" } });
    expect(screen.queryByRole("button", { name: "HYROX" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Sauna" }));

    const search = screen.getByRole("searchbox");
    fireEvent.change(search, { target: { value: "hydrox" } });
    expect(screen.queryByRole("button", { name: /workout.sports.useCustom/ })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "HYROX" }));

    fireEvent.change(search, { target: { value: "Capoeira" } });
    fireEvent.click(screen.getByRole("button", { name: "workout.sports.useCustom Capoeira" }));

    const values = within(screen.getByRole("list", { name: "Valores salvos" }));
    expect(values.getAllByRole("listitem").map((item) => item.textContent)).toEqual([
      "Corrida no parque", "Sauna", "HYROX", "Capoeira",
    ]);
  });

  it("recognizes an existing English label and removes it without creating a duplicate", () => {
    render(<Picker initial={["Strength Training"]} />);
    fireEvent.click(screen.getByRole("button", { name: /Tipo de treino/ }));
    fireEvent.change(screen.getByRole("searchbox"), { target: { value: "musculacao" } });

    const strength = screen.getByRole("button", { name: "Musculação" });
    expect(strength).toHaveAttribute("aria-pressed", "true");
    fireEvent.click(strength);

    const values = within(screen.getByRole("list", { name: "Valores salvos" }));
    expect(values.queryByRole("listitem")).toBeNull();
  });
});
