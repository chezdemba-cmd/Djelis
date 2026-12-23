import { PrismaClient } from "@prisma/client";
import { createHash, randomBytes } from "crypto";

// Dépannage tant que l’envoi d’e-mails ou de SMS n’est pas configuré.
// Affiche un lien de réinitialisation valable une heure, à usage unique.
// À transmettre seulement à l’adresse ou au numéro du compte.
// Sur le serveur : node dist/scripts/recovery-link.js adresse@exemple.org
//             ou : node dist/scripts/recovery-link.js +22370000000
const prisma = new PrismaClient();

async function main() {
  const contact = process.argv[2]?.trim();
  if (!contact) {
    throw new Error("Indiquez l’adresse e-mail ou le numéro du compte.");
  }
  const users = await prisma.user.findMany({
    where: {
      isActive: true,
      ...(contact.includes("@")
        ? { email: { equals: contact, mode: "insensitive" as const } }
        : { phone: contact }),
    },
    select: { id: true },
    take: 2,
  });
  if (users.length !== 1) {
    throw new Error("Aucun compte actif unique pour ce contact.");
  }

  const token = randomBytes(32).toString("hex");
  await prisma.user.update({
    where: { id: users[0].id },
    data: {
      passwordResetTokenHash: createHash("sha256").update(token).digest("hex"),
      passwordResetExpiresAt: new Date(Date.now() + 60 * 60 * 1000),
    },
  });
  const site = (process.env.APP_URL || "https://djelis.com").replace(
    /\/+$/,
    ""
  );
  console.log(`${site}/reset-password?token=${token}`);
}

main()
  .catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
