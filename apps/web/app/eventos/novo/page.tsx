import type { Metadata } from "next";
import { Suspense } from "react";

import { FormPage } from "../../components/form";
import { requireUser } from "../../lib/session";
import { ImageUploadForm } from "./image-upload-form";

export const metadata: Metadata = { title: "Divulgar evento | Hoje eh onde" };

export default function NewEventPage() {
  return (
    <FormPage title="Divulgue um evento">
      <Suspense>
        <AuthenticatedUpload />
      </Suspense>
    </FormPage>
  );
}

async function AuthenticatedUpload() {
  await requireUser();
  return <ImageUploadForm />;
}
