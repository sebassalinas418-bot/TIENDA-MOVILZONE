import { isStoreAdminSession, readStoreSessionCookie } from "@/lib/store-session-cookie"
import { tokenIsTallerAdmin } from "@/services/taller-gestio/server"

/** Panel `/admin`: misma cookie que Correos/pedidos, o Bearer Supabase (Taller). */
export async function canAccessRaffleAdminRequest(request: Request) {
  const session = readStoreSessionCookie(request)
  if (isStoreAdminSession(session)) return true
  const token =
    request.headers.get("authorization")?.replace(/^Bearer\s+/i, "").trim() ?? ""
  if (!token) return false
  return tokenIsTallerAdmin(token)
}