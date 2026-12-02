import { CITIES, type CityId } from "@/lib/cities";
import { ChevronDownIcon, MapPinIcon } from "./icons";

interface CityPickerProps {
  value: CityId;
  onChange: (cityId: CityId) => void;
  disabled?: boolean;
}

export function CityPicker({ value, onChange, disabled = false }: CityPickerProps) {
  return (
    <div className="w-full">
      <label
        htmlFor="city-picker"
        className="mb-2 block text-xs font-semibold uppercase tracking-[0.14em] text-muted"
      >
        Showing in
      </label>
      <div className="relative">
        <MapPinIcon className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-brand-600" />
        <select
          id="city-picker"
          value={value}
          disabled={disabled}
          onChange={(event) => onChange(event.target.value as CityId)}
          className="h-14 w-full cursor-pointer appearance-none rounded-2xl border border-mist-300/80 bg-white/90 pl-12 pr-11 text-base font-semibold text-ink shadow-[0_1px_0_rgba(255,255,255,0.8)_inset] transition hover:border-brand-300 focus:border-brand-400 disabled:cursor-wait disabled:opacity-60"
        >
          {CITIES.map((city) => (
            <option key={city.id} value={city.id}>
              {city.name}
            </option>
          ))}
        </select>
        <ChevronDownIcon className="pointer-events-none absolute right-4 top-1/2 h-5 w-5 -translate-y-1/2 text-muted" />
      </div>
    </div>
  );
}
