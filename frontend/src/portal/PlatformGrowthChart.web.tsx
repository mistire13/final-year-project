import React, { useMemo, useState } from "react";
import {
  CategoryScale,
  Chart as ChartJS,
  Filler,
  Legend,
  LineController,
  LineElement,
  LinearScale,
  PointElement,
  Tooltip,
  type ChartData,
  type ChartOptions,
  type ScriptableContext,
  type TooltipItem,
} from "chart.js";
import { Line } from "react-chartjs-2";
import { Card } from "./ui.web";
import { useLanguage } from "../context/LanguageContext";
import { formatCurrencyETB } from "../i18n";
import type { PlatformRevenueData } from "./SuperAdminRevenue.web";

ChartJS.register(
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  LineController,
  Filler,
  Tooltip,
  Legend,
);

type GrowthMode = "both" | "revenue" | "users";

function areaFill(topColor: string, bottomColor: string) {
  return (context: ScriptableContext<"line">) => {
    const { chart } = context;
    const { chartArea, ctx } = chart;
    if (!chartArea) return topColor;
    const gradient = ctx.createLinearGradient(0, chartArea.top, 0, chartArea.bottom);
    gradient.addColorStop(0, topColor);
    gradient.addColorStop(1, bottomColor);
    return gradient;
  };
}

