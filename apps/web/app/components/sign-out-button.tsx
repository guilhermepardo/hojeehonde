"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";

import { postApi } from "../lib/api";

export function SignOutButton() {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  return (
    <button
      type="button"
      disabled={pending}
      onClick={() =>
        startTransition(async () => {
          await postApi("/auth/sign-out", {});
          router.refresh();
        })
      }
      className="font-medium hover:underline disabled:opacity-40"
    >
      Sair
    </button>
  );
}
