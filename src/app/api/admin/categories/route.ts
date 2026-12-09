import { NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";
import { handleApiError } from "@/lib/errors/app-error";
import { assertSameOrigin } from "@/lib/security/csrf";
import { slugify } from "@/lib/utils";
import { requirePermission } from "@/modules/auth/guards";
import { createCategorySchema } from "@/modules/admin/admin.schemas";

export async function GET() {
  try {
    await requirePermission("categories:manage");

    const categories = await prisma.category.findMany({
      include: {
        parent: { select: { id: true, name: true } },
        _count: { select: { products: true } },
      },
      orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
    });

    return NextResponse.json({ categories });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    await requirePermission("categories:manage");

    const body = await request.json();
    const input = createCategorySchema.parse(body);

    const slug = input.slug?.trim() || slugify(input.name);

    // Vérifier l'unicité du slug
    const existing = await prisma.category.findUnique({ where: { slug } });
    const finalSlug = existing ? `${slug}-${Date.now().toString().slice(-4)}` : slug;

    const category = await prisma.category.create({
      data: {
        name: input.name,
        slug: finalSlug,
        description: input.description ?? null,
        parentId: input.parentId || null,
        sortOrder: input.sortOrder ?? 0,
        isActive: input.isActive ?? true,
        ...(input.translations
          ? { translations: input.translations }
          : {}),
      },
      include: {
        _count: { select: { products: true } },
      },
    });

    return NextResponse.json({ category }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
