"use client";

import Image from "next/image";
import { useRef, useState } from "react";
import { ImagePlus, Loader2, Star, Trash2, UploadCloud } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export interface UploadedProductImage {
  url: string;
  isPrimary: boolean;
  sortOrder: number;
  altText?: string | null;
}

interface ProductImageUploaderProps {
  images: UploadedProductImage[];
  onChange: (images: UploadedProductImage[]) => void;
  disabled?: boolean;
}

const ACCEPTED_MIME_TYPES =
  "image/jpeg,image/png,image/webp,image/gif,image/avif";

export function ProductImageUploader({
  images,
  onChange,
  disabled = false,
}: ProductImageUploaderProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [isDragging, setIsDragging] = useState(false);

  async function uploadFiles(fileList: FileList | File[]) {
    const selectedFiles = Array.from(fileList);
    if (selectedFiles.length === 0) return;

    setIsUploading(true);
    try {
      const formData = new FormData();
      for (const file of selectedFiles) {
        formData.append("files", file);
      }

      const res = await fetch("/api/admin/uploads", {
        method: "POST",
        credentials: "include",
        body: formData,
      });

      const json = await res.json();
      if (!res.ok) {
        throw new Error(
          json?.error?.message ?? "Échec du téléversement des images.",
        );
      }

      const uploadedFiles = (json.files ?? []) as Array<{ url: string }>;
      if (uploadedFiles.length === 0) {
        throw new Error("Aucune image n'a pu être enregistrée.");
      }

      const hasPrimary = images.some((img) => img.isPrimary);
      const nextImages: UploadedProductImage[] = [
        ...images,
        ...uploadedFiles.map((file, idx) => ({
          url: file.url,
          isPrimary: !hasPrimary && idx === 0,
          sortOrder: images.length + idx,
        })),
      ];

      onChange(nextImages);
      toast.success(
        uploadedFiles.length > 1
          ? `${uploadedFiles.length} images ajoutées depuis votre appareil.`
          : "Image ajoutée depuis votre appareil.",
      );
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : "Erreur lors du téléversement.",
      );
    } finally {
      setIsUploading(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
    }
  }

  function handleSetPrimary(index: number) {
    const updated = images.map((img, idx) => ({
      ...img,
      isPrimary: idx === index,
      sortOrder: idx,
    }));
    onChange(updated);
  }

  function handleRemove(index: number) {
    const remaining = images
      .filter((_, idx) => idx !== index)
      .map((img, idx) => ({ ...img, sortOrder: idx }));

    const first = remaining[0];
    if (first && !remaining.some((img) => img.isPrimary)) {
      remaining[0] = { ...first, isPrimary: true };
    }
    onChange(remaining);
  }

  return (
    <div className="space-y-3">
      <input
        ref={fileInputRef}
        type="file"
        accept={ACCEPTED_MIME_TYPES}
        multiple
        disabled={disabled || isUploading}
        onChange={(e) => {
          if (e.target.files) {
            void uploadFiles(e.target.files);
          }
        }}
        className="hidden"
      />

      <div
        role="button"
        tabIndex={disabled || isUploading ? -1 : 0}
        onClick={() => {
          if (!disabled && !isUploading) {
            fileInputRef.current?.click();
          }
        }}
        onKeyDown={(e) => {
          if ((e.key === "Enter" || e.key === " ") && !disabled && !isUploading) {
            e.preventDefault();
            fileInputRef.current?.click();
          }
        }}
        onDragOver={(e) => {
          e.preventDefault();
          if (!disabled && !isUploading) setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setIsDragging(false);
          if (!disabled && !isUploading && e.dataTransfer.files.length > 0) {
            void uploadFiles(e.dataTransfer.files);
          }
        }}
        className={cn(
          "flex flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed px-4 py-6 text-center transition cursor-pointer",
          isDragging
            ? "border-primary bg-primary/5"
            : "border-border bg-secondary/20 hover:border-muted-foreground/50 hover:bg-secondary/40",
          (disabled || isUploading) && "cursor-not-allowed opacity-60",
        )}
      >
        {isUploading ? (
          <>
            <Loader2 className="h-7 w-7 animate-spin text-primary" />
            <p className="text-sm font-medium text-foreground">
              Téléversement en cours...
            </p>
          </>
        ) : (
          <>
            <UploadCloud className="h-7 w-7 text-muted-foreground" />
            <div className="space-y-0.5">
              <p className="text-sm font-medium text-foreground">
                Cliquez pour choisir une ou plusieurs images depuis votre appareil
              </p>
              <p className="text-xs text-muted-foreground">
                ou glissez-déposez vos fichiers ici (JPG, PNG, WebP, GIF, AVIF — max 5 Mo)
              </p>
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="mt-1"
              disabled={disabled || isUploading}
              onClick={(e) => {
                e.stopPropagation();
                fileInputRef.current?.click();
              }}
            >
              <ImagePlus className="mr-1.5 h-4 w-4" />
              Parcourir l&apos;appareil
            </Button>
          </>
        )}
      </div>

      {images.length > 0 && (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {images.map((img, idx) => (
            <div
              key={`${img.url}-${idx}`}
              className={cn(
                "group relative overflow-hidden rounded-lg border bg-secondary",
                img.isPrimary ? "border-primary ring-2 ring-primary/20" : "border-border",
              )}
            >
              <div className="relative aspect-square w-full">
                <Image
                  src={img.url}
                  alt={`Image produit ${idx + 1}`}
                  fill
                  className="object-cover"
                />
              </div>

              <div className="flex items-center justify-between gap-1 border-t border-border bg-card px-2 py-1.5">
                <button
                  type="button"
                  onClick={() => handleSetPrimary(idx)}
                  disabled={disabled}
                  className={cn(
                    "inline-flex items-center gap-1 text-2xs font-semibold cursor-pointer",
                    img.isPrimary
                      ? "text-primary"
                      : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  <Star
                    className={cn(
                      "h-3 w-3",
                      img.isPrimary && "fill-primary text-primary",
                    )}
                  />
                  {img.isPrimary ? "Principale" : "Définir"}
                </button>
                <button
                  type="button"
                  onClick={() => handleRemove(idx)}
                  disabled={disabled}
                  className="text-muted-foreground hover:text-destructive cursor-pointer"
                  aria-label="Supprimer cette image"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
