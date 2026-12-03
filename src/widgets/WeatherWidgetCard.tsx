import { useCallback, useEffect, useState } from "react";
import {
  Sun,
  CloudSun,
  Cloud,
  CloudRain,
  CloudSnow,
  CloudLightning,
  CloudFog,
  RefreshCw,
  MapPin,
  Droplets,
  Wind,
} from "lucide-react";

const WEATHER_CITY_KEY = "teacher_widget_weather_city_v1";

interface CityOption {
  name: string;
  lat: number;
  lon: number;
}

const PRESET_CITIES: CityOption[] = [
  { name: "전주", lat: 35.8242, lon: 127.148 },
  { name: "서울", lat: 37.5665, lon: 126.978 },
  { name: "인천", lat: 37.4563, lon: 126.7052 },
  { name: "수원", lat: 37.2636, lon: 127.0286 },
  { name: "대전", lat: 36.3504, lon: 127.3845 },
  { name: "세종", lat: 36.48, lon: 127.289 },
  { name: "광주", lat: 35.1595, lon: 126.8526 },
  { name: "대구", lat: 35.8714, lon: 128.6014 },
  { name: "부산", lat: 35.1796, lon: 129.0756 },
  { name: "울산", lat: 35.5384, lon: 129.3114 },
  { name: "춘천", lat: 37.8813, lon: 127.7298 },
  { name: "청주", lat: 36.6424, lon: 127.489 },
  { name: "제주", lat: 33.4996, lon: 126.5312 },
];

interface WeatherData {
  temp: number;
  feelsLike: number;
  humidity: number;
  code: number;
  minTemp: number;
  maxTemp: number;
  precipProb: number;
  pm10: number | null;
  pm25: number | null;
  updatedAt: string;
}

function loadSavedCity(): CityOption {
  try {
    const raw = localStorage.getItem(WEATHER_CITY_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as CityOption;
      if (parsed?.name && typeof parsed.lat === "number") return parsed;
    }
  } catch {
    // ignore
  }
  return PRESET_CITIES[0]; // 기본: 전주
}

function describeWeather(code: number): { label: string; icon: React.ReactNode } {
  if (code === 0) return { label: "맑음", icon: <Sun className="w-8 h-8 text-amber-500" /> };
  if (code <= 2) return { label: "구름 조금", icon: <CloudSun className="w-8 h-8 text-amber-400" /> };
  if (code === 3) return { label: "흐림", icon: <Cloud className="w-8 h-8 text-slate-400" /> };
  if (code === 45 || code === 48) return { label: "안개", icon: <CloudFog className="w-8 h-8 text-slate-400" /> };
  if ((code >= 51 && code <= 67) || (code >= 80 && code <= 82)) {
    return { label: "비", icon: <CloudRain className="w-8 h-8 text-sky-500" /> };
  }
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) {
    return { label: "눈", icon: <CloudSnow className="w-8 h-8 text-sky-300" /> };
  }
  if (code >= 95) return { label: "뇌우", icon: <CloudLightning className="w-8 h-8 text-amber-600" /> };
  return { label: "흐림", icon: <Cloud className="w-8 h-8 text-slate-400" /> };
}

function dustGrade(val: number | null, isPm25: boolean): { text: string; cls: string } {
  if (val === null || !Number.isFinite(val)) {
    return { text: "-", cls: "bg-slate-100 text-slate-500" };
  }
  const [good, mod, bad] = isPm25 ? [15, 35, 75] : [30, 80, 150];
  if (val <= good) return { text: "좋음", cls: "bg-sky-100 text-sky-700 dark:bg-sky-950/60 dark:text-sky-300" };
  if (val <= mod) return { text: "보통", cls: "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300" };
  if (val <= bad) return { text: "나쁨", cls: "bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300" };
  return { text: "매우나쁨", cls: "bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300" };
}

