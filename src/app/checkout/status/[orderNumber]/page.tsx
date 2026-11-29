import { Suspense } from "react";
import Link from "next/link";
import { ArrowRight, CheckCircle2, PackageCheck, ShoppingBag } from "lucide-react";
import { StoreFooter } from "@/components/layout/store-footer";
import { StoreHeader } from "@/components/layout/store-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

interface Props {
  params: Promise<{ orderNumber: string }>;
}

export default async function CheckoutStatusPage({ params }: Props) {
  const { orderNumber } = await params;

  return (
    <div className="flex min-h-screen flex-col">
      <Suspense fallback={<div className="h-16 border-b border-border bg-card" />}>
        <StoreHeader />
      </Suspense>
      <main className="flex-1 mx-auto w-full max-w-2xl px-4 py-16 sm:px-6 text-center">
        <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-full bg-emerald-500/10 text-emerald-600 mb-6">
          <CheckCircle2 className="h-10 w-10" />
        </div>

        <Badge variant="secondary" className="mb-3 text-xs tracking-wide uppercase">
          Confirmation immédiate
        </Badge>

        <h1 className="text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
          Merci pour votre commande !
        </h1>

        <p className="mt-3 text-base text-muted-foreground">
          Votre commande a bien été enregistrée et transmise à notre équipe logistique.
        </p>

        <Card className="mt-8 text-left border-border/80 bg-card/60 backdrop-blur-xs">
          <CardContent className="p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-border pb-4">
              <span className="text-sm text-muted-foreground">Numéro de commande</span>
              <span className="font-mono font-bold text-base text-foreground">
                {orderNumber}
              </span>
            </div>

            <div className="space-y-2 text-xs text-muted-foreground leading-relaxed">
              <p className="flex items-start gap-2">
                <PackageCheck className="h-4 w-4 text-foreground shrink-0 mt-0.5" />
                <span>
                  Vos articles sont immédiatement réservés dans notre inventaire sécurisé.
                  Vous recevrez des mises à jour de statut par notification sur votre compte.
                </span>
              </p>
            </div>
          </CardContent>
        </Card>

        <div className="mt-8 flex flex-col sm:flex-row items-center justify-center gap-4">
          <Button asChild size="lg" className="w-full sm:w-auto">
            <Link href="/account/orders">
              Voir mes commandes
              <ArrowRight className="ml-2 h-4 w-4" />
            </Link>
          </Button>
          <Button asChild variant="outline" size="lg" className="w-full sm:w-auto">
            <Link href="/products">
              <ShoppingBag className="mr-2 h-4 w-4" />
              Continuer mes achats
            </Link>
          </Button>
        </div>
      </main>
      <StoreFooter />
    </div>
  );
}
