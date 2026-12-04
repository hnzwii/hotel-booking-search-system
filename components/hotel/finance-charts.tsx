import { dateLabel, money, statuses } from "./types";
import { useI18n } from "./i18n";

type RevenuePoint = {
  bucket: string;
  paid_amount: string;
  paid_transactions: number;
};
type RoomTypeRevenue = {
  type_code: string;
  type_name: string;
  paid_amount: string;
};
type BookingStatusCount = {
  status: string;
  booking_count: number;
};
type RevenueForecast = {
  available: boolean;
  amount: string | null;
  bucket: string | null;
  historyPeriods: number;
  samplePeriods: number;
};

function RevenueChart({
  values,
  granularity,
  forecast,
}: {
  values: RevenuePoint[];
  granularity: "day" | "week";
  forecast: RevenueForecast;
}) {
  const { locale, t } = useI18n();
  const width = 760;
  const height = 220;
  const left = 96;
  const right = 12;
  const top = 14;
  const bottom = 34;
  const forecastBucket = forecast.bucket;
  const forecastValue = forecast.amount;
  const hasForecast =
    forecast.available && forecastBucket !== null && forecastValue !== null;
  const forecastAmount = Number(forecastValue ?? 0);
  const amounts = values.map((value) => Number(value.paid_amount));
  const max = Math.max(...amounts, forecastAmount, 1);
  const plotPeriods = values.length + (hasForecast ? 1 : 0);
  const points = values.map((value, index) => {
    const x =
      left + (index * (width - left - right)) / Math.max(plotPeriods - 1, 1);
    const y =
      height -
      bottom -
      (Number(value.paid_amount) / max) * (height - top - bottom);
    return { ...value, x, y };
  });
  const forecastX =
    left +
    (values.length * (width - left - right)) / Math.max(plotPeriods - 1, 1);
  const forecastY =
    height - bottom - (forecastAmount / max) * (height - top - bottom);
  const labelIndexes = new Set(
    points
      .filter(
        (_, index) =>
          index === 0 ||
          index === points.length - 1 ||
          index % Math.ceil(points.length / 6) === 0,
      )
      .map((point) => point.bucket),
  );
  return (
    <figure className="panel finance-chart">
      <figcaption>
        <h2>{t("Paid receipts and forecast")}</h2>
        <p className="muted">
          {t("Payment status: paid; grouped by")} {t(granularity)}{" "}
          {t("using payment date.")}
        </p>
      </figcaption>
      <div className="finance-chart-scroll">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          role="img"
          aria-label={`${t("Paid receipts by")} ${t(granularity)}`}
        >
          {[0, 0.5, 1].map((fraction) => {
            const y = top + fraction * (height - top - bottom);
            return (
              <g key={fraction}>
                <line
                  x1={left}
                  x2={width - right}
                  y1={y}
                  y2={y}
                  className="finance-chart-gridline"
                />
                <text
                  x={left - 8}
                  y={y + 4}
                  textAnchor="end"
                  className="finance-chart-label"
                >
                  {new Intl.NumberFormat(locale, {
                    notation: "compact",
                    maximumFractionDigits: 1,
                  }).format(max * (1 - fraction))}
                </text>
              </g>
            );
          })}
          <polyline
            points={points.map((point) => `${point.x},${point.y}`).join(" ")}
            className="finance-revenue-line"
          />
          {hasForecast && points.length > 0 && (
            <polyline
              points={`${points[points.length - 1].x},${points[points.length - 1].y} ${forecastX},${forecastY}`}
              className="finance-forecast-line"
            />
          )}
          {points.map((point) => (
            <g key={point.bucket}>
              <title>
                {dateLabel(point.bucket, locale)}
                {t(":")} {money(point.paid_amount, locale)}
              </title>
              <circle
                cx={point.x}
                cy={point.y}
                r={3.5}
                className="finance-revenue-point"
              />
              {labelIndexes.has(point.bucket) && (
                <text
                  x={point.x}
                  y={height - 9}
                  textAnchor="middle"
                  className="finance-chart-label"
                >
                  {dateLabel(point.bucket, locale)}
                </text>
              )}
            </g>
          ))}
          {hasForecast && (
            <g>
              <title>
                {t("Forecast for")} {dateLabel(forecastBucket, locale)}
                {t(":")} {money(forecastValue, locale)}
              </title>
              <circle
                cx={forecastX}
                cy={forecastY}
                r={5}
                className="finance-forecast-point"
              />
              <text
                x={forecastX}
                y={height - 9}
                textAnchor="middle"
                className="finance-chart-label"
              >
                {dateLabel(forecastBucket, locale)}
              </text>
            </g>
          )}
        </svg>
      </div>
      <div className="finance-chart-legend">
        <span>
          <i className="finance-legend-actual" />
          {t("Actual receipts")}
        </span>
        {hasForecast && (
          <span>
            <i className="finance-legend-forecast" />
            {t("Forecast")}
          </span>
        )}
      </div>
      {hasForecast ? (
        <p className="muted finance-forecast-note">
          {t("Forecast for")} {t(granularity)} {t("period starting")}{" "}
          {dateLabel(forecastBucket, locale)}
          {t(":")} {money(forecastValue, locale)}
          {t(". Calculated as the arithmetic mean of the last")}{" "}
          {forecast.samplePeriods} {granularity}{" "}
          {t(
            "buckets in this range; at least 3 buckets with paid transactions are required.",
          )}
        </p>
      ) : (
        <p className="finance-forecast-message" role="status">
          {t(
            "Forecast unavailable: at least 3 periods with paid transactions in the selected range are needed.",
          )}
        </p>
      )}
    </figure>
  );
}