export default function WeatherWidgetCard() {
  const [city, setCity] = useState<CityOption>(loadSavedCity);
  const [pickingCity, setPickingCity] = useState(false);
  const [cityQuery, setCityQuery] = useState("");
  const [citySearching, setCitySearching] = useState(false);
  const [data, setData] = useState<WeatherData | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const searchCustomCity = async (e: React.FormEvent) => {
    e.preventDefault();
    const q = cityQuery.trim();
    if (!q) return;
    setCitySearching(true);
    try {
      const res = await fetch(
        `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(
          q
        )}&count=5&language=ko&format=json`
      );
      if (!res.ok) throw new Error();
      const json = await res.json();
      const kr =
        (json.results ?? []).find((r: any) => r.country_code === "KR") ??
        json.results?.[0];
      if (kr) {
        selectCity({ name: kr.name || q, lat: kr.latitude, lon: kr.longitude });
        setCityQuery("");
      } else {
        setError(`'${q}' 지역을 찾지 못했습니다.`);
      }
    } catch {
      setError("지역 검색에 실패했습니다.");
    } finally {
      setCitySearching(false);
    }
  };

  const fetchWeather = useCallback(async (target: CityOption) => {
    setLoading(true);
    setError(null);
    try {
      const wUrl =
        `https://api.open-meteo.com/v1/forecast?latitude=${target.lat}&longitude=${target.lon}` +
        `&current=temperature_2m,relative_humidity_2m,apparent_temperature,weather_code` +
        `&daily=temperature_2m_max,temperature_2m_min,precipitation_probability_max&timezone=Asia%2FSeoul&forecast_days=1`;
      const aUrl =
        `https://air-quality-api.open-meteo.com/v1/air-quality?latitude=${target.lat}&longitude=${target.lon}` +
        `&current=pm10,pm2_5&timezone=Asia%2FSeoul`;

      const [wRes, aRes] = await Promise.all([fetch(wUrl), fetch(aUrl).catch(() => null)]);
      if (!wRes.ok) throw new Error("날씨 정보를 불러오지 못했습니다.");
      const wJson = await wRes.json();
      const aJson = aRes && aRes.ok ? await aRes.json() : null;

      const cur = wJson.current ?? {};
      const daily = wJson.daily ?? {};
      const air = aJson?.current ?? {};

      setData({
        temp: Math.round(cur.temperature_2m ?? 0),
        feelsLike: Math.round(cur.apparent_temperature ?? cur.temperature_2m ?? 0),
        humidity: Math.round(cur.relative_humidity_2m ?? 0),
        code: Number(cur.weather_code ?? 0),
        minTemp: Math.round(daily.temperature_2m_min?.[0] ?? 0),
        maxTemp: Math.round(daily.temperature_2m_max?.[0] ?? 0),
        precipProb: Math.round(daily.precipitation_probability_max?.[0] ?? 0),
        pm10: typeof air.pm10 === "number" ? Math.round(air.pm10) : null,
        pm25: typeof air.pm2_5 === "number" ? Math.round(air.pm2_5) : null,
        updatedAt: new Date().toLocaleTimeString("ko-KR", { hour: "2-digit", minute: "2-digit", hour12: false }),
      });
    } catch (e) {
      setError((e as Error).message || "날씨 조회 실패");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchWeather(city);
    const id = window.setInterval(() => void fetchWeather(city), 30 * 60_000);
    return () => window.clearInterval(id);
  }, [city, fetchWeather]);

  const selectCity = (next: CityOption) => {
    setCity(next);
    setPickingCity(false);
    try {
      localStorage.setItem(WEATHER_CITY_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
  };

  const wInfo = describeWeather(data?.code ?? 0);
  const pm10Badge = dustGrade(data?.pm10 ?? null, false);
  const pm25Badge = dustGrade(data?.pm25 ?? null, true);

  return (
    <div className="flex flex-col h-full justify-between gap-2">
      {/* 지역 선택 & 새로고침 */}
      <div className="flex items-center justify-between shrink-0">
        <button
          type="button"
          onClick={() => setPickingCity((v) => !v)}
          className="flex items-center gap-1 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:text-primary"
          title="지역 변경"
        >
          <MapPin className="w-3.5 h-3.5 text-primary" />
          <span>{city.name}</span>
        </button>
        <div className="flex items-center gap-1.5 text-[10px] text-slate-400">
          {data?.updatedAt && <span>{data.updatedAt}</span>}
          <button
            type="button"
            disabled={loading}
            onClick={() => void fetchWeather(city)}
            className="p-1 rounded hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-400 hover:text-primary"
            title="새로고침"
          >
            <RefreshCw className={`w-3 h-3 ${loading ? "animate-spin" : ""}`} />
          </button>
        </div>
      </div>

      {pickingCity && (
        <div className="space-y-1.5 p-1.5 rounded-lg bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 shrink-0">
          <form onSubmit={searchCustomCity} className="flex items-center gap-1">
            <input
              type="text"
              value={cityQuery}
              onChange={(e) => setCityQuery(e.target.value)}
              placeholder="전국 시·군 검색 (예: 익산, 군산, 정읍)"
              className="flex-1 min-w-0 h-6 px-2 text-[11px] rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
            />
            <button
              type="submit"
              disabled={citySearching || !cityQuery.trim()}
              className="h-6 px-2 rounded bg-primary text-primary-foreground text-[10px] font-medium shrink-0 disabled:opacity-40"
            >
              {citySearching ? "..." : "검색"}
            </button>
          </form>
          <div className="flex flex-wrap gap-1">
            {PRESET_CITIES.map((c) => (
              <button
                key={c.name}
                type="button"
                onClick={() => selectCity(c)}
                className={`px-2 py-0.5 rounded text-[11px] font-medium ${
                  city.name === c.name
                    ? "bg-primary text-primary-foreground"
                    : "hover:bg-slate-200/70 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300"
                }`}
              >
                {c.name}
              </button>
            ))}
          </div>
        </div>
      )}

      {error ? (
        <div className="flex-1 flex items-center justify-center text-xs text-rose-500">
          {error}
        </div>
      ) : !data ? (
        <div className="flex-1 flex items-center justify-center text-xs text-slate-400">
          날씨를 불러오는 중...
        </div>
      ) : (
        <>
          {/* 현재 기온 + 아이콘 */}
          <div className="flex items-center justify-between px-1">
            <div className="flex items-center gap-2.5">
              {wInfo.icon}
              <div>
                <div className="text-2xl font-extrabold leading-none text-slate-800 dark:text-slate-100">
                  {data.temp}°
                </div>
                <div className="text-[11px] font-medium text-slate-500 mt-0.5">
                  {wInfo.label} · 체감 {data.feelsLike}°
                </div>
              </div>
            </div>
            <div className="text-right text-[11px] text-slate-500 space-y-0.5">
              <div>
                <span className="text-sky-600 font-semibold">{data.minTemp}°</span>
                {" / "}
                <span className="text-rose-500 font-semibold">{data.maxTemp}°</span>
              </div>
              <div className="flex items-center justify-end gap-1 text-[10px] text-slate-400">
                <Droplets className="w-3 h-3 text-sky-400" />
                강수 {data.precipProb}% · 습도 {data.humidity}%
              </div>
            </div>
          </div>

          {/* 미세먼지 / 초미세먼지 */}
          <div className="grid grid-cols-2 gap-1.5 pt-1 border-t border-slate-100 dark:border-slate-800">
            <div className="flex items-center justify-between px-2 py-1 rounded-lg bg-slate-50/80 dark:bg-slate-800/50 text-[11px]">
              <span className="text-slate-500 flex items-center gap-1">
                <Wind className="w-3 h-3 text-slate-400" />
                미세
              </span>
              <span className={`px-1.5 py-0.2 rounded font-semibold text-[10px] ${pm10Badge.cls}`}>
                {pm10Badge.text} {data.pm10 !== null ? `(${data.pm10})` : ""}
              </span>
            </div>
            <div className="flex items-center justify-between px-2 py-1 rounded-lg bg-slate-50/80 dark:bg-slate-800/50 text-[11px]">
              <span className="text-slate-500">초미세</span>
              <span className={`px-1.5 py-0.2 rounded font-semibold text-[10px] ${pm25Badge.cls}`}>
                {pm25Badge.text} {data.pm25 !== null ? `(${data.pm25})` : ""}
              </span>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
