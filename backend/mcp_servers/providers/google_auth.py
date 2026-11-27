import httpx

from mcp_servers.providers.errors import ProviderError


async def refresh_google_access_token(
    client_id: str,
    client_secret: str,
    refresh_token: str,
) -> str:
    """Exchange a Google OAuth refresh token for a short-lived access token."""
    url = "https://oauth2.googleapis.com/token"
    data = {
        "client_id": client_id,
        "client_secret": client_secret,
        "refresh_token": refresh_token,
        "grant_type": "refresh_token",
    }
    async with httpx.AsyncClient(timeout=8.0) as client:
        resp = await client.post(url, data=data)
    if resp.status_code >= 400:
        raise ProviderError("google_oauth", f"Token refresh failed: HTTP {resp.status_code}")
    token = resp.json().get("access_token")
    if not token:
        raise ProviderError("google_oauth", "Missing access_token in refresh response")
    return str(token)
