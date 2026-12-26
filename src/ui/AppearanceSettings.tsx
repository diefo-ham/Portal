import type { Theme } from "./appearance";
import { useT } from "./i18n";
import { Select, type SelectOption } from "./Select";
import type { Appearance } from "./useAppearance";

export type AppearanceSettingsProps = {
  appearance: Pick<
    Appearance,
    "theme" | "setTheme" | "originalPdf" | "setOriginalPdf"
  >;
  /** Opens the drawer with colour, text size, corners and headings. */
  onOpenDrawer?: () => void;
};

export const AppearanceSettings = ({
  appearance,
  onOpenDrawer,
}: AppearanceSettingsProps) => {
  const t = useT();
  const themes: SelectOption<Theme>[] = [
    { value: "auto", label: t("Auto · follow system") },
    { value: "light", label: t("Light") },
    { value: "dark", label: t("Dark") },
  ];
  return (
    <section
      className="appearance-settings"
      aria-labelledby="appearance-heading"
    >
      <h2 id="appearance-heading">{t("Appearance")}</h2>
      <div className="appearance-row">
        <label className="theme-control">
          {t("Theme")}
          <Select
            aria-label={t("Theme")}
            value={appearance.theme}
            options={themes}
            onChange={appearance.setTheme}
          />
        </label>
        {onOpenDrawer && (
          <button className="ghost" onClick={onOpenDrawer}>
            {t("Color, text size and more")}
          </button>
        )}
      </div>
      <label className="pdf-preference">
        <input
          type="checkbox"
          checked={appearance.originalPdf}
          onChange={(event) => appearance.setOriginalPdf(event.target.checked)}
        />{" "}
        {t("Keep original PDF colors")}
      </label>
      <p className="small muted">
        {t(
          "PDF text and diagrams normally adapt to the reading theme. Use original colors when a figure’s colors matter; source files are unchanged.",
        )}
      </p>
    </section>
  );
};
