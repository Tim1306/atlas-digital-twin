import { useI18n } from "vue-i18n";
import { labEnglish } from "./lab";
const entries = Object.entries(labEnglish).sort(
  (a, b) => b[0].length - a[0].length,
);
export function translateLab(value: unknown, language: string): string {
  const text = String(value ?? "");
  if (language !== "en") return text.replace(/演示/g, "").replace(/示例/g, "参考");
  if (labEnglish[text]) return labEnglish[text];
  let result = text;
  for (const [source, target] of entries)
    if (result.includes(source)) result = result.split(source).join(target);
  return result;
}
export function useLabText() {
  const { locale } = useI18n();
  return (value: unknown) => translateLab(value, locale.value);
}