export function PlatformGrowthChart({
  revenue,
  loading,
}: {
  revenue: PlatformRevenueData | null;
  loading?: boolean;
}) {
  const { locale } = useLanguage();
  const isAm = locale === "am";
  const [mode, setMode] = useState<GrowthMode>("both");

  const points = useMemo(() => {
    const revMap = new Map(
      (revenue?.monthly_trend || []).map((m) => [m.month, m]),
    );
    const userMap = new Map(
      (revenue?.user_monthly_trend || []).map((m) => [m.month, m]),
    );
    const months = Array.from(
      new Set([...revMap.keys(), ...userMap.keys()]),
    ).sort();
    return months.map((month) => {
      const r = revMap.get(month);
      const u = userMap.get(month);
      return {
        month,
        label: r?.label || u?.label || month,
        revenue: Number(r?.total_etb || 0),
        paymentsCount: Number(r?.payments_count || 0),
        cumulativeUsers: Number(u?.cumulative_users || 0),
        newUsers: Number(u?.new_users || 0),
        cumulativeDaycares: Number(u?.cumulative_daycares || 0),
      };
    });
  }, [revenue]);

  const chartData = useMemo<ChartData<"line">>(() => {
    const labels = points.map((p) => p.label);
    const datasets: ChartData<"line">["datasets"] = [];

    if (mode === "both" || mode === "revenue") {
      datasets.push({
        label: isAm ? "ገቢ (ETB)" : "Revenue (ETB)",
        data: points.map((p) => p.revenue),
        yAxisID: "y",
        borderColor: "#417B61",
        backgroundColor: areaFill("rgba(65, 123, 97, 0.22)", "rgba(65, 123, 97, 0.01)"),
        borderWidth: 2.5,
        pointRadius: 4,
        pointHoverRadius: 6,
        pointBackgroundColor: "#417B61",
        pointBorderColor: "#ffffff",
        pointBorderWidth: 2,
        tension: 0.35,
        fill: true,
      });
    }

    if (mode === "both" || mode === "users") {
      datasets.push({
        label: isAm ? "ጠቅላላ ተጠቃሚዎች" : "Total Users",
        data: points.map((p) => p.cumulativeUsers),
        yAxisID: mode === "both" ? "y1" : "y",
        borderColor: "#10263B",
        backgroundColor: areaFill("rgba(16, 38, 59, 0.16)", "rgba(16, 38, 59, 0.01)"),
        borderWidth: 2.5,
        pointRadius: 4,
        pointHoverRadius: 6,
        pointBackgroundColor: "#10263B",
        pointBorderColor: "#ffffff",
        pointBorderWidth: 2,
        tension: 0.35,
        fill: mode === "users",
      });
    }

    return { labels, datasets };
  }, [points, mode, isAm]);

  const options = useMemo<ChartOptions<"line">>(
    () => ({
      responsive: true,
      maintainAspectRatio: false,
      interaction: { mode: "index", intersect: false },
      plugins: {
        legend: {
          display: true,
          position: "bottom",
          align: "start",
          labels: {
            usePointStyle: true,
            pointStyle: "circle",
            boxWidth: 8,
            boxHeight: 8,
            padding: 14,
            color: "#475569",
            font: { family: "Quicksand, sans-serif", size: 12, weight: 600 },
          },
        },
        tooltip: {
          backgroundColor: "#0f2438",
          titleColor: "#ffffff",
          bodyColor: "#e2e8f0",
          footerColor: "#cbd5e1",
          padding: 12,
          cornerRadius: 10,
          usePointStyle: true,
          callbacks: {
            label: (ctx: TooltipItem<"line">) => {
              const p = points[ctx.dataIndex];
              if (!p) return "";
              const isRev =
                mode === "revenue" || (mode === "both" && ctx.datasetIndex === 0);
              if (isRev) {
                return ` ${formatCurrencyETB(p.revenue, locale)} (${p.paymentsCount} ${
                  isAm ? "ክፍያዎች" : "payments"
                })`;
              }
              return ` ${p.cumulativeUsers} ${
                isAm ? "ተጠቃሚዎች" : "users"
              } (+${p.newUsers} ${isAm ? "አዲስ" : "new"})`;
            },
            afterBody: (items: TooltipItem<"line">[]) => {
              const idx = items[0]?.dataIndex;
              if (idx == null || !points[idx]) return [];
              const p = points[idx];
              return mode === "revenue"
                ? []
                : [`${isAm ? "ዴይኬሮች" : "Daycares"}: ${p.cumulativeDaycares}`];
            },
          },
        },
      },
      scales: {
        x: {
          grid: { display: false },
          ticks: { color: "#64748b", font: { size: 11, weight: 600 } },
        },
        y: {
          type: "linear",
          position: "left",
          beginAtZero: true,
          grid: { color: "rgba(148, 163, 184, 0.16)" },
          ticks: {
            color: mode === "users" ? "#10263B" : "#417B61",
            font: { size: 11, weight: 600 },
            precision: 0,
            callback: (val) =>
              mode === "users"
                ? String(val)
                : Number(val) >= 1000
                  ? `${Math.round(Number(val) / 100) / 10}k`
                  : String(val),
          },
          title: {
            display: true,
            text: mode === "users" ? (isAm ? "ተጠቃሚዎች" : "Users") : "ETB",
            color: mode === "users" ? "#10263B" : "#417B61",
            font: { size: 11, weight: 700 },
          },
        },
        ...(mode === "both"
          ? {
              y1: {
                type: "linear" as const,
                position: "right" as const,
                beginAtZero: true,
                grid: { drawOnChartArea: false },
                ticks: {
                  color: "#10263B",
                  font: { size: 11, weight: 600 },
                  precision: 0,
                },
                title: {
                  display: true,
                  text: isAm ? "ተጠቃሚዎች" : "Users",
                  color: "#10263B",
                  font: { size: 11, weight: 700 },
                },
              },
            }
          : {}),
      },
    }),
    [points, mode, isAm, locale],
  );

  const tabs: Array<{ key: GrowthMode; label: string }> = [
    { key: "both", label: isAm ? "ሁለቱም" : "Both" },
    { key: "revenue", label: isAm ? "ገቢ" : "Revenue" },
    { key: "users", label: isAm ? "ተጠቃሚዎች" : "Users" },
  ];

  return (
    <Card
      title={isAm ? "የመድረክ እድገት (ገቢ እና ተጠቃሚዎች)" : "Platform Growth"}
      action={
        <div
          role="tablist"
          aria-label={isAm ? "የእድገት ግራፍ እይታ" : "Growth chart view"}
          style={{
            display: "inline-flex",
            background: "#F4F2EC",
            borderRadius: 10,
            padding: 3,
            gap: 2,
          }}
        >
          {tabs.map((tab) => {
            const active = mode === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setMode(tab.key)}
                style={{
                  border: "none",
                  borderRadius: 8,
                  padding: "5px 11px",
                  fontSize: 12,
                  fontWeight: 700,
                  cursor: "pointer",
                  background: active ? "#10263B" : "transparent",
                  color: active ? "#ffffff" : "#525B68",
                  transition: "background 150ms ease, color 150ms ease",
                }}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      }
    >
      {loading && !points.length ? (
        <div style={{ height: 250, display: "flex", alignItems: "center", justifyContent: "center", color: "#64748b", fontSize: 13 }}>
          {isAm ? "የእድገት መረጃን በመጫን ላይ..." : "Loading growth metrics..."}
        </div>
      ) : points.length === 0 ? (
        <div style={{ height: 250, display: "flex", alignItems: "center", justifyContent: "center", color: "#64748b", fontSize: 13 }}>
          {isAm ? "እስካሁን የእድገት መረጃ የለም።" : "No growth history recorded yet."}
        </div>
      ) : (
        <div style={{ height: 255, position: "relative" }}>
          <Line data={chartData} options={options} />
        </div>
      )}
    </Card>
  );
}

