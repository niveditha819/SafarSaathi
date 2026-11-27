class ProviderError(RuntimeError):
    """Raised when an external MCP data provider returns an error or invalid response."""

    def __init__(self, provider: str, message: str) -> None:
        self.provider = provider
        super().__init__(f"{provider}: {message}")
