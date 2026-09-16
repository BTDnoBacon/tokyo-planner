import { fetchTokyoWeather } from "@/lib/actions/weather";
import { fetchKrwToJpy } from "@/lib/actions/currency";

/**
 * 모바일 pill에 들어가는 한 줄 요약.
 * 두 action 모두 fetch 캐시(revalidate)를 타므로 위젯 본체와 중복 호출되지 않는다.
 */
export default async function WidgetSummary() {
  const [weather, currency] = await Promise.all([fetchTokyoWeather(), fetchKrwToJpy()]);

  if (!weather.ok && !currency.ok) return <span className="text-zinc-400">날씨·환율</span>;

  return (
    <>
      {weather.ok && <span className="font-medium text-zinc-700">{weather.data.temp}°</span>}
      {weather.ok && currency.ok && <span className="text-zinc-300">·</span>}
      {currency.ok && (
        <span className="font-medium text-zinc-700">¥{(currency.data.rate * 100).toFixed(2)}</span>
      )}
    </>
  );
}
