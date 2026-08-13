import type { SuggestionSource } from "@/components/ui/useSuggestions";

export type PhotonProperties = {
  name?: string;
  street?: string;
  housenumber?: string;
  district?: string;
  city?: string;
  state?: string;
  country?: string;
};

export type PlaceSuggestion = { primary: string; secondary: string };

const REQUEST_TIMEOUT_MS = 4000;

export function toSuggestion(properties: PhotonProperties): PlaceSuggestion | null {
  const street =
    properties.housenumber && properties.street
      ? `${properties.street}, ${properties.housenumber}`
      : undefined;

  const primary =
    [properties.name, street]
      .filter(Boolean)
      .filter((value, index, all) => all.indexOf(value) === index)
      .join(" — ") ||
    properties.street ||
    properties.city ||
    "";

  const secondary = [properties.district, properties.city, properties.state, properties.country]
    .filter(Boolean)
    .join(" · ");

  if (!primary && !secondary) return null;
  return primary ? { primary, secondary } : { primary: secondary, secondary };
}

export const photonSource: SuggestionSource<PlaceSuggestion> = {
  async search(query, signal) {
    // Wraps the caller's signal so either a superseded query or the timeout aborts.
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
    signal.addEventListener("abort", () => controller.abort());

    try {
      const response = await fetch(
        `https://photon.komoot.io/api/?lang=pt&limit=5&q=${encodeURIComponent(query)}`,
        { signal: controller.signal },
      );
      if (!response.ok) return [];
      const data: { features?: { properties: PhotonProperties }[] } = await response.json();
      return (data.features ?? [])
        .map((feature) => toSuggestion(feature.properties))
        .filter((suggestion): suggestion is PlaceSuggestion => suggestion !== null);
    } catch {
      // The field stays usable as free text when the service is unreachable.
      return [];
    } finally {
      clearTimeout(timeout);
    }
  },
};

export function mapsSearchUrl(query: string): string {
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`;
}

export function mapsEmbedUrl(query: string): string {
  return `https://maps.google.com/maps?q=${encodeURIComponent(query)}&z=15&output=embed`;
}