function RoomTypeChart({ values }: { values: RoomTypeRevenue[] }) {
  const { locale, t } = useI18n();
  const max = Math.max(...values.map((value) => Number(value.paid_amount)), 0);
  return (
    <figure className="panel finance-chart">
      <figcaption>
        <h2>{t("Paid receipts by room type")}</h2>
        <p className="muted">
          {t("Payment status: paid; grouped by payment date.")}
        </p>
      </figcaption>
      <div
        className="finance-bar-list"
        role="img"
        aria-label={t("Receipts by room type")}
      >
        {values.map((value) => (
          <div className="finance-bar-row" key={value.type_code}>
            <span>{value.type_name}</span>
            <div className="finance-bar-track">
              <div
                className="finance-bar-fill"
                style={{
                  width: max
                    ? `${(Number(value.paid_amount) / max) * 100}%`
                    : "0%",
                }}
              />
            </div>
            <strong>{money(value.paid_amount, locale)}</strong>
          </div>
        ))}
        {!values.length && (
          <p className="muted">{t("No room types available.")}</p>
        )}
      </div>
    </figure>
  );
}

function BookingStatusChart({ values }: { values: BookingStatusCount[] }) {
  const { t } = useI18n();
  const counts = new Map(
    values.map((value) => [value.status, value.booking_count]),
  );
  const orderedStatuses = ["pending", "confirmed", "cancelled", "completed"];
  const max = Math.max(
    ...orderedStatuses.map((status) => counts.get(status) ?? 0),
    1,
  );
  return (
    <figure className="panel finance-chart">
      <figcaption>
        <h2>{t("Bookings by status")}</h2>
        <p className="muted">
          {t("All bookings created in the selected period.")}
        </p>
      </figcaption>
      <div
        className="finance-bar-list"
        role="img"
        aria-label={t("Bookings by status")}
      >
        {orderedStatuses.map((status) => {
          const count = counts.get(status) ?? 0;
          return (
            <div className="finance-bar-row" key={status}>
              <span>{t(statuses[status])}</span>
              <div className="finance-bar-track">
                <div
                  className="finance-bar-fill finance-status-fill"
                  style={{ width: `${(count / max) * 100}%` }}
                />
              </div>
              <strong>{count}</strong>
            </div>
          );
        })}
      </div>
    </figure>
  );
}

export function FinanceCharts({
  revenueSeries,
  revenueByRoomType,
  bookingStatuses,
  granularity,
  forecast,
}: {
  revenueSeries: RevenuePoint[];
  revenueByRoomType: RoomTypeRevenue[];
  bookingStatuses: BookingStatusCount[];
  granularity: "day" | "week";
  forecast: RevenueForecast;
}) {
  return (
    <section className="finance-charts">
      <RevenueChart
        values={revenueSeries}
        granularity={granularity}
        forecast={forecast}
      />
      <RoomTypeChart values={revenueByRoomType} />
      <BookingStatusChart values={bookingStatuses} />
    </section>
  );
}
