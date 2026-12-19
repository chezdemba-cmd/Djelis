import { authHeader } from "@/shared/auth/authClient";

/**
 * Supprime définitivement le compte connecté (DELETE /users/me).
 * Lève une Error avec le message serveur en cas d'échec.
 */
export async function deleteMyAccount() {
  const headers = await authHeader();
  if (!headers) throw new Error('Vous devez être connecté pour supprimer votre compte.');
  const baseUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001';
  const res = await fetch(`${baseUrl}/api/v1/users/me`, {
    method: 'DELETE',
    headers,
  });
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error(data.message || "La suppression du compte a échoué.");
  }
}
