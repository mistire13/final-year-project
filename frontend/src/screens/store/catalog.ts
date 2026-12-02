import { formatCurrencyETB, getActiveLocale } from "../../i18n";

export const formatMoney = (value: number) =>
  formatCurrencyETB(value, getActiveLocale());
