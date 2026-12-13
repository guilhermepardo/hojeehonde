"use client";

import { useCallback, useEffect, useState } from "react";

import { CrosshairIcon, Pill, PillIconButton, PillInput, PinIcon } from "./pill";
import { SEARCH_FORM_ID } from "./search-form-id";

type Status = "idle" | "locating" | "located" | "denied" | "unavailable";

const statusHint: Record<Status, string> = {
  idle: "",
  locating: "",
  located: "",
  denied: "",
  unavailable: "",
};

function formatCoords({ latitude, longitude }: GeolocationCoordinates) {
  return `${latitude.toFixed(5)}, ${longitude.toFixed(5)}`;
}

export function LocationInput() {
  const [value, setValue] = useState("");
  // Começa em "locating": a permissão é pedida assim que a tela abre.
  const [status, setStatus] = useState<Status>("locating");

  // Só altera o estado de forma assíncrona (callbacks do navegador).
  const locate = useCallback(() => {
    if (!("geolocation" in navigator)) {
      queueMicrotask(() => setStatus("unavailable"));
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (position) => {
        // TODO: geocodificação reversa (coordenadas → "Bairro, Cidade") quando houver backend.
        setValue(formatCoords(position.coords));
        setStatus("located");
      },
      (error) => {
        setStatus(error.code === error.PERMISSION_DENIED ? "denied" : "unavailable");
      },
      { enableHighAccuracy: false, timeout: 10_000, maximumAge: 5 * 60_000 },
    );
  }, []);

  useEffect(locate, [locate]);

  function handleUseMyLocation() {
    setStatus("locating");
    locate();
  }

  return (
    <div className="relative w-full">
      <label htmlFor="location" className="sr-only">
        Onde
      </label>
      <Pill size="sm">
        <span className="flex size-8 shrink-0 items-center justify-center text-zinc-500 dark:text-zinc-400">
          <PinIcon />
        </span>
        <PillInput
          id="location"
          name="location"
          // O campo fica na navbar, fora do <form>; o atributo o inclui no envio da pesquisa.
          form={SEARCH_FORM_ID}
          type="text"
          value={value}
          onChange={(e) => {
            setValue(e.target.value);
            setStatus("idle");
          }}
          placeholder="Bairro, cidade ou região"
        />
        <PillIconButton
          size="sm"
          onClick={handleUseMyLocation}
          disabled={status === "locating"}
          title="Usar minha localização"
          aria-label="Usar minha localização"
          className={status === "locating" ? "animate-pulse" : ""}
        >
          <CrosshairIcon />
        </PillIconButton>
      </Pill>
      <p
        className="absolute inset-x-0 top-full mt-1 px-4 text-xs text-foreground/60"
        aria-live="polite"
      >
        {statusHint[status]}
      </p>
    </div>
  );
}
