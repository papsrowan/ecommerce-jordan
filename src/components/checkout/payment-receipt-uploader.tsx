"use client";

import Image from "next/image";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import {
  Camera,
  CheckCircle2,
  ExternalLink,
  Loader2,
  ShieldCheck,
  UploadCloud,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

interface PaymentReceiptUploaderProps {
  orderId: string;
  initialReceiptUrl?: string | null;
  initialUploadedAt?: string | null;
  disabled?: boolean;
  onUploaded?: (receiptUrl: string) => void;
}

const ACCEPTED_MIME_TYPES =
  "image/jpeg,image/png,image/webp,image/gif,image/avif";

export function PaymentReceiptUploader({
  orderId,
  initialReceiptUrl = null,
  initialUploadedAt = null,
  disabled = false,
  onUploaded,
}: PaymentReceiptUploaderProps) {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [receiptUrl, setReceiptUrl] = useState<string | null>(initialReceiptUrl);
  const [uploadedAt, setUploadedAt] = useState<string | null>(initialUploadedAt);
  const [isUploading, setIsUploading] = useState(false);
  const [isDragging, setIsDragging] = useState(false);

  async function handleFileUpload(file: File) {
    setIsUploading(true);
    try {
      const formData = new FormData();
      formData.append("file", file);

      const res = await fetch(`/api/orders/${orderId}/receipt`, {
        method: "POST",
        credentials: "include",
        body: formData,
      });

      const json = await res.json();
      if (!res.ok) {
        throw new Error(
          json?.error?.message ??
            "Impossible d'envoyer le bordereau de paiement.",
        );
      }

      setReceiptUrl(json.receiptUrl);
      setUploadedAt(json.receiptUploadedAt ?? new Date().toISOString());
      toast.success(
        "Bordereau reçu ! Notre équipe vérifie votre virement et confirme votre expédition.",
      );
      onUploaded?.(json.receiptUrl);
      router.refresh();
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : "Erreur lors de l'envoi du bordereau.",
      );
    } finally {
      setIsUploading(false);
      if (inputRef.current) {
        inputRef.current.value = "";
      }
    }
  }

  return (
    <div className="space-y-4">
      <input
        ref={inputRef}
        type="file"
        accept={ACCEPTED_MIME_TYPES}
        disabled={disabled || isUploading}
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) void handleFileUpload(file);
        }}
        className="hidden"
      />

      {receiptUrl && (
        <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/5 p-4 space-y-3 text-left">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-sm font-semibold text-emerald-800">
              <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
              <span>Bordereau transmis — vérification en cours</span>
            </div>
            <a
              href={receiptUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
            >
              Voir la photo
              <ExternalLink className="h-3 w-3" />
            </a>
          </div>

          <div className="relative h-48 w-full overflow-hidden rounded-lg border border-border bg-card">
            <Image
              src={receiptUrl}
              alt="Bordereau de paiement envoyé"
              fill
              className="object-contain"
            />
          </div>

          {uploadedAt && (
            <p className="text-xs text-muted-foreground">
              Envoyé le {new Date(uploadedAt).toLocaleString("fr-FR")} — Vous
              recevrez une notification dès la validation par notre équipe.
            </p>
          )}
        </div>
      )}

      {!disabled && (
        <div
          role="button"
          tabIndex={isUploading ? -1 : 0}
          onClick={() => {
            if (!isUploading) inputRef.current?.click();
          }}
          onKeyDown={(e) => {
            if ((e.key === "Enter" || e.key === " ") && !isUploading) {
              e.preventDefault();
              inputRef.current?.click();
            }
          }}
          onDragOver={(e) => {
            e.preventDefault();
            if (!isUploading) setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setIsDragging(false);
            const file = e.dataTransfer.files?.[0];
            if (!isUploading && file) void handleFileUpload(file);
          }}
          className={cn(
            "flex flex-col items-center justify-center gap-2.5 rounded-xl border-2 border-dashed px-5 py-7 text-center transition cursor-pointer",
            isDragging
              ? "border-primary bg-primary/5"
              : "border-border bg-secondary/20 hover:border-foreground/40 hover:bg-secondary/40",
            isUploading && "cursor-not-allowed opacity-60",
          )}
        >
          {isUploading ? (
            <>
              <Loader2 className="h-8 w-8 animate-spin text-primary" />
              <p className="text-sm font-semibold text-foreground">
                Envoi sécurisé de votre bordereau en cours...
              </p>
            </>
          ) : (
            <>
              <div className="flex h-11 w-11 items-center justify-center rounded-full bg-primary/10 text-primary">
                <UploadCloud className="h-5 w-5" />
              </div>
              <div className="space-y-1">
                <p className="text-sm font-semibold text-foreground">
                  {receiptUrl
                    ? "Remplacer la photo du bordereau de paiement"
                    : "Envoyer la photo ou capture de votre bordereau de paiement"}
                </p>
                <p className="text-xs text-muted-foreground">
                  Sélectionnez une image depuis votre téléphone ou ordinateur
                  (JPG, PNG, WebP — max 5 Mo)
                </p>
              </div>
              <Button
                type="button"
                variant={receiptUrl ? "outline" : "default"}
                size="sm"
                className="mt-1"
                onClick={(e) => {
                  e.stopPropagation();
                  inputRef.current?.click();
                }}
              >
                <Camera className="mr-1.5 h-4 w-4" />
                {receiptUrl
                  ? "Choisir une autre photo"
                  : "Choisir la photo du bordereau"}
              </Button>
            </>
          )}
        </div>
      )}

      <div className="flex items-center justify-center gap-1.5 text-2xs text-muted-foreground">
        <ShieldCheck className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
        <span>
          Transmission chiffrée HTTPS — document strictement réservé à la
          validation de votre commande
        </span>
      </div>
    </div>
  );
}
