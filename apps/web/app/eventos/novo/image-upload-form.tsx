"use client";

import Image from "next/image";
import { useActionState, useEffect, useState } from "react";

import { FormError, SubmitButton } from "../../components/form";
import { errorMessage, postForm } from "../../lib/api";

// As mesmas regras da API. Sem HEIC na lista, o iPhone converte a foto para JPEG ao escolher.
const ACCEPTED_TYPES = ["image/jpeg", "image/png", "image/webp"];
const MAX_BYTES = 10 * 1024 * 1024;

const TYPE_ERROR = "Escolha uma imagem JPEG, PNG ou WebP.";
const SIZE_ERROR = "A imagem deve ter no máximo 10 MB.";

/** Os links são temporários. */
type EventImage = { id: string; width: number; height: number; url: string; thumbnailUrl: string };

type State = { uploaded?: EventImage; error?: string };

export function ImageUploadForm() {
  const [selected, setSelected] = useState<{ file: File; preview: string }>();
  const [fileError, setFileError] = useState<string>();
  const [state, upload, pending] = useActionState(async (): Promise<State> => {
    if (!selected) return {};
    const form = new FormData();
    form.append("image", selected.file);
    const result = await postForm<EventImage>("/event-images", form);
    if (result.ok) return { uploaded: result.data };
    if (result.code === "image_refused") {
      return { error: "Não foi possível aceitar esta imagem. Escolha outra." };
    }
    return {
      error: errorMessage(result.status, {
        401: "Sua sessão terminou. Entre de novo para enviar a imagem.",
        413: SIZE_ERROR,
        415: TYPE_ERROR,
        422: "Não conseguimos ler esta imagem. Escolha outra.",
        429: "Você enviou muitas imagens. Tente de novo mais tarde.",
        503: "Não conseguimos verificar a imagem agora. Tente de novo em instantes.",
      }),
    };
  }, {});

  // Libera a memória da prévia quando ela é trocada ou a tela fecha.
  const preview = selected?.preview;
  useEffect(() => () => {
    if (preview) URL.revokeObjectURL(preview);
  }, [preview]);

  function choose(file: File | undefined) {
    if (!file) return;
    const error = !ACCEPTED_TYPES.includes(file.type)
      ? TYPE_ERROR
      : file.size > MAX_BYTES
        ? SIZE_ERROR
        : undefined;
    setFileError(error);
    setSelected(error ? undefined : { file, preview: URL.createObjectURL(file) });
  }

  if (state.uploaded) {
    const { url, width, height } = state.uploaded;
    return (
      <>
        <p role="status" className="text-center">
          Imagem enviada!
        </p>
        {/* Sem otimização: o link é privado e temporário, e a API já reduziu a imagem. */}
        <Image
          src={url}
          width={width}
          height={height}
          alt="Imagem do evento"
          unoptimized
          className="h-auto w-full rounded-3xl"
        />
      </>
    );
  }

  return (
    <form action={upload} className="flex flex-col gap-4">
      <label className="relative flex aspect-4/5 cursor-pointer flex-col items-center justify-center gap-1 overflow-hidden rounded-3xl bg-zinc-100 p-6 text-center focus-within:ring-2 focus-within:ring-blue-600 dark:bg-[#2f2f2f]">
        {preview ? (
          <Image src={preview} alt="Prévia da imagem" fill unoptimized className="object-contain" />
        ) : (
          <>
            <span className="font-medium">Escolha a imagem do evento</span>
            <span className="text-xs text-foreground/60">JPEG, PNG ou WebP, até 10 MB</span>
          </>
        )}
        <input
          type="file"
          accept={ACCEPTED_TYPES.join(",")}
          disabled={pending}
          onChange={(e) => choose(e.target.files?.[0])}
          className="sr-only"
        />
      </label>
      {preview && !pending && (
        <p className="text-center text-xs text-foreground/60">Toque na imagem para trocar.</p>
      )}
      <FormError>{fileError ?? (pending ? undefined : state.error)}</FormError>
      <SubmitButton disabled={!selected || pending}>
        {pending ? "Verificando e enviando…" : "Enviar imagem"}
      </SubmitButton>
    </form>
  );
}
