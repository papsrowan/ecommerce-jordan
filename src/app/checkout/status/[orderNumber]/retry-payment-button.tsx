"use client";

import { useState } from "react";
import { CreditCard, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";

interface RetryPaymentButtonProps {
  orderId: string;
  amountLabel?: string;
  size?: "default" | "sm" | "lg";
  className?: string;
}

export function RetryPaymentButton({
  orderId,
  amountLabel,
  size = "lg",
  className,
}: RetryPaymentButtonProps) {
  const [isLoading, setIsLoading] = useState(false);

  async function handleRetry() {
    try {
      setIsLoading(true);
      const res = await fetch("/api/payments/initiate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ orderId }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(
          data?.error?.message ??
            "Impossible de lancer le paiement par carte Stripe.",
        );
      }

      if (!data.checkoutUrl) {
        throw new Error("Lien de redirection Stripe introuvable.");
      }

      toast.loading("Redirection vers la page sécurisée Stripe...");
      window.location.href = data.checkoutUrl;
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : "Erreur lors de la connexion à Stripe.";
      toast.error(message);
      setIsLoading(false);
    }
  }

  return (
    <Button
      type="button"
      size={size}
      onClick={handleRetry}
      disabled={isLoading}
      className={className}
    >
      {isLoading ? (
        <>
          <Loader2 className="mr-2 h-4 w-4 animate-spin" />
          Redirection vers Stripe...
        </>
      ) : (
        <>
          <CreditCard className="mr-2 h-4 w-4" />
          {amountLabel
            ? `Payer par carte (${amountLabel})`
            : "Payer par carte (Stripe)"}
        </>
      )}
    </Button>
  );
}
