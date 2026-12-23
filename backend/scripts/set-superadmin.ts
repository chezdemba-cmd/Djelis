import { PrismaClient, UserRole } from "@prisma/client";

// Donne le rôle SUPERADMIN à un compte déjà créé sur le site.
// Aucun compte ni mot de passe n’est créé ici.
// Sur le serveur : node dist/scripts/set-superadmin.js adresse@exemple.org
const prisma = new PrismaClient();

async function main() {
  const email = process.argv[2]?.trim().toLowerCase();
  if (!email?.includes("@")) {
    throw new Error("Indiquez l’adresse e-mail du compte à promouvoir.");
  }
  const { count } = await prisma.user.updateMany({
    where: { email, isActive: true },
    data: { role: UserRole.SUPERADMIN },
  });
  if (count !== 1) {
    throw new Error("Aucun compte actif. Créez d’abord le compte sur le site.");
  }
  console.log("Le compte est maintenant SUPERADMIN.");
}

main()
  .catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
