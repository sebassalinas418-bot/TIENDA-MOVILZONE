import { canAccessStoreRedesRequest } from "@/lib/store-redes/access"
import { tokenIsTallerAdmin } from "@/services/taller-gestio/server"

/** Panel `/admin`: cookie de admin de tienda o Bearer Supabase (Taller). */
export async function canAccessRaffleAdminRequest(request: Request) {
  if (canAccessStoreRedesRequest(request)) return true
  const token =
    request.headers.get("authorization")?.replace(/^Bearer\s+/i, "").trim() ?? ""
  if (!token) return false
  return tokenIsTallerAdmin(token)
}